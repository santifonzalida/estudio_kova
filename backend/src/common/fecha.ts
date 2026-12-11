/**
 * Utilidades de fecha en la zona horaria del estudio.
 * En la base todo se guarda como timestamptz (UTC). Las fechas "locales" se
 * manejan como strings: fecha "YYYY-MM-DD" y hora "HH:mm".
 */

export const DEFAULT_TZ = 'America/Argentina/Buenos_Aires';

export const FECHA_REGEX = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
export const HORA_REGEX = /^([01]\d|2[0-3]):[0-5]\d$/;

const formatters = new Map<string, Intl.DateTimeFormat>();

function partsFormatter(tz: string): Intl.DateTimeFormat {
  let f = formatters.get(tz);
  if (!f) {
    f = new Intl.DateTimeFormat('en-US', {
      timeZone: tz,
      hourCycle: 'h23',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
    formatters.set(tz, f);
  }
  return f;
}

function localParts(date: Date, tz: string) {
  const parts = Object.fromEntries(
    partsFormatter(tz)
      .formatToParts(date)
      .map((p) => [p.type, p.value]),
  );
  return {
    year: Number(parts.year),
    month: Number(parts.month),
    day: Number(parts.day),
    hour: Number(parts.hour),
    minute: Number(parts.minute),
    second: Number(parts.second),
  };
}

/** Diferencia (ms) entre la hora local en `tz` y UTC en ese instante. */
function offsetMs(date: Date, tz: string): number {
  const p = localParts(date, tz);
  const asUtc = Date.UTC(
    p.year,
    p.month - 1,
    p.day,
    p.hour,
    p.minute,
    p.second,
  );
  return asUtc - Math.floor(date.getTime() / 1000) * 1000;
}

/** Fecha y hora locales del estudio → instante UTC. */
export function localToUtc(fecha: string, hora: string, tz = DEFAULT_TZ): Date {
  const [y, m, d] = fecha.split('-').map(Number);
  const [h, mi] = hora.split(':').map(Number);
  const guess = Date.UTC(y, m - 1, d, h, mi);
  // Dos pasadas para resolver bien los cambios de horario (DST).
  const first = guess - offsetMs(new Date(guess), tz);
  return new Date(guess - offsetMs(new Date(first), tz));
}

/** Instante → fecha local "YYYY-MM-DD". */
export function fechaLocal(date: Date, tz = DEFAULT_TZ): string {
  const p = localParts(date, tz);
  return `${p.year}-${pad(p.month)}-${pad(p.day)}`;
}

/** Instante → hora local "HH:mm". */
export function horaLocal(date: Date, tz = DEFAULT_TZ): string {
  const p = localParts(date, tz);
  return `${pad(p.hour)}:${pad(p.minute)}`;
}

/** Suma días a una fecha "YYYY-MM-DD" (sin zona horaria). */
export function sumarDias(fecha: string, dias: number): string {
  const [y, m, d] = fecha.split('-').map(Number);
  const date = new Date(Date.UTC(y, m - 1, d + dias));
  return date.toISOString().slice(0, 10);
}

/** Día de la semana ISO de una fecha "YYYY-MM-DD": 1 = lunes … 7 = domingo. */
export function diaSemana(fecha: string): number {
  const [y, m, d] = fecha.split('-').map(Number);
  const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return dow === 0 ? 7 : dow;
}

/** Lunes de la semana de una fecha. */
export function lunesDeSemana(fecha: string): string {
  return sumarDias(fecha, 1 - diaSemana(fecha));
}

/** Fecha válida de calendario (descarta 2026-02-30). */
export function esFechaValida(fecha: string): boolean {
  if (!FECHA_REGEX.test(fecha)) return false;
  return sumarDias(fecha, 0) === fecha;
}

/** Rango [inicio, fin) en UTC que cubre los días locales desde..hasta inclusive. */
export function rangoDias(
  desde: string,
  hasta: string,
  tz = DEFAULT_TZ,
): { inicio: Date; fin: Date } {
  return {
    inicio: localToUtc(desde, '00:00', tz),
    fin: localToUtc(sumarDias(hasta, 1), '00:00', tz),
  };
}

function pad(n: number): string {
  return String(n).padStart(2, '0');
}
