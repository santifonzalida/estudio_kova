import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectDataSource } from '@nestjs/typeorm';
import {
  Brackets,
  DataSource,
  EntityManager,
  In,
  QueryFailedError,
} from 'typeorm';
import { PlanPilates } from '../catalogo/entities/plan-pilates.entity';
import { TipoServicio } from '../catalogo/entities/servicio.entity';
import { Clase, EstadoClase } from '../clases/entities/clase.entity';
import { SerieClase } from '../clases/entities/serie-clase.entity';
import { Cliente } from '../clientes/entities/cliente.entity';
import {
  DEFAULT_TZ,
  esFechaValida,
  fechaLocal,
  horaLocal,
  localToUtc,
  sumarDias,
} from '../common/fecha';
import {
  BajaAlumnoDto,
  CrearAlumnoDto,
  EditarAlumnoDto,
} from './dto/alumno.dto';
import { CuotasService, ResumenCuotas } from './cuotas.service';
import { Inscripcion } from './entities/inscripcion.entity';
import {
  cancelarReservasFijas,
  ClaseOmitida,
  generarReservasFijas,
} from './reservas-fijas';

const DIAS = [
  '',
  'Lunes',
  'Martes',
  'Miércoles',
  'Jueves',
  'Viernes',
  'Sábado',
  'Domingo',
];

/** Una serie semanal que se puede asignar como horario fijo. */
export interface HorarioPilates {
  serieId: number;
  diaSemana: number;
  hora: string;
  duracionMin: number;
  cupo: number;
  /** Alumnos fijos con la inscripción vigente. */
  inscriptos: number;
  profesional: { id: number; nombre: string };
}

export interface AlumnoPilates {
  /** Id de la inscripción. */
  id: string;
  cliente: {
    id: string;
    nombre: string;
    apellido: string;
    email: string;
    telefono: string;
  };
  plan: {
    clasesSemanales: number;
    precioEfectivo: number | null;
    precioTransferencia: number | null;
  };
  desde: string;
  hasta: string | null;
  horarios: Omit<HorarioPilates, 'cupo' | 'inscriptos'>[];
  cuotas: ResumenCuotas;
}

export interface AlumnoGuardado {
  alumno: AlumnoPilates;
  /** Clases de sus horarios que estaban completas: en esas no tiene lugar. */
  sinLugar: { fecha: string; hora: string }[];
}

@Injectable()
export class AlumnosService {
  private readonly tz: string;

  constructor(
    @InjectDataSource() private readonly ds: DataSource,
    private readonly cuotas: CuotasService,
    config: ConfigService,
  ) {
    this.tz = config.get<string>('STUDIO_TIMEZONE', DEFAULT_TZ);
  }

  /** Series de Pilates vigentes, con cuántos alumnos fijos tiene cada una. */
  async horarios(): Promise<HorarioPilates[]> {
    const hoy = this.hoy();
    const series = await this.ds
      .getRepository(SerieClase)
      .createQueryBuilder('s')
      .innerJoinAndSelect('s.profesional', 'p')
      .innerJoin('s.servicio', 'sv', 'sv.tipo = :tipo', {
        tipo: TipoServicio.CLASE,
      })
      .where('s.activa = true')
      .andWhere('(s.hasta IS NULL OR s.hasta >= :hoy)', { hoy })
      .orderBy('s.dia_semana', 'ASC')
      .addOrderBy('s.hora', 'ASC')
      .addOrderBy('p.nombre', 'ASC')
      .getMany();
    const inscriptos = await this.contarInscriptos(
      this.ds.manager,
      series.map((s) => s.id),
    );
    return series.map((s) => ({
      ...this.horario(s),
      cupo: s.cupo,
      inscriptos: inscriptos.get(s.id) ?? 0,
    }));
  }

  /** Alumnos con la inscripción vigente o que empieza más adelante. */
  async listar(): Promise<AlumnoPilates[]> {
    const inscripciones = await this.consulta(this.ds.manager)
      .where('(i.hasta IS NULL OR i.hasta >= :hoy)', { hoy: this.hoy() })
      .orderBy('c.apellido', 'ASC')
      .addOrderBy('c.nombre', 'ASC')
      .getMany();
    const cuotas = await this.cuotas.resumen(inscripciones.map((i) => i.id));
    return inscripciones.map((i) => this.toAlumno(i, cuotas.get(i.id)!));
  }

