import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
  OnApplicationBootstrap,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Cron } from '@nestjs/schedule';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import {
  Between,
  DataSource,
  EntityManager,
  In,
  IsNull,
  LessThan,
  MoreThan,
  MoreThanOrEqual,
  Not,
  Or,
  Repository,
} from 'typeorm';
import { bloquearAgenda, turnosVigentes } from '../agenda/ocupacion';
import { Servicio, TipoServicio } from '../catalogo/entities/servicio.entity';
import {
  DEFAULT_TZ,
  diaSemana,
  esFechaValida,
  fechaLocal,
  horaLocal,
  localToUtc,
  rangoDias,
  sumarDias,
} from '../common/fecha';
import { Profesional } from '../profesionales/entities/profesional.entity';
import { EstadoReserva, Reserva } from '../reservas/entities/reserva.entity';
import {
  CreateClaseDto,
  ListarClasesPublicQuery,
  ListarClasesQuery,
  UpdateClaseDto,
} from './dto/clase.dto';
import { Clase, EstadoClase } from './entities/clase.entity';
import { SerieClase } from './entities/serie-clase.entity';
import { fechasDeSerie, Intervalo, seSuperponen } from './serie.util';
import { generarReservasFijas } from '../alumnos/reservas-fijas';

export const CUPO_DEFAULT = 6;
const MAX_DIAS_ADMIN = 62;
const MAX_DIAS_PUBLICO = 31;
const DIAS_PUBLICO_DEFAULT = 14;

export interface ClaseResumen {
  id: number;
  servicioId: number;
  servicio: string;
  profesional: { id: number; nombre: string };
  inicio: Date;
  fin: Date;
  fecha: string;
  hora: string;
  duracionMin: number;
  cupo: number;
  ocupados: number;
  libres: number;
  sala: string | null;
  estado: EstadoClase;
  serieId: number | null;
}

export type ClasePublica = Pick<
  ClaseResumen,
  | 'id'
  | 'inicio'
  | 'fin'
  | 'fecha'
  | 'hora'
  | 'duracionMin'
  | 'cupo'
  | 'libres'
  | 'profesional'
>;

export interface ClaseDetalle extends ClaseResumen {
  confirmados: number;
  pendientes: number;
  reservas: {
    id: string;
    estado: EstadoReserva;
    primeraVez: boolean;
    venceEn: Date;
    /** Alumno con este horario fijo (no una reserva suelta). */
    fija: boolean;
    cliente: {
      id: string;
      nombre: string;
      apellido: string;
      email: string;
      telefono: string;
    };
  }[];
}

@Injectable()
export class ClasesService implements OnApplicationBootstrap {
  private readonly logger = new Logger(ClasesService.name);
  private readonly tz: string;
  private readonly horizonteSemanas: number;

  constructor(
    @InjectRepository(Clase) private readonly clases: Repository<Clase>,
    @InjectRepository(SerieClase)
    private readonly series: Repository<SerieClase>,
    @InjectRepository(Servicio)
    private readonly servicios: Repository<Servicio>,
    @InjectRepository(Profesional)
    private readonly profesionales: Repository<Profesional>,
    @InjectRepository(Reserva) private readonly reservas: Repository<Reserva>,
    @InjectDataSource() private readonly dataSource: DataSource,
    config: ConfigService,
  ) {
    this.tz = config.get<string>('STUDIO_TIMEZONE', DEFAULT_TZ);
    this.horizonteSemanas = Number(config.get('CLASES_HORIZONTE_SEMANAS', 8));
  }

  // ---------- Consultas ----------

  async listarAdmin(q: ListarClasesQuery): Promise<ClaseResumen[]> {
    const { inicio, fin } = this.rango(q.desde, q.hasta, MAX_DIAS_ADMIN);
    const clases = await this.clases.find({
      where: {
        inicio: Between(inicio, new Date(fin.getTime() - 1)),
        profesionalId: q.profesionalId,
        servicioId: q.servicioId,
      },
      relations: { servicio: true, profesional: true },
      order: { inicio: 'ASC' },
    });
    return this.conOcupacion(clases);
  }

