import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectDataSource } from '@nestjs/typeorm';
import { Brackets, DataSource, EntityManager, In } from 'typeorm';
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
import {
  CrearBloqueoDto,
  FranjaDto,
  HorariosDelDiaQuery,
  ListarBloqueosQuery,
  TurnosDisponiblesQuery,
} from './dto/agenda.dto';
import { Bloqueo } from './entities/bloqueo.entity';
import { HorarioProfesional } from './entities/horario-profesional.entity';
import { horariosLibres } from './horarios.util';
import { bloqueosDe, clasesActivas, turnosVigentes } from './ocupacion';

export const DIAS_ADELANTE_DEFAULT = 30;

export interface HorarioDisponible {
  hora: string;
  inicio: Date;
  /**
   * Quiénes pueden atender. La primera es la que se asigna a quien no tiene
   * preferencia: la que tiene menos turnos ese día.
   */
  profesionalIds: number[];
}

export interface TurnosDisponibles {
  duracionMin: number;
  profesionales: { id: number; nombre: string }[];
  /** Todos los días pedidos, también los que no tienen lugar. */
  dias: { fecha: string; horarios: HorarioDisponible[] }[];
}

export interface BloqueoAdmin {
  id: number;
  /** null = todo el estudio. */
  profesional: { id: number; nombre: string } | null;
  desde: string;
  /** Inclusive. */
  hasta: string;
  /** null = días enteros. */
  horaDesde: string | null;
  horaHasta: string | null;
  motivo: string | null;
}

export interface BloqueoCreado extends BloqueoAdmin {
  /** Ya reservado en ese período: se mantiene, hay que resolverlo a mano. */
  afectados: { turnos: number; clases: number };
}

@Injectable()
export class AgendaService {
  private readonly tz: string;
  private readonly diasAdelante: number;

  constructor(
    @InjectDataSource() private readonly ds: DataSource,
    config: ConfigService,
  ) {
    this.tz = config.get<string>('STUDIO_TIMEZONE', DEFAULT_TZ);
    this.diasAdelante = Number(
      config.get('TURNOS_DIAS_ADELANTE', DIAS_ADELANTE_DEFAULT),
    );
  }

  // ---------- Horarios ----------

  async horarios(profesionalId: number): Promise<FranjaDto[]> {
    await this.exigirProfesional(profesionalId);
    const franjas = await this.ds.getRepository(HorarioProfesional).find({
      where: { profesionalId },
      order: { diaSemana: 'ASC', desde: 'ASC' },
    });
    return franjas.map(({ diaSemana, desde, hasta }) => ({
      diaSemana,
      desde,
      hasta,
    }));
  }

  /** Reemplaza la semana. Los turnos ya reservados no cambian. */
  async guardarHorarios(
    profesionalId: number,
    franjas: FranjaDto[],
  ): Promise<FranjaDto[]> {
    await this.exigirProfesional(profesionalId);
    const orden = [...franjas].sort(
      (a, b) => a.diaSemana - b.diaSemana || a.desde.localeCompare(b.desde),
    );
    orden.forEach((f, i) => {
      if (f.desde >= f.hasta) {
        throw new BadRequestException(
          `La franja ${f.desde}–${f.hasta} tiene que terminar después de empezar`,
        );
      }
      const previa = orden[i - 1];
      if (previa?.diaSemana === f.diaSemana && previa.hasta > f.desde) {
        throw new BadRequestException(
          `Las franjas ${previa.desde}–${previa.hasta} y ${f.desde}–${f.hasta} se superponen`,
        );
      }
    });
    await this.ds.transaction(async (m) => {
      await m.delete(HorarioProfesional, { profesionalId });
      if (orden.length) {
        await m.insert(
          HorarioProfesional,
          orden.map((f) => ({ ...f, profesionalId })),
        );
      }
    });
    return this.horarios(profesionalId);
  }

  // ---------- Bloqueos ----------

  async bloqueos(q: ListarBloqueosQuery): Promise<BloqueoAdmin[]> {
    const desde = q.desde ?? fechaLocal(new Date(), this.tz);
    this.validarFecha(desde, 'desde');
    const qb = this.ds
      .getRepository(Bloqueo)
      .createQueryBuilder('b')
      .leftJoinAndSelect('b.profesional', 'p')
      .where('b.fin > :desde', { desde: localToUtc(desde, '00:00', this.tz) })
      .orderBy('b.inicio', 'ASC');
    if (q.profesionalId !== undefined) {
      qb.andWhere(
        new Brackets((w) =>
          w
            .where('b.profesional_id = :id', { id: q.profesionalId })
            .orWhere('b.profesional_id IS NULL'),
        ),
      );
    }
    return (await qb.getMany()).map((b) => this.toBloqueo(b));
  }

