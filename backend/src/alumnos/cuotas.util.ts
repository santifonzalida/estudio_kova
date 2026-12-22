import { diaSemana, sumarDias } from '../common/fecha';

/** Día del mes hasta el que se paga la cuota. */
export const DIA_VENCIMIENTO = 10;

/** "2026-12-22" → "2026-12-01". */
export function periodoDe(fecha: string): string {
  return `${fecha.slice(0, 7)}-01`;
}

/** Último día del mes de un período ("2026-02-01" → "2026-02-28"). */
export function finDePeriodo(periodo: string): string {
  return sumarDias(periodoSiguiente(periodo), -1);
}

export function periodoSiguiente(periodo: string): string {
  const [y, m] = periodo.split('-').map(Number);
  return m === 12
    ? `${y + 1}-01-01`
    : `${y}-${String(m + 1).padStart(2, '0')}-01`;
}

/**
 * Clases que caen en el mes según los días de la semana de sus horarios, a
 * partir de `desde` (inclusive). Cuenta el calendario: los feriados y las
 * clases que cancela el estudio no cambian la cuota.
 */
export function clasesEnMes(
  diasSemana: number[],
  periodo: string,
  desde?: string,
): number {
  const fin = finDePeriodo(periodo);
  let total = 0;
  for (let f = periodo; f <= fin; f = sumarDias(f, 1)) {
    if (desde && f < desde) continue;
    const dia = diaSemana(f);
    total += diasSemana.filter((d) => d === dia).length;
  }
  return total;
}

export interface CalculoCuota {
  /** Clases del mes completo y las que se cobran (iguales si no es proporcional). */
  clasesMes: number;
  clasesCobradas: number;
  precioEfectivo: number | null;
  precioTransferencia: number | null;
  vence: string;
}

/**
 * La cuota de un mes. El primer mes se cobra en proporción a las clases que le
 * quedan desde que empieza, y vence el día 10 o, si empieza después, el día
 * que empieza. null si ese mes no le queda ninguna clase.
 */
export function calcularCuota(opts: {
  periodo: string;
  /** Primer día del alumno. */
  desde: string;
  diasSemana: number[];
  precioEfectivo: number | null;
  precioTransferencia: number | null;
}): CalculoCuota | null {
  const clasesMes = clasesEnMes(opts.diasSemana, opts.periodo);
  const empiezaEsteMes = periodoDe(opts.desde) === opts.periodo;
  const clasesCobradas = empiezaEsteMes
    ? clasesEnMes(opts.diasSemana, opts.periodo, opts.desde)
    : clasesMes;
  if (!clasesCobradas) return null;

  const proporcion = (precio: number | null) =>
    precio === null ? null : Math.round((precio * clasesCobradas) / clasesMes);
  const diaDiez = sumarDias(opts.periodo, DIA_VENCIMIENTO - 1);
  return {
    clasesMes,
    clasesCobradas,
    precioEfectivo: proporcion(opts.precioEfectivo),
    precioTransferencia: proporcion(opts.precioTransferencia),
    vence: empiezaEsteMes && opts.desde > diaDiez ? opts.desde : diaDiez,
  };
}
