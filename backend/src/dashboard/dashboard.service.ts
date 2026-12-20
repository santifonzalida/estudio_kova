import { BadRequestException, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, In } from 'typeorm';
import { HorarioProfesional } from '../agenda/entities/horario-profesional.entity';
import { horariosLibres } from '../agenda/horarios.util';
import { bloqueosDe, clasesActivas, turnosVigentes } from '../agenda/ocupacion';
import { TipoServicio } from '../catalogo/entities/servicio.entity';
import { ClaseResumen, ClasesService } from '../clases/clases.service';
import { EstadoClase } from '../clases/entities/clase.entity';
import {
  DEFAULT_TZ,
  diaSemana,
  esFechaValida,
  fechaLocal,
  horaLocal,
  localToUtc,
  lunesDeSemana,
  rangoDias,
  sumarDias,
} from '../common/fecha';
import { Profesional } from '../profesionales/entities/profesional.entity';
import { EstadoReserva } from '../reservas/entities/reserva.entity';
import { ReservaAdmin, ReservasService } from '../reservas/reservas.service';

/** Resumen del área Pilates. */
export interface ResumenPilates {
  /** Hoy en el estudio (YYYY-MM-DD). */
  fecha: string;
  /** Lugares ocupados en las clases de hoy (confirmados + pendientes vigentes). */
  alumnosHoy: number;
  /** Reservas de clases pendientes y vigentes. */
  sinConfirmar: number;
  /** Clientes que confirmaron alguna clase. */
  alumnosActivos: number;
  /** Los que confirmaron su primera clase este mes. */
  alumnosNuevosMes: number;
  /** Lugares ocupados / cupo de las clases de lunes a sábado; null sin clases. */
  ocupacionSemanal: number | null;
  clasesHoy: ClaseResumen[];
  /** Pendientes de clases, la más próxima primero. */
  pendientes: ReservaAdmin[];
}

/** Resumen del área Turnos. */
export interface ResumenTurnos {
  fecha: string;
  turnosHoy: ReservaAdmin[];
  /** Cuántos profesionales atienden los turnos de hoy. */
  profesionalesHoy: number;
  sinConfirmar: number;
  /** Turnos vigentes de hoy al sábado (el domingo, hasta el sábado que viene). */
  turnosSemana: number;
  /** Medias horas libres que quedan hoy, sumando a todos los profesionales. */
  libresHoy: number;
  /** "HH:mm" del próximo horario libre de hoy. */
  proximoLibre: string | null;
  pendientes: ReservaAdmin[];
}

/** Un profesional en la agenda del día. */
export interface AgendaProfesional {
  id: number;
  nombre: string;
  /** Cuándo atiende turnos ese día, "HH:mm". */
  franjas: { desde: string; hasta: string }[];
  turnos: ReservaAdmin[];
  /** Clases que da ese día: en ese horario no puede atender turnos. */
  clases: {
    id: number;
    servicio: string;
    hora: string;
    horaFin: string;
    ocupados: number;
    cupo: number;
  }[];
  /** Recortados al día: "00:00" y "24:00" si empiezan antes o terminan después. */
  bloqueos: { desde: string; hasta: string; motivo: string | null }[];
  /** Medias horas libres de ese día (desde ahora, si es hoy). */
  libres: number;
  proximoLibre: string | null;
}

export interface AgendaDia {
  fecha: string;
  profesionales: AgendaProfesional[];
}

const MAX_PENDIENTES = 20;
/** Los libres se cuentan de a media hora. */
const BLOQUE_LIBRE_MIN = 30;

@Injectable()
export class DashboardService {
  private readonly tz: string;

  constructor(
    private readonly clases: ClasesService,
    private readonly reservas: ReservasService,
    @InjectDataSource() private readonly ds: DataSource,
    config: ConfigService,
  ) {
    this.tz = config.get<string>('STUDIO_TIMEZONE', DEFAULT_TZ);
  }

  async pilates(): Promise<ResumenPilates> {
    const ahora = new Date();
    const hoy = fechaLocal(ahora, this.tz);
    const lunes = lunesDeSemana(hoy);
    const inicioMes = localToUtc(`${hoy.slice(0, 8)}01`, '00:00', this.tz);

    const [semana, pendientes, alumnos] = await Promise.all([
      this.clases.listarAdmin({ desde: lunes, hasta: sumarDias(lunes, 5) }),
      this.pendientes(ahora, false),
      this.ds.query<{ activos: string; nuevos: string }[]>(
        `SELECT
           COUNT(*) AS activos,
           COUNT(*) FILTER (WHERE primera >= $1) AS nuevos
         FROM (
           SELECT c.id, MIN(r.confirmada_en) AS primera
           FROM clientes c
           JOIN reservas r ON r.cliente_id = c.id
             AND r.confirmada_en IS NOT NULL AND r.clase_id IS NOT NULL
           WHERE c.activo
           GROUP BY c.id
         ) t`,
        [inicioMes],
      ),
    ]);

    const activas = semana.filter((c) => c.estado === EstadoClase.ACTIVA);
    const clasesHoy = activas.filter((c) => c.fecha === hoy);
    const cupoSemana = activas.reduce((n, c) => n + c.cupo, 0);
    const ocupadosSemana = activas.reduce((n, c) => n + c.ocupados, 0);

    return {
      fecha: hoy,
      alumnosHoy: clasesHoy.reduce((n, c) => n + c.ocupados, 0),
      sinConfirmar: pendientes.length,
      alumnosActivos: Number(alumnos[0]?.activos ?? 0),
      alumnosNuevosMes: Number(alumnos[0]?.nuevos ?? 0),
      ocupacionSemanal: cupoSemana
        ? Math.round((ocupadosSemana / cupoSemana) * 100)
        : null,
      clasesHoy,
      pendientes: pendientes.slice(0, MAX_PENDIENTES),
    };
  }