  async crear(dto: CrearAlumnoDto): Promise<AlumnoGuardado> {
    const desde = dto.desde ?? this.hoy();
    if (!esFechaValida(desde)) {
      throw new BadRequestException('desde no es una fecha válida');
    }
    if (desde < sumarDias(this.hoy(), -31)) {
      throw new BadRequestException(
        'La fecha de inicio no puede ser de hace más de un mes',
      );
    }

    const { id, omitidas } = await this.transaccion(async (m) => {
      const plan = await this.plan(m, dto.clasesSemanales);
      const series = await this.seriesParaAsignar(m, dto.serieIds, plan, desde);
      const cliente = await this.cliente(m, dto);
      const abierta = await m.findOne(Inscripcion, {
        where: { clienteId: cliente.id },
        order: { desde: 'DESC' },
      });
      if (abierta && (abierta.hasta === null || abierta.hasta >= desde)) {
        throw new ConflictException(
          `${cliente.nombre} ${cliente.apellido} ya es alumno: cambiale el plan o los horarios desde Alumnos`,
        );
      }
      const inscripcion = await m.save(
        m.create(Inscripcion, {
          clienteId: cliente.id,
          planId: plan.id,
          desde,
          hasta: null,
          series,
        }),
      );
      const omitidas = await this.generar(
        m,
        inscripcion,
        series.map((s) => s.id),
      );
      await this.cuotas.generar(m, [inscripcion.id]);
      return { id: inscripcion.id, omitidas };
    });
    return this.guardado(id, omitidas);
  }

  async editar(id: string, dto: EditarAlumnoDto): Promise<AlumnoGuardado> {
    const omitidas = await this.transaccion(async (m) => {
      // Primero se bloquea (el bloqueo no admite las relaciones) y después se carga.
      const bloqueada = await m.findOne(Inscripcion, {
        where: { id },
        lock: { mode: 'pessimistic_write' },
      });
      if (!bloqueada) throw new NotFoundException('Alumno no encontrado');
      const inscripcion = await m.findOneOrFail(Inscripcion, {
        where: { id },
        relations: { series: true, plan: true },
      });
      if (inscripcion.hasta !== null) {
        throw new ConflictException('El alumno está dado de baja');
      }

      const datos = this.datosCliente(dto);
      if (Object.keys(datos).length) {
        await m.update(Cliente, inscripcion.clienteId, datos);
      }

      if (dto.clasesSemanales === undefined && dto.serieIds === undefined) {
        return [];
      }
      const plan =
        dto.clasesSemanales === undefined
          ? inscripcion.plan
          : await this.plan(m, dto.clasesSemanales);
      const actuales = inscripcion.series.map((s) => s.id);
      const pedidas = dto.serieIds ?? actuales;
      const agregadas = pedidas.filter((s) => !actuales.includes(s));
      const quitadas = actuales.filter((s) => !pedidas.includes(s));
      if (pedidas.length !== plan.clasesSemanales) {
        throw new BadRequestException(this.mensajeCantidad(plan));
      }
      const nuevas = await this.seriesParaAsignar(
        m,
        agregadas,
        null,
        inscripcion.desde,
        inscripcion.id,
      );

      await cancelarReservasFijas(m, inscripcion.id, { serieIds: quitadas });
      inscripcion.planId = plan.id;
      inscripcion.plan = plan;
      inscripcion.series = [
        ...inscripcion.series.filter((s) => pedidas.includes(s.id)),
        ...nuevas,
      ];
      await m.save(inscripcion);
      return this.generar(m, inscripcion, agregadas);
    });
    return this.guardado(id, omitidas);
  }

  /** Deja de ser alumno: se cancelan sus reservas fijas posteriores a `hasta`. */
  async baja(id: string, dto: BajaAlumnoDto): Promise<AlumnoPilates> {
    const hoy = this.hoy();
    const hasta = dto.hasta ?? hoy;
    if (!esFechaValida(hasta)) {
      throw new BadRequestException('hasta no es una fecha válida');
    }
    if (hasta < hoy) {
      throw new BadRequestException('La baja no puede ser en una fecha pasada');
    }
    await this.ds.transaction(async (m) => {
      const inscripcion = await m.findOne(Inscripcion, {
        where: { id },
        lock: { mode: 'pessimistic_write' },
      });
      if (!inscripcion) throw new NotFoundException('Alumno no encontrado');
      if (inscripcion.hasta !== null) {
        throw new ConflictException('El alumno ya estaba dado de baja');
      }
      await m.update(Inscripcion, id, { hasta });
      await this.cuotas.borrarPosteriores(m, id, hasta);
      await cancelarReservasFijas(m, id, {
        despuesDe: localToUtc(sumarDias(hasta, 1), '00:00', this.tz),
      });
    });
    return this.buscar(id);
  }

