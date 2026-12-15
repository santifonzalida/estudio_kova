import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { ClaseResumen, ClasesService } from '../clases/clases.service';
import { EstadoClase } from '../clases/entities/clase.entity';
import {
  DEFAULT_TZ,
  fechaLocal,
  localToUtc,
  lunesDeSemana,
  sumarDias,
} from '../common/fecha';
import { EstadoReserva } from '../reservas/entities/reserva.entity';
import { ReservaAdmin, ReservasService } from '../reservas/reservas.service';

export interface Dashboard {
  /** Hoy en el estudio (YYYY-MM-DD). */
  fecha: string;
  /** Lugares ocupados en clases y turnos de hoy (confirmados + pendientes vigentes). */
  reservasHoy: number;
  /** Reservas pendientes vigentes (en toda la agenda). */
  sinConfirmar: number;
  alumnosActivos: number;
  /** Alumnos que confirmaron su primera reserva este mes. */
  alumnosNuevosMes: number;
  /** Lugares ocupados / cupo de las clases de lunes a sábado; null sin clases. */
  ocupacionSemanal: number | null;
  clasesHoy: ClaseResumen[];
  /** Turnos vigentes de hoy. */
  turnosHoy: ReservaAdmin[];
  /** Pendientes vigentes, la clase más próxima primero. */
  pendientes: ReservaAdmin[];
}

const MAX_PENDIENTES = 20;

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

  async resumen(): Promise<Dashboard> {
    const ahora = new Date();
    const hoy = fechaLocal(ahora, this.tz);
    const lunes = lunesDeSemana(hoy);
    const inicioMes = localToUtc(`${hoy.slice(0, 8)}01`, '00:00', this.tz);

    const [semana, turnosHoy, pendientes, alumnos] = await Promise.all([
      this.clases.listarAdmin({ desde: lunes, hasta: sumarDias(lunes, 5) }),
      this.reservas.listarTurnos({ desde: hoy, hasta: hoy }),
      this.reservas.listar({ estado: EstadoReserva.PENDIENTE }),
      this.ds.query<{ activos: string; nuevos: string }[]>(
        `SELECT
           COUNT(*) AS activos,
           COUNT(*) FILTER (WHERE primera >= $1) AS nuevos
         FROM (
           SELECT c.id, MIN(r.confirmada_en) AS primera
           FROM clientes c
           JOIN reservas r ON r.cliente_id = c.id AND r.confirmada_en IS NOT NULL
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
    const vigentes = pendientes.filter((r) => r.venceEn > ahora);

    return {
      fecha: hoy,
      reservasHoy:
        clasesHoy.reduce((n, c) => n + c.ocupados, 0) + turnosHoy.length,
      sinConfirmar: vigentes.length,
      alumnosActivos: Number(alumnos[0]?.activos ?? 0),
      alumnosNuevosMes: Number(alumnos[0]?.nuevos ?? 0),
      ocupacionSemanal: cupoSemana
        ? Math.round((ocupadosSemana / cupoSemana) * 100)
        : null,
      clasesHoy,
      turnosHoy,
      pendientes: vigentes.slice(0, MAX_PENDIENTES),
    };
  }
}
