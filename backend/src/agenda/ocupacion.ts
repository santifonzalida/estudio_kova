import { EntityManager, In } from 'typeorm';
import { Clase, EstadoClase } from '../clases/entities/clase.entity';
import { Intervalo } from '../clases/serie.util';
import { Profesional } from '../profesionales/entities/profesional.entity';
import { EstadoReserva, Reserva } from '../reservas/entities/reserva.entity';
import { Bloqueo } from './entities/bloqueo.entity';

export interface Ocupado extends Intervalo {
  /** null = todas (bloqueo del estudio). */
  profesionalId: number | null;
}

/**
 * Bloquea la agenda de esas profesionales hasta el final de la transacción:
 * todo lo que ocupa su tiempo (turnos y clases) se asigna de a uno. Se toman
 * en orden de id para que dos transacciones no se esperen entre sí.
 */
export async function bloquearAgenda(
  m: EntityManager,
  profesionalIds: number[],
): Promise<void> {
  if (!profesionalIds.length) return;
  await m.find(Profesional, {
    select: { id: true },
    where: { id: In(profesionalIds) },
    order: { id: 'ASC' },
    // NO KEY: no frena las reservas de clases, que solo referencian la fila.
    lock: { mode: 'for_no_key_update' },
  });
}

/**
 * Turnos vigentes que tocan [desde, hasta): confirmados, o pendientes que no
 * vencieron. `fin` incluye el margen que se reservó después de cada uno.
 */
export async function turnosVigentes(
  m: EntityManager,
  profesionalIds: number[],
  desde: Date,
  hasta: Date,
): Promise<(Intervalo & { profesionalId: number })[]> {
  if (!profesionalIds.length) return [];
  const turnos = await m
    .createQueryBuilder(Reserva, 'r')
    .where('r.clase_id IS NULL')
    .andWhere('r.profesional_id IN (:...ids)', { ids: profesionalIds })
    .andWhere(
      `r.inicio < :hasta AND r.fin + r.margen_min * interval '1 minute' > :desde`,
      { desde, hasta },
    )
    .andWhere(
      '(r.estado = :confirmada OR (r.estado = :pendiente AND r.vence_en > now()))',
      {
        confirmada: EstadoReserva.CONFIRMADA,
        pendiente: EstadoReserva.PENDIENTE,
      },
    )
    .orderBy('r.inicio', 'ASC')
    .getMany();
  return turnos.map((r) => ({
    profesionalId: r.profesionalId,
    inicio: r.inicio,
    fin: new Date(r.fin.getTime() + r.margenMin * 60_000),
  }));
}

export async function clasesActivas(
  m: EntityManager,
  profesionalIds: number[],
  desde: Date,
  hasta: Date,
): Promise<(Intervalo & { profesionalId: number })[]> {
  if (!profesionalIds.length) return [];
  const clases = await m
    .createQueryBuilder(Clase, 'c')
    .where('c.profesional_id IN (:...ids)', { ids: profesionalIds })
    .andWhere('c.estado = :estado', { estado: EstadoClase.ACTIVA })
    .andWhere(
      `c.inicio < :hasta AND c.inicio + c.duracion_min * interval '1 minute' > :desde`,
      { desde, hasta },
    )
    .getMany();
  return clases.map((c) => ({
    profesionalId: c.profesionalId,
    inicio: c.inicio,
    fin: c.fin,
  }));
}

export async function bloqueosDe(
  m: EntityManager,
  profesionalIds: number[],
  desde: Date,
  hasta: Date,
): Promise<Ocupado[]> {
  if (!profesionalIds.length) return [];
  return m
    .createQueryBuilder(Bloqueo, 'b')
    .where('(b.profesional_id IS NULL OR b.profesional_id IN (:...ids))', {
      ids: profesionalIds,
    })
    .andWhere('b.inicio < :hasta AND b.fin > :desde', { desde, hasta })
    .getMany();
}