  /** Paso 2 de la landing: clases futuras y activas de un servicio. */
  async listarPublico(q: ListarClasesPublicQuery): Promise<ClasePublica[]> {
    const hoy = fechaLocal(new Date(), this.tz);
    const desde = q.desde && q.desde > hoy ? q.desde : hoy;
    const hasta = q.hasta ?? sumarDias(desde, DIAS_PUBLICO_DEFAULT - 1);
    const { inicio, fin } = this.rango(desde, hasta, MAX_DIAS_PUBLICO);
    const ahora = new Date();

    const clases = await this.clases
      .createQueryBuilder('c')
      .innerJoinAndSelect('c.servicio', 's')
      .innerJoinAndSelect('c.profesional', 'p')
      .where('c.servicio_id = :servicioId', { servicioId: q.servicioId })
      .andWhere('s.activo = true AND s.tipo = :tipo', {
        tipo: TipoServicio.CLASE,
      })
      .andWhere('c.estado = :estado', { estado: EstadoClase.ACTIVA })
      .andWhere('c.inicio >= :desde AND c.inicio < :fin', {
        desde: inicio > ahora ? inicio : ahora,
        fin,
      })
      .orderBy('c.inicio', 'ASC')
      .getMany();

    const resumen = await this.conOcupacion(clases);
    return resumen.map(
      ({
        id,
        inicio,
        fin,
        fecha,
        hora,
        duracionMin,
        cupo,
        libres,
        profesional,
      }) => ({
        id,
        inicio,
        fin,
        fecha,
        hora,
        duracionMin,
        cupo,
        libres,
        profesional,
      }),
    );
  }

  async detalle(id: number): Promise<ClaseDetalle> {
    const clase = await this.buscar(id);
    const [resumen] = await this.conOcupacion([clase]);
    const reservas = await this.reservas.find({
      where: this.filtroReservasActivas(id),
      relations: { cliente: true },
      order: { createdAt: 'ASC' },
    });
    return {
      ...resumen,
      confirmados: reservas.filter((r) => r.estado === EstadoReserva.CONFIRMADA)
        .length,
      pendientes: reservas.filter((r) => r.estado === EstadoReserva.PENDIENTE)
        .length,
      reservas: reservas.map((r) => ({
        id: r.id,
        estado: r.estado,
        primeraVez: r.primeraVez,
        venceEn: r.venceEn,
        fija: r.inscripcionId !== null,
        cliente: {
          id: r.cliente.id,
          nombre: r.cliente.nombre,
          apellido: r.cliente.apellido,
          email: r.cliente.email,
          telefono: r.cliente.telefono,
        },
      })),
    };
  }

  // ---------- Alta y edición ----------

  /** Crea una clase suelta o, con repetirSemanal, una serie semanal. */
  async crear(dto: CreateClaseDto): Promise<ClaseResumen[]> {
    this.validarFecha(dto.fecha, 'fecha');
    const servicio = await this.validarServicio(dto.servicioId);
    await this.validarProfesional(dto.profesionalId, servicio.id);

    const duracionMin = dto.duracionMin ?? servicio.duracionMin;
    const cupo = dto.cupo ?? CUPO_DEFAULT;
    const sala = dto.sala ?? null;
    const primerInicio = localToUtc(dto.fecha, dto.hora, this.tz);
    if (primerInicio <= new Date()) {
      throw new BadRequestException('No se puede crear una clase en el pasado');
    }

    const base = {
      servicioId: servicio.id,
      profesionalId: dto.profesionalId,
      duracionMin,
      cupo,
      sala,
    };

    if (!dto.repetirSemanal) {
      if (dto.repetirHasta) {
        throw new BadRequestException('repetirHasta requiere repetirSemanal');
      }
      const nueva = this.clases.create({ ...base, inicio: primerInicio });
      await this.dataSource.transaction(async (m) => {
        await this.exigirSinSuperposicion(m, dto.profesionalId, [
          this.intervalo(nueva),
        ]);
        await m.save(nueva);
      });
      return this.resumenes([nueva.id]);
    }

    if (dto.repetirHasta) {
      this.validarFecha(dto.repetirHasta, 'repetirHasta');
      if (dto.repetirHasta < dto.fecha) {
        throw new BadRequestException(
          'repetirHasta no puede ser anterior a fecha',
        );
      }
    }

    const ids = await this.dataSource.transaction(async (m) => {
      const serie = await m.save(
        m.create(SerieClase, {
          ...base,
          diaSemana: diaSemana(dto.fecha),
          hora: dto.hora,
          desde: dto.fecha,
          hasta: dto.repetirHasta ?? null,
        }),
      );
      const fechas = fechasDeSerie({
        diaSemana: serie.diaSemana,
        desde: serie.desde,
        hasta: serie.hasta,
        generadaHasta: null,
        limite: this.limiteGeneracion(),
      });
      const nuevas = fechas.map((fecha) =>
        m.create(Clase, {
          ...base,
          serieId: serie.id,
          inicio: localToUtc(fecha, serie.hora, this.tz),
        }),
      );
      await this.exigirSinSuperposicion(
        m,
        dto.profesionalId,
        nuevas.map((c) => this.intervalo(c)),
      );
      await m.save(nuevas);
      await m.update(SerieClase, serie.id, {
        generadaHasta: this.limiteGeneracion(),
      });
      return nuevas.map((c) => c.id);
    });
    return this.resumenes(ids);
  }

