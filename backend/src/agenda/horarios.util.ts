import { Intervalo, seSuperponen } from '../clases/serie.util';

/** Cada cuánto se ofrece un horario dentro de una franja. */
export const PASO_MIN = 30;

export interface Franja {
  desde: string;
  hasta: string;
}

const MIN = 60_000;

export function aMinutos(hora: string): number {
  const [h, m] = hora.split(':').map(Number);
  return h * 60 + m;
}

function aHora(minutos: number): string {
  const dos = (n: number) => String(n).padStart(2, '0');
  return `${dos(Math.floor(minutos / 60))}:${dos(minutos % 60)}`;
}

/**
 * Horarios de un día en los que entra un turno. El turno tiene que terminar
 * dentro de la franja; el margen posterior puede pasarse de ella, porque nadie
 * más se atiende después.
 */
export function horariosLibres(opts: {
  franjas: Franja[];
  /** Clases, bloqueos y turnos (estos, con su margen incluido en `fin`). */
  ocupados: Intervalo[];
  duracionMin: number;
  margenMin: number;
  /** Primer instante en que se puede empezar (anticipación mínima). */
  desde: Date;
  /** Hora local de ese día → instante. */
  instante: (hora: string) => Date;
}): { hora: string; inicio: Date }[] {
  const libres: { hora: string; inicio: Date }[] = [];
  for (const f of opts.franjas) {
    const base = aMinutos(f.desde);
    const inicioFranja = opts.instante(f.desde).getTime();
    const ultimo = aMinutos(f.hasta) - opts.duracionMin;
    for (let min = base; min <= ultimo; min += PASO_MIN) {
      const inicio = new Date(inicioFranja + (min - base) * MIN);
      if (inicio < opts.desde) continue;
      const fin = new Date(
        inicio.getTime() + (opts.duracionMin + opts.margenMin) * MIN,
      );
      if (!opts.ocupados.some((o) => seSuperponen(o, { inicio, fin }))) {
        libres.push({ hora: aHora(min), inicio });
      }
    }
  }
  return libres.sort((a, b) => a.inicio.getTime() - b.inicio.getTime());
}
