/** Reglas de tiempo de las reservas (decisiones de negocio, configurables). */
export interface ReglasReserva {
  /** La reserva pendiente vence esta cantidad de horas antes del inicio. */
  venceHorasAntes: number;
  /** Si se reserva más tarde que eso, plazo para confirmar (minutos). */
  plazoCortoMin: number;
  /** El alumno puede cancelar hasta esta cantidad de horas antes. */
  cancelacionHorasAntes: number;
}

export const REGLAS_DEFAULT: ReglasReserva = {
  venceHorasAntes: 12,
  plazoCortoMin: 60,
  cancelacionHorasAntes: 3,
};

const HORA = 3_600_000;

/**
 * Hasta cuándo puede confirmarse una reserva creada en `ahora`.
 * - Normalmente: `venceHorasAntes` antes del inicio.
 * - Si ya se pasó ese momento (reserva de último momento): un plazo corto,
 *   pero nunca después del inicio de la clase.
 */
export function calcularVencimiento(
  inicio: Date,
  ahora: Date,
  reglas: ReglasReserva = REGLAS_DEFAULT,
): Date {
  const normal = new Date(inicio.getTime() - reglas.venceHorasAntes * HORA);
  if (normal > ahora) return normal;
  const corto = new Date(ahora.getTime() + reglas.plazoCortoMin * 60_000);
  return corto < inicio ? corto : inicio;
}

/** Último momento en que el alumno puede cancelar por su cuenta. */
export function limiteCancelacion(
  inicio: Date,
  reglas: ReglasReserva = REGLAS_DEFAULT,
): Date {
  return new Date(inicio.getTime() - reglas.cancelacionHorasAntes * HORA);
}