  async crearBloqueo(dto: CrearBloqueoDto): Promise<BloqueoCreado> {
    this.validarFecha(dto.desde, 'desde');
    this.validarFecha(dto.hasta, 'hasta');
    if (dto.hasta < dto.desde) {
      throw new BadRequestException('hasta no puede ser anterior a desde');
    }
    if (!dto.horaDesde !== !dto.horaHasta) {
      throw new BadRequestException('Indicá desde qué hora y hasta qué hora');
    }
    let { inicio, fin } = rangoDias(dto.desde, dto.hasta, this.tz);
    if (dto.horaDesde && dto.horaHasta) {
      if (dto.desde !== dto.hasta) {
        throw new BadRequestException(
          'El horario solo se puede indicar para un único día',
        );
      }
      if (dto.horaDesde >= dto.horaHasta) {
        throw new BadRequestException(
          'La hora de fin tiene que ser posterior a la de inicio',
        );
      }
      inicio = localToUtc(dto.desde, dto.horaDesde, this.tz);
      fin = localToUtc(dto.desde, dto.horaHasta, this.tz);
    }
    const ahora = new Date();
    if (fin <= ahora) {
      throw new BadRequestException('No se puede bloquear un período pasado');
    }
    const profesionalId = dto.profesionalId ?? null;
    if (profesionalId !== null) await this.exigirProfesional(profesionalId);

    const repo = this.ds.getRepository(Bloqueo);
    const { id } = await repo.save(
      repo.create({ profesionalId, inicio, fin, motivo: dto.motivo ?? null }),
    );

    const ids =
      profesionalId !== null
        ? [profesionalId]
        : (
            await this.ds
              .getRepository(Profesional)
              .find({ select: { id: true } })
          ).map((p) => p.id);
    const desde = inicio > ahora ? inicio : ahora;
    const [bloqueo, turnos, clases] = await Promise.all([
      repo.findOneOrFail({ where: { id }, relations: { profesional: true } }),
      turnosVigentes(this.ds.manager, ids, desde, fin),
      clasesActivas(this.ds.manager, ids, desde, fin),
    ]);
    return {
      ...this.toBloqueo(bloqueo),
      afectados: { turnos: turnos.length, clases: clases.length },
    };
  }

  async borrarBloqueo(id: number): Promise<void> {
    const { affected } = await this.ds.getRepository(Bloqueo).delete(id);
    if (!affected) throw new NotFoundException('Bloqueo no encontrado');
  }

  // ---------- Turnos disponibles ----------

  /** Paso 2 de la landing para servicios TURNO. */
  async disponibles(q: TurnosDisponiblesQuery): Promise<TurnosDisponibles> {
    const servicio = await this.ds.getRepository(Servicio).findOne({
      where: {
        id: q.servicioId,
        tipo: TipoServicio.TURNO,
        activo: true,
        categoria: { activa: true },
      },
    });
    if (!servicio) throw new NotFoundException('Servicio no encontrado');
    if (q.desde) this.validarFecha(q.desde, 'desde');
    if (q.hasta) this.validarFecha(q.hasta, 'hasta');

    const { hoy, ultimo } = this.periodo();
    const desde = q.desde && q.desde > hoy ? q.desde : hoy;
    const hasta = q.hasta && q.hasta < ultimo ? q.hasta : ultimo;
    const profesionales = await this.candidatas(
      this.ds.manager,
      servicio.id,
      q.profesionalId,
    );
    return {
      duracionMin: servicio.duracionMin,
      profesionales: profesionales.map(({ id, nombre }) => ({ id, nombre })),
      dias: await this.calcular(
        this.ds.manager,
        servicio,
        profesionales,
        desde,
        hasta,
      ),
    };
  }

  /**
   * Horarios libres de un día para cargar un turno desde el panel: sin
   * anticipación mínima y aunque la profesional no se muestre en el sitio.
   */
  async disponiblesAdmin(q: HorariosDelDiaQuery): Promise<string[]> {
    this.validarFecha(q.fecha, 'fecha');
    const m = this.ds.manager;
    const servicio = await m.findOneBy(Servicio, {
      id: q.servicioId,
      tipo: TipoServicio.TURNO,
    });
    if (!servicio) throw new NotFoundException('Servicio no encontrado');
    const profesionales = await this.candidatas(
      m,
      servicio.id,
      q.profesionalId,
      { ocultas: true },
    );
    const [dia] = await this.calcular(
      m,
      { ...servicio, anticipacionMinHoras: 0 },
      profesionales,
      q.fecha,
      q.fecha,
    );
    return dia.horarios.map((h) => h.hora);
  }

