import { diaSemana, sumarDias } from '../common/fecha';

/**
 * Fechas locales ("YYYY-MM-DD") en las que cae una serie semanal, dentro de
 * [desde, hasta] y sin pasar de `limite`. Arranca después de `generadaHasta`
 * (lo ya generado) y nunca antes de `minimo` (ej. hoy).
 */
export function fechasDeSerie(opts: {
  diaSemana: number;
  desde: string;
  hasta: string | null;
  generadaHasta: string | null;
  limite: string;
  minimo?: string;
}): string[] {
  let inicio = opts.desde;
  if (opts.generadaHasta && opts.generadaHasta >= inicio) {
    inicio = sumarDias(opts.generadaHasta, 1);
  }
  if (opts.minimo && opts.minimo > inicio) inicio = opts.minimo;

  const fin = opts.hasta && opts.hasta < opts.limite ? opts.hasta : opts.limite;

  // Primer día >= inicio que cae en el día de la semana de la serie.
  let fecha = sumarDias(inicio, (opts.diaSemana - diaSemana(inicio) + 7) % 7);
  const fechas: string[] = [];
  while (fecha <= fin) {
    fechas.push(fecha);
    fecha = sumarDias(fecha, 7);
  }
  return fechas;
}

export interface Intervalo {
  inicio: Date;
  fin: Date;
}

/** Dos intervalos [inicio, fin) se superponen. */
export function seSuperponen(a: Intervalo, b: Intervalo): boolean {
  return a.inicio < b.fin && b.inicio < a.fin;
}
