import { EntityManager, In, LessThanOrEqual, MoreThan } from 'typeorm';
import { Clase, EstadoClase } from '../clases/entities/clase.entity';
import { fechaLocal } from '../common/fecha';
import { generarToken, hashToken } from '../common/token';
import {
  ESTADOS_ACTIVOS,
  EstadoReserva,
  OrigenAccion,
  Reserva,
} from '../reservas/entities/reserva.entity';
import { Inscripcion } from './entities/inscripcion.entity';

/** Clase de una serie en la que un alumno fijo no tuvo lugar. */
export interface ClaseOmitida {
  inscripcionId: string;
  claseId: number;
  inicio: Date;
}

/**
 * Crea las reservas fijas de los alumnos inscriptos en las clases dadas: una
 * reserva confirmada por alumno en cada clase activa y futura de sus series,
 * dentro de la vigencia de su inscripción.
 *
 * Bloquea cada clase como al reservar (decisión 0005): si una clase ya está
 * completa, ese alumno queda afuera de esa fecha y se devuelve en la lista.
 * Si el alumno ya tenía lugar en la clase (por ejemplo, una reserva suelta),
 * no se duplica.
 *
 * Hay que llamarla solo con clases nuevas para el alumno: si faltó a una clase
 * y se canceló su reserva, volver a llamarla se la crearía de nuevo.
 */
export async function generarReservasFijas(
  m: EntityManager,
  claseIds: number[],
  tz: string,
  inscripcionIds?: string[],
): Promise<ClaseOmitida[]> {
  if (!claseIds.length) return [];
  const ahora = new Date();
  const clases = await m.find(Clase, {
    where: {
      id: In(claseIds),
      estado: EstadoClase.ACTIVA,
      inicio: MoreThan(ahora),
    },
    order: { id: 'ASC' },
    lock: { mode: 'pessimistic_write' },
  });
  const serieIds = [
    ...new Set(clases.map((c) => c.serieId).filter((id) => id !== null)),
  ];
  if (!serieIds.length) return [];

  const qb = m
    .createQueryBuilder(Inscripcion, 'i')
    .innerJoinAndSelect('i.series', 's', 's.id IN (:...serieIds)', {
      serieIds,
    })
    .orderBy('i.created_at', 'ASC');
  if (inscripcionIds) {
    if (!inscripcionIds.length) return [];
    qb.where('i.id IN (:...inscripcionIds)', { inscripcionIds });
  }
  const inscripciones = await qb.getMany();
  if (!inscripciones.length) return [];

  // Las pendientes vencidas que el cron todavía no marcó liberan su lugar ya.
  await m.update(
    Reserva,
    {
      claseId: In(clases.map((c) => c.id)),
      estado: EstadoReserva.PENDIENTE,
      venceEn: LessThanOrEqual(ahora),
    },
    { estado: EstadoReserva.VENCIDA },
  );

  const omitidas: ClaseOmitida[] = [];
  const nuevas: Partial<Reserva>[] = [];
  for (const clase of clases) {
    const fecha = fechaLocal(clase.inicio, tz);
    const alumnos = inscripciones.filter(
      (i) =>
        i.series.some((s) => s.id === clase.serieId) &&
        i.desde <= fecha &&
        (i.hasta === null || fecha <= i.hasta),
    );
    if (!alumnos.length) continue;

    const activas = await m.find(Reserva, {
      select: { clienteId: true },
      where: { claseId: clase.id, estado: In(ESTADOS_ACTIVOS) },
    });
    let ocupados = activas.length;
    for (const alumno of alumnos) {
      if (activas.some((r) => r.clienteId === alumno.clienteId)) continue;
      if (ocupados >= clase.cupo) {
        omitidas.push({
          inscripcionId: alumno.id,
          claseId: clase.id,
          inicio: clase.inicio,
        });
        continue;
      }
      ocupados++;
      nuevas.push({
        claseId: clase.id,
        servicioId: clase.servicioId,
        profesionalId: clase.profesionalId,
        clienteId: alumno.clienteId,
        inscripcionId: alumno.id,
        inicio: clase.inicio,
        fin: new Date(clase.inicio.getTime() + clase.duracionMin * 60_000),
        estado: EstadoReserva.CONFIRMADA,
        primeraVez: false,
        // Nadie confirma ni cancela una reserva fija desde un correo.
        tokenConfirmacionHash: hashToken(generarToken()),
        tokenCancelacionHash: hashToken(generarToken()),
        venceEn: clase.inicio,
        confirmadaEn: ahora,
        confirmadaPor: OrigenAccion.ADMIN,
      });
    }
  }
  if (nuevas.length) await m.insert(Reserva, nuevas);
  return omitidas;
}

/** Cancela las reservas fijas futuras de una inscripción que cumplen el filtro. */
export async function cancelarReservasFijas(
  m: EntityManager,
  inscripcionId: string,
  filtro: { serieIds?: number[]; despuesDe?: Date },
): Promise<number> {
  const ahora = new Date();
  const desde =
    filtro.despuesDe && filtro.despuesDe > ahora ? filtro.despuesDe : ahora;
  const qb = m
    .createQueryBuilder(Reserva, 'r')
    .select('r.id', 'id')
    .innerJoin('r.clase', 'c')
    .where('r.inscripcion_id = :inscripcionId', { inscripcionId })
    .andWhere('r.estado IN (:...estados)', { estados: ESTADOS_ACTIVOS })
    .andWhere('r.inicio > :desde', { desde });
  if (filtro.serieIds) {
    if (!filtro.serieIds.length) return 0;
    qb.andWhere('c.serie_id IN (:...serieIds)', { serieIds: filtro.serieIds });
  }
  const ids = (await qb.getRawMany<{ id: string }>()).map((r) => r.id);
  if (!ids.length) return 0;
  await m.update(
    Reserva,
    { id: In(ids) },
    {
      estado: EstadoReserva.CANCELADA,
      canceladaEn: ahora,
      canceladaPor: OrigenAccion.ADMIN,
    },
  );
  return ids.length;
}