  // ---------- Internos ----------

  private consulta(m: EntityManager) {
    return m
      .createQueryBuilder(Inscripcion, 'i')
      .innerJoinAndSelect('i.cliente', 'c')
      .innerJoinAndSelect('i.plan', 'pl')
      .leftJoinAndSelect('i.series', 's')
      .leftJoinAndSelect('s.profesional', 'p');
  }

  private async buscar(id: string): Promise<AlumnoPilates> {
    const i = await this.consulta(this.ds.manager)
      .where('i.id = :id', { id })
      .getOne();
    if (!i) throw new NotFoundException('Alumno no encontrado');
    const cuotas = await this.cuotas.resumen([id]);
    return this.toAlumno(i, cuotas.get(id)!);
  }

  private async guardado(
    id: string,
    omitidas: ClaseOmitida[],
  ): Promise<AlumnoGuardado> {
    return {
      alumno: await this.buscar(id),
      sinLugar: omitidas
        .sort((a, b) => a.inicio.getTime() - b.inicio.getTime())
        .map((o) => ({
          fecha: fechaLocal(o.inicio, this.tz),
          hora: horaLocal(o.inicio, this.tz),
        })),
    };
  }

  /** Reservas fijas en las clases de esas series desde que empieza. */
  private async generar(
    m: EntityManager,
    inscripcion: Inscripcion,
    serieIds: number[],
  ): Promise<ClaseOmitida[]> {
    if (!serieIds.length) return [];
    const clases = await m
      .createQueryBuilder(Clase, 'c')
      .select('c.id', 'id')
      .where('c.serie_id IN (:...serieIds)', { serieIds })
      .andWhere('c.estado = :estado', { estado: EstadoClase.ACTIVA })
      .andWhere('c.inicio >= :desde', {
        desde: localToUtc(inscripcion.desde, '00:00', this.tz),
      })
      .andWhere('c.inicio > now()')
      .getRawMany<{ id: number }>();
    return generarReservasFijas(
      m,
      clases.map((c) => c.id),
      this.tz,
      [inscripcion.id],
    );
  }

  private async plan(
    m: EntityManager,
    clasesSemanales: number,
  ): Promise<PlanPilates> {
    const plan = await m.findOneBy(PlanPilates, { clasesSemanales });
    if (!plan) {
      throw new BadRequestException(
        `No existe el plan de ${clasesSemanales} clases por semana`,
      );
    }
    return plan;
  }

  /**
   * Valida y bloquea las series que se van a asignar: que existan, sigan
   * vigentes y tengan lugar para un alumno fijo más. Con `plan`, además, que
   * sean tantas como las clases del plan.
   */
  private async seriesParaAsignar(
    m: EntityManager,
    ids: number[],
    plan: PlanPilates | null,
    desde: string,
    excluirInscripcion?: string,
  ): Promise<SerieClase[]> {
    if (plan && ids.length !== plan.clasesSemanales) {
      throw new BadRequestException(this.mensajeCantidad(plan));
    }
    if (!ids.length) return [];
    // El bloqueo ordena dos altas simultáneas en el mismo horario.
    const bloqueadas = await m.find(SerieClase, {
      where: { id: In(ids) },
      order: { id: 'ASC' },
      lock: { mode: 'pessimistic_write' },
    });
    if (bloqueadas.length !== ids.length) {
      throw new BadRequestException('Algún horario no existe');
    }
    const series = await m.find(SerieClase, {
      where: { id: In(ids) },
      relations: { servicio: true },
    });
    if (series.length !== ids.length) {
      throw new BadRequestException('Algún horario no existe');
    }
    const inscriptos = await this.contarInscriptos(m, ids, excluirInscripcion);
    for (const s of series) {
      const nombre = `${DIAS[s.diaSemana]} ${s.hora}`;
      if (
        !s.activa ||
        s.servicio.tipo !== TipoServicio.CLASE ||
        (s.hasta !== null && s.hasta < desde)
      ) {
        throw new BadRequestException(
          `El horario ${nombre} ya no está vigente`,
        );
      }
      if ((inscriptos.get(s.id) ?? 0) >= s.cupo) {
        throw new ConflictException(
          `El horario ${nombre} está completo: tiene ${s.cupo} alumnos fijos`,
        );
      }
    }
    return series;
  }