  async turnos(): Promise<ResumenTurnos> {
    const ahora = new Date();
    const hoy = fechaLocal(ahora, this.tz);
    let sabado = sumarDias(lunesDeSemana(hoy), 5);
    if (sabado < hoy) sabado = sumarDias(sabado, 7);
    const [semana, pendientes, agenda] = await Promise.all([
      this.reservas.listarTurnos({ desde: hoy, hasta: sabado }),
      this.pendientes(ahora, true),
      this.agenda(hoy),
    ]);
    const turnosHoy = agenda.profesionales
      .flatMap((p) => p.turnos)
      .sort((a, b) => a.inicio.getTime() - b.inicio.getTime());
    const proximos = agenda.profesionales
      .map((p) => p.proximoLibre)
      .filter((h): h is string => h !== null)
      .sort();

    return {
      fecha: hoy,
      turnosHoy,
      profesionalesHoy: agenda.profesionales.filter((p) => p.turnos.length)
        .length,
      sinConfirmar: pendientes.length,
      turnosSemana: semana.length,
      libresHoy: agenda.profesionales.reduce((n, p) => n + p.libres, 0),
      proximoLibre: proximos[0] ?? null,
      pendientes: pendientes.slice(0, MAX_PENDIENTES),
    };
  }

  /**
   * La agenda de un día por profesional: quienes atienden turnos, con sus
   * horarios, turnos, clases y bloqueos.
   */
  async agenda(fecha: string): Promise<AgendaDia> {
    if (!esFechaValida(fecha)) {
      throw new BadRequestException('fecha no es una fecha válida');
    }
    const m = this.ds.manager;
    const { inicio, fin } = rangoDias(fecha, fecha, this.tz);
    const turnos = await this.reservas.listarTurnos({
      desde: fecha,
      hasta: fecha,
    });
    // Los que hacen algún servicio de turnos, más quien ya tenga uno ese día.
    const profesionales = await m.find(Profesional, {
      where: [
        { activo: true, servicios: { tipo: TipoServicio.TURNO } },
        { id: In(turnos.map((t) => t.profesionalId)) },
      ],
      order: { orden: 'ASC', id: 'ASC' },
    });
    const ids = profesionales.map((p) => p.id);
    if (!ids.length) return { fecha, profesionales: [] };

    const franjas = await m.find(HorarioProfesional, {
      where: { profesionalId: In(ids), diaSemana: diaSemana(fecha) },
      order: { desde: 'ASC' },
    });
    const clases = (
      await this.clases.listarAdmin({ desde: fecha, hasta: fecha })
    ).filter((c) => c.estado === EstadoClase.ACTIVA);
    const bloqueos = await bloqueosDe(m, ids, inicio, fin);
    const ocupados = [
      ...(await turnosVigentes(m, ids, inicio, fin)),
      ...(await clasesActivas(m, ids, inicio, fin)),
      ...bloqueos,
    ];
    const ahora = new Date();

    return {
      fecha,
      profesionales: profesionales.map((p) => {
        const suyas = franjas.filter((f) => f.profesionalId === p.id);
        const libres = horariosLibres({
          franjas: suyas,
          ocupados: ocupados.filter(
            (o) => o.profesionalId === null || o.profesionalId === p.id,
          ),
          duracionMin: BLOQUE_LIBRE_MIN,
          margenMin: 0,
          desde: ahora,
          instante: (h) => localToUtc(fecha, h, this.tz),
        });
        return {
          id: p.id,
          nombre: p.nombre,
          franjas: suyas.map(({ desde, hasta }) => ({ desde, hasta })),
          turnos: turnos.filter((t) => t.profesionalId === p.id),
          clases: clases
            .filter((c) => c.profesional.id === p.id)
            .map((c) => ({
              id: c.id,
              servicio: c.servicio,
              hora: c.hora,
              horaFin: horaLocal(c.fin, this.tz),
              ocupados: c.ocupados,
              cupo: c.cupo,
            })),
          bloqueos: bloqueos
            .filter((b) => b.profesionalId === null || b.profesionalId === p.id)
            .map((b) => ({
              desde:
                b.inicio <= inicio ? '00:00' : horaLocal(b.inicio, this.tz),
              hasta: b.fin >= fin ? '24:00' : horaLocal(b.fin, this.tz),
              motivo: b.motivo,
            })),
          libres: libres.length,
          proximoLibre: libres[0]?.hora ?? null,
        };
      }),
    };
  }

  /** Pendientes vigentes de clases (turno = false) o de turnos. */
  private async pendientes(
    ahora: Date,
    turno: boolean,
  ): Promise<ReservaAdmin[]> {
    const todas = await this.reservas.listar({
      estado: EstadoReserva.PENDIENTE,
    });
    return todas.filter(
      (r) => r.venceEn > ahora && (r.clase.id === null) === turno,
    );
  }
}