  async actualizar(id: number, dto: UpdateClaseDto): Promise<ClaseResumen> {
    await this.dataSource.transaction(async (m) => {
      // Bloquea la clase para que no entren reservas mientras se edita.
      const clase = await m.findOne(Clase, {
        where: { id },
        lock: { mode: 'pessimistic_write' },
      });
      if (!clase) throw new NotFoundException('Clase no encontrada');
      if (clase.estado !== EstadoClase.ACTIVA) {
        throw new BadRequestException('La clase está cancelada');
      }
      if (clase.inicio <= new Date()) {
        throw new BadRequestException('La clase ya empezó o terminó');
      }

      const ocupados = await this.contarOcupados(m, [id]).then(
        (r) => r.get(id) ?? 0,
      );
      const cambiaHorario =
        dto.fecha !== undefined ||
        dto.hora !== undefined ||
        dto.duracionMin !== undefined;

      if (cambiaHorario && ocupados > 0) {
        throw new ConflictException(
          'La clase tiene reservas: para cambiar día u horario cancelala y creá otra',
        );
      }
      if (dto.cupo !== undefined && dto.cupo < ocupados) {
        throw new BadRequestException(
          `El cupo no puede ser menor a los ${ocupados} lugares ocupados`,
        );
      }

      if (dto.fecha !== undefined || dto.hora !== undefined) {
        const fecha = dto.fecha ?? fechaLocal(clase.inicio, this.tz);
        this.validarFecha(fecha, 'fecha');
        const inicio = localToUtc(
          fecha,
          dto.hora ?? horaLocal(clase.inicio, this.tz),
          this.tz,
        );
        if (inicio <= new Date()) {
          throw new BadRequestException(
            'No se puede mover una clase al pasado',
          );
        }
        clase.inicio = inicio;
      }
      if (dto.duracionMin !== undefined) clase.duracionMin = dto.duracionMin;
      if (dto.cupo !== undefined) clase.cupo = dto.cupo;
      if (dto.sala !== undefined) clase.sala = dto.sala;

      const cambiaProfesional =
        dto.profesionalId !== undefined &&
        dto.profesionalId !== clase.profesionalId;
      if (cambiaProfesional) {
        await this.validarProfesional(dto.profesionalId!, clase.servicioId);
        clase.profesionalId = dto.profesionalId!;
      }

      if (cambiaHorario || cambiaProfesional) {
        await this.exigirSinSuperposicion(
          m,
          clase.profesionalId,
          [this.intervalo(clase)],
          id,
        );
      }
      await m.save(clase);
      if (cambiaProfesional) {
        await m.update(
          Reserva,
          { claseId: id },
          { profesionalId: clase.profesionalId },
        );
      }
    });
    const [resumen] = await this.resumenes([id]);
    return resumen;
  }

  // ---------- Series ----------