  /** Inscripciones vigentes (o que empiezan más adelante) por serie. */
  async contarInscriptos(
    m: EntityManager,
    serieIds: number[],
    excluirInscripcion?: string,
  ): Promise<Map<number, number>> {
    if (!serieIds.length) return new Map();
    const qb = m
      .createQueryBuilder(Inscripcion, 'i')
      .innerJoin('i.series', 's')
      .select('s.id', 'id')
      .addSelect('COUNT(*)', 'total')
      .where('s.id IN (:...serieIds)', { serieIds })
      .andWhere(
        new Brackets((w) =>
          w.where('i.hasta IS NULL').orWhere('i.hasta >= :hoy', {
            hoy: this.hoy(),
          }),
        ),
      )
      .groupBy('s.id');
    if (excluirInscripcion) {
      qb.andWhere('i.id <> :excluir', { excluir: excluirInscripcion });
    }
    const filas = await qb.getRawMany<{ id: number; total: string }>();
    return new Map(filas.map((f) => [Number(f.id), Number(f.total)]));
  }

  /**
   * La persona por su correo: si ya existe (por ejemplo, reservó una clase de
   * prueba) se actualizan sus datos con los que cargó el estudio.
   */
  private async cliente(m: EntityManager, dto: CrearAlumnoDto) {
    const datos = this.datosCliente(dto) as Required<
      ReturnType<AlumnosService['datosCliente']>
    >;
    const existente = await m.findOneBy(Cliente, { email: datos.email });
    if (!existente) return m.save(m.create(Cliente, datos));
    await m.update(Cliente, existente.id, datos);
    return { ...existente, ...datos };
  }

  private datosCliente(dto: Partial<CrearAlumnoDto>) {
    const datos: Partial<
      Pick<Cliente, 'nombre' | 'apellido' | 'telefono' | 'email'>
    > = {};
    if (dto.nombre !== undefined) datos.nombre = dto.nombre.trim();
    if (dto.apellido !== undefined) datos.apellido = dto.apellido.trim();
    if (dto.telefono !== undefined) datos.telefono = dto.telefono.trim();
    if (dto.email !== undefined) datos.email = dto.email.trim().toLowerCase();
    return datos;
  }

  private mensajeCantidad(plan: PlanPilates): string {
    const n = plan.clasesSemanales;
    return n === 1
      ? 'El plan de 1 clase por semana lleva 1 horario'
      : `El plan de ${n} clases por semana lleva ${n} horarios`;
  }

  /** Traduce el correo repetido de otra persona a un 409. */
  private async transaccion<T>(
    op: (m: EntityManager) => Promise<T>,
  ): Promise<T> {
    try {
      return await this.ds.transaction(op);
    } catch (err) {
      if (
        err instanceof QueryFailedError &&
        (err.driverError as { code?: string })?.code === '23505'
      ) {
        throw new ConflictException(
          'Ya existe otra persona con ese correo o ya es alumno',
        );
      }
      throw err;
    }
  }

  private horario(s: SerieClase): AlumnoPilates['horarios'][number] {
    return {
      serieId: s.id,
      diaSemana: s.diaSemana,
      hora: s.hora,
      duracionMin: s.duracionMin,
      profesional: { id: s.profesional.id, nombre: s.profesional.nombre },
    };
  }

  private toAlumno(i: Inscripcion, cuotas: ResumenCuotas): AlumnoPilates {
    return {
      id: i.id,
      cliente: {
        id: i.cliente.id,
        nombre: i.cliente.nombre,
        apellido: i.cliente.apellido,
        email: i.cliente.email,
        telefono: i.cliente.telefono,
      },
      plan: {
        clasesSemanales: i.plan.clasesSemanales,
        precioEfectivo: i.plan.precioEfectivo,
        precioTransferencia: i.plan.precioTransferencia,
      },
      desde: i.desde,
      hasta: i.hasta,
      cuotas,
      horarios: i.series
        .map((s) => this.horario(s))
        .sort((a, b) =>
          a.diaSemana !== b.diaSemana
            ? a.diaSemana - b.diaSemana
            : a.hora.localeCompare(b.hora),
        ),
    };
  }

  private hoy(): string {
    return fechaLocal(new Date(), this.tz);
  }
}