  /** Profesionales activas que hacen un servicio (por defecto, las del sitio). */
  candidatas(
    m: EntityManager,
    servicioId: number,
    profesionalId?: number | null,
    opts: { ocultas?: boolean } = {},
  ): Promise<Profesional[]> {
    return m.find(Profesional, {
      where: {
        id: profesionalId ?? undefined,
        activo: true,
        mostrarEnSitio: opts.ocultas ? undefined : true,
        servicios: { id: servicioId },
      },
      order: { orden: 'ASC', id: 'ASC' },
    });
  }

  /** Primer y último día en los que se puede reservar un turno. */
  periodo(): { hoy: string; ultimo: string } {
    const hoy = fechaLocal(new Date(), this.tz);
    return { hoy, ultimo: sumarDias(hoy, this.diasAdelante) };
  }

  /**
   * Horarios libres de cada día. Para reservar hay que llamarlo dentro de la
   * transacción, con la agenda ya bloqueada (ver bloquearAgenda).
   */
  async calcular(
    m: EntityManager,
    servicio: Servicio,
    profesionales: Profesional[],
    desde: string,
    hasta: string,
  ): Promise<{ fecha: string; horarios: HorarioDisponible[] }[]> {
    const ids = profesionales.map((p) => p.id);
    const { inicio, fin } = rangoDias(desde, hasta, this.tz);
    const primero = new Date(
      Date.now() + servicio.anticipacionMinHoras * 3_600_000,
    );
    // De a una: dentro de una transacción comparten la conexión.
    const franjas = ids.length
      ? await m.findBy(HorarioProfesional, { profesionalId: In(ids) })
      : [];
    const turnos = await turnosVigentes(m, ids, inicio, fin);
    const clases = await clasesActivas(m, ids, inicio, fin);
    const bloqueos = await bloqueosDe(m, ids, inicio, fin);

    const agendas = profesionales.map((p) => ({
      id: p.id,
      franjas: franjas.filter((f) => f.profesionalId === p.id),
      turnos: turnos.filter((t) => t.profesionalId === p.id),
      ocupados: [
        ...turnos.filter((t) => t.profesionalId === p.id),
        ...clases.filter((c) => c.profesionalId === p.id),
        ...bloqueos.filter(
          (b) => b.profesionalId === null || b.profesionalId === p.id,
        ),
      ],
    }));

    const dias: { fecha: string; horarios: HorarioDisponible[] }[] = [];
    for (let fecha = desde; fecha <= hasta; fecha = sumarDias(fecha, 1)) {
      const dow = diaSemana(fecha);
      const horarios = new Map<string, HorarioDisponible>();
      // Menos turnos ese día primero; si empatan, el orden del panel.
      const orden = agendas
        .map((a) => ({
          ...a,
          carga: a.turnos.filter((t) => fechaLocal(t.inicio, this.tz) === fecha)
            .length,
        }))
        .sort((a, b) => a.carga - b.carga);

      for (const a of orden) {
        const libres = horariosLibres({
          franjas: a.franjas.filter((f) => f.diaSemana === dow),
          ocupados: a.ocupados,
          duracionMin: servicio.duracionMin,
          margenMin: servicio.margenMin,
          desde: primero,
          instante: (hora) => localToUtc(fecha, hora, this.tz),
        });
        for (const { hora, inicio } of libres) {
          const h = horarios.get(hora);
          if (h) h.profesionalIds.push(a.id);
          else horarios.set(hora, { hora, inicio, profesionalIds: [a.id] });
        }
      }
      dias.push({
        fecha,
        horarios: [...horarios.values()].sort((a, b) =>
          a.hora.localeCompare(b.hora),
        ),
      });
    }
    return dias;
  }

  // ---------- Internos ----------

  private toBloqueo(b: Bloqueo): BloqueoAdmin {
    const horaDesde = horaLocal(b.inicio, this.tz);
    const horaHasta = horaLocal(b.fin, this.tz);
    const diasEnteros = horaDesde === '00:00' && horaHasta === '00:00';
    return {
      id: b.id,
      profesional: b.profesional && {
        id: b.profesional.id,
        nombre: b.profesional.nombre,
      },
      desde: fechaLocal(b.inicio, this.tz),
      hasta: fechaLocal(new Date(b.fin.getTime() - 1), this.tz),
      horaDesde: diasEnteros ? null : horaDesde,
      horaHasta: diasEnteros ? null : horaHasta,
      motivo: b.motivo,
    };
  }

  private async exigirProfesional(id: number): Promise<void> {
    if (!(await this.ds.getRepository(Profesional).existsBy({ id }))) {
      throw new NotFoundException('Profesional no encontrado');
    }
  }

  private validarFecha(fecha: string, campo: string): void {
    if (!esFechaValida(fecha)) {
      throw new BadRequestException(`${campo} no es una fecha válida`);
    }
  }
}