  @Cron('0 3 * * *', { name: 'extender-series' })
  async extenderSeries(): Promise<void> {
    const hoy = fechaLocal(new Date(), this.tz);
    const limite = this.limiteGeneracion();
    const series = await this.series.find({
      where: {
        activa: true,
        // Un servicio inactivo conserva sus clases pero no suma nuevas. Si se
        // reactiva, la serie retoma desde hoy.
        servicio: { activo: true },
        hasta: Or(IsNull(), MoreThanOrEqual(hoy)),
        generadaHasta: Or(IsNull(), LessThan(limite)),
      },
    });

    for (const serie of series) {
      const fechas = fechasDeSerie({
        diaSemana: serie.diaSemana,
        desde: serie.desde,
        hasta: serie.hasta,
        generadaHasta: serie.generadaHasta,
        limite,
        minimo: hoy,
      });
      await this.dataSource.transaction(async (m) => {
        const candidatas = fechas.map((fecha) =>
          m.create(Clase, {
            servicioId: serie.servicioId,
            profesionalId: serie.profesionalId,
            duracionMin: serie.duracionMin,
            cupo: serie.cupo,
            sala: serie.sala,
            serieId: serie.id,
            inicio: localToUtc(fecha, serie.hora, this.tz),
          }),
        );
        const conflictos = await this.superposiciones(
          m,
          serie.profesionalId,
          candidatas.map((c) => this.intervalo(c)),
        );
        const libres = candidatas.filter(
          (c) => !conflictos.has(c.inicio.getTime()),
        );
        if (libres.length < candidatas.length) {
          this.logger.warn(
            `Serie ${serie.id}: ${candidatas.length - libres.length} clase(s) omitida(s) por superposición`,
          );
        }
        if (libres.length) {
          const { raw } = await m
            .createQueryBuilder()
            .insert()
            .into(Clase)
            .values(libres)
            .orIgnore()
            .returning('id')
            .execute();
          // Solo las recién creadas: en las demás los alumnos ya tienen (o
          // cancelaron) su reserva fija.
          const nuevas = (raw as { id: number }[]).map((r) => r.id);
          const sinLugar = await generarReservasFijas(m, nuevas, this.tz);
          if (sinLugar.length) {
            this.logger.warn(
              `Serie ${serie.id}: ${sinLugar.length} reserva(s) fija(s) sin lugar`,
            );
          }
        }
        await m.update(SerieClase, serie.id, { generadaHasta: limite });
      });
    }
  }

  async onApplicationBootstrap(): Promise<void> {
    // Por si el servidor estuvo apagado a la hora del cron.
    await this.extenderSeries().catch((err) =>
      this.logger.error('No se pudieron extender las series', err),
    );
  }

  // ---------- Helpers ----------

  private async buscar(id: number): Promise<Clase> {
    const clase = await this.clases.findOne({
      where: { id },
      relations: { servicio: true, profesional: true },
    });
    if (!clase) throw new NotFoundException('Clase no encontrada');
    return clase;
  }

  private async resumenes(ids: number[]): Promise<ClaseResumen[]> {
    const clases = await this.clases.find({
      where: { id: In(ids) },
      relations: { servicio: true, profesional: true },
      order: { inicio: 'ASC' },
    });
    return this.conOcupacion(clases);
  }

  private async conOcupacion(clases: Clase[]): Promise<ClaseResumen[]> {
    const ocupados = await this.contarOcupados(
      this.dataSource.manager,
      clases.map((c) => c.id),
    );
    return clases.map((c) => {
      const usados = ocupados.get(c.id) ?? 0;
      return {
        id: c.id,
        servicioId: c.servicioId,
        servicio: c.servicio.nombre,
        profesional: { id: c.profesional.id, nombre: c.profesional.nombre },
        inicio: c.inicio,
        fin: new Date(c.inicio.getTime() + c.duracionMin * 60_000),
        fecha: fechaLocal(c.inicio, this.tz),
        hora: horaLocal(c.inicio, this.tz),
        duracionMin: c.duracionMin,
        cupo: c.cupo,
        ocupados: usados,
        libres: Math.max(0, c.cupo - usados),
        sala: c.sala,
        estado: c.estado,
        serieId: c.serieId,
      };
    });
  }

  /**
   * Lugares ocupados por clase: reservas confirmadas + pendientes que todavía
   * no vencieron (aunque el cron no las haya marcado como VENCIDA).
   */
  async contarOcupados(
    m: EntityManager,
    claseIds: number[],
  ): Promise<Map<number, number>> {
    if (!claseIds.length) return new Map();
    const rows: { id: number; total: string }[] = await m
      .createQueryBuilder(Reserva, 'r')
      .select('r.clase_id', 'id')
      .addSelect('COUNT(*)', 'total')
      .where('r.clase_id IN (:...ids)', { ids: claseIds })
      .andWhere(
        `(r.estado = :confirmada OR (r.estado = :pendiente AND r.vence_en > now()))`,
        {
          confirmada: EstadoReserva.CONFIRMADA,
          pendiente: EstadoReserva.PENDIENTE,
        },
      )
      .groupBy('r.clase_id')
      .getRawMany();
    return new Map(rows.map((r) => [Number(r.id), Number(r.total)]));
  }

  private filtroReservasActivas(claseId: number) {
    const ahora = new Date();
    return [
      { claseId, estado: EstadoReserva.CONFIRMADA },
      { claseId, estado: EstadoReserva.PENDIENTE, venceEn: MoreThan(ahora) },
    ];
  }

  private async validarServicio(id: number): Promise<Servicio> {
    const servicio = await this.servicios.findOneBy({ id });
    if (!servicio || !servicio.activo) {
      throw new BadRequestException('El servicio no existe o está inactivo');
    }
    if (servicio.tipo !== TipoServicio.CLASE) {
      throw new BadRequestException(
        'Solo los servicios de tipo CLASE tienen clases',
      );
    }
    return servicio;
  }

  async validarProfesional(id: number, servicioId: number): Promise<void> {
    const p = await this.profesionales.findOne({
      where: { id },
      relations: { servicios: true },
    });
    if (!p || !p.activo) {
      throw new BadRequestException('El profesional no existe o está inactivo');
    }
    if (!p.servicios.some((s) => s.id === servicioId)) {
      throw new BadRequestException(
        `${p.nombre} no tiene asignado este servicio (ver "Clases que dicta")`,
      );
    }
  }

  async exigirSinSuperposicion(
    m: EntityManager,
    profesionalId: number,
    intervalos: Intervalo[],
    excluir?: number | number[],
  ): Promise<void> {
    const conflictos = await this.superposiciones(
      m,
      profesionalId,
      intervalos,
      excluir,
    );
    if (conflictos.size) {
      const detalle = [...conflictos.values()]
        .slice(0, 5)
        .map(
          (c) =>
            `${fechaLocal(c.inicio, this.tz)} ${horaLocal(c.inicio, this.tz)}`,
        )
        .join(', ');
      throw new ConflictException(
        `El profesional ya tiene otra clase o un turno en ese horario (${detalle})`,
      );
    }
  }

  /**
   * Devuelve, por inicio de cada intervalo nuevo, la clase o el turno con el que
   * choca. Bloquea la agenda: mientras tanto no puede entrar un turno.
   * `excluir`: clases que se están moviendo (no chocan consigo mismas).
   */
  async superposiciones(
    m: EntityManager,
    profesionalId: number,
    intervalos: Intervalo[],
    excluir?: number | number[],
  ): Promise<Map<number, Intervalo>> {
    const excluirIds =
      excluir === undefined ? [] : Array.isArray(excluir) ? excluir : [excluir];
    if (!intervalos.length) return new Map();
    await bloquearAgenda(m, [profesionalId]);
    const desde = new Date(
      Math.min(...intervalos.map((i) => i.inicio.getTime())),
    );
    const hasta = new Date(Math.max(...intervalos.map((i) => i.fin.getTime())));
    const clases = await m.find(Clase, {
      where: {
        profesionalId,
        estado: EstadoClase.ACTIVA,
        // Una clase existente puede empezar hasta 5 h antes y aún superponerse.
        inicio: Between(new Date(desde.getTime() - 5 * 3600_000), hasta),
        id: excluirIds.length ? Not(In(excluirIds)) : undefined,
      },
    });
    const existentes = [
      ...clases.map((c) => this.intervalo(c)),
      ...(await turnosVigentes(m, [profesionalId], desde, hasta)),
    ];
    const conflictos = new Map<number, Intervalo>();
    for (const nuevo of intervalos) {
      const choque = existentes.find((e) => seSuperponen(nuevo, e));
      if (choque) conflictos.set(nuevo.inicio.getTime(), choque);
    }
    return conflictos;
  }

  private intervalo(c: Pick<Clase, 'inicio' | 'duracionMin'>): Intervalo {
    return {
      inicio: c.inicio,
      fin: new Date(c.inicio.getTime() + c.duracionMin * 60_000),
    };
  }

  private rango(desde: string, hasta: string, maxDias: number) {
    this.validarFecha(desde, 'desde');
    this.validarFecha(hasta, 'hasta');
    if (hasta < desde)
      throw new BadRequestException('hasta no puede ser anterior a desde');
    if (hasta > sumarDias(desde, maxDias - 1)) {
      throw new BadRequestException(
        `El rango no puede superar ${maxDias} días`,
      );
    }
    return rangoDias(desde, hasta, this.tz);
  }

  private validarFecha(fecha: string, campo: string): void {
    if (!esFechaValida(fecha))
      throw new BadRequestException(`${campo} no es una fecha válida`);
  }

  private limiteGeneracion(): string {
    return sumarDias(
      fechaLocal(new Date(), this.tz),
      this.horizonteSemanas * 7,
    );
  }
}
