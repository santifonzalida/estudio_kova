/** Zona horaria del estudio: las fechas "YYYY-MM-DD" del backend están en esta zona. */
export const ESTUDIO_TZ = 'America/Argentina/Buenos_Aires';

const precioFmt = new Intl.NumberFormat('es-AR', {
  style: 'currency',
  currency: 'ARS',
  maximumFractionDigits: 0,
});

/** 15000 → "$ 15.000"; null → null (precio sin definir). */
export function formatoPrecio(valor: number | null): string | null {
  return valor === null ? null : precioFmt.format(valor);
}

/** 50 → "50 min"; 60 → "1 h"; 75 → "1 h 15 min". */
export function formatoDuracion(min: number): string {
  const h = Math.floor(min / 60);
  const m = min % 60;
  if (!h) return `${m} min`;
  return m ? `${h} h ${m} min` : `${h} h`;
}

/** Fecha "YYYY-MM-DD" → Date al mediodía UTC (para formatear sin corrimientos). */
function fechaUtc(fecha: string): Date {
  const [y, m, d] = fecha.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d, 12));
}

function capitalizar(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** "2026-12-01" → "Martes 1 de diciembre". */
export function formatoFechaLarga(fecha: string): string {
  const s = new Intl.DateTimeFormat('es-AR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    timeZone: 'UTC',
  }).format(fechaUtc(fecha));
  return capitalizar(s.replace(',', ''));
}

/** "2026-12-01" → { dow: "Mar", num: "1" } para la tira de días. */
export function formatoDiaCorto(fecha: string): { dow: string; num: string } {
  const d = fechaUtc(fecha);
  const dow = new Intl.DateTimeFormat('es-AR', { weekday: 'short', timeZone: 'UTC' })
    .format(d)
    .replace('.', '');
  return { dow: capitalizar(dow), num: String(d.getUTCDate()) };
}

/** Instante → "martes 1/12, 06:00 hs" en la zona del estudio. */
export function formatoInstante(iso: string | Date): string {
  const d = new Date(iso);
  // Se arma a mano: el separador de "1/12" varía según la versión de ICU.
  const p = Object.fromEntries(
    new Intl.DateTimeFormat('es-AR', {
      weekday: 'long',
      day: 'numeric',
      month: 'numeric',
      timeZone: ESTUDIO_TZ,
    })
      .formatToParts(d)
      .map((x) => [x.type, x.value]),
  );
  const dia = `${p['weekday']} ${p['day']}/${p['month']}`;
  const hora = new Intl.DateTimeFormat('es-AR', {
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
    timeZone: ESTUDIO_TZ,
  }).format(d);
  return `${dia}, ${hora} hs`;
}

/** Hoy en la zona del estudio, "YYYY-MM-DD". */
export function hoyEnEstudio(ahora = new Date()): string {
  // en-CA formatea como YYYY-MM-DD
  return new Intl.DateTimeFormat('en-CA', { timeZone: ESTUDIO_TZ }).format(ahora);
}

export function sumarDias(fecha: string, dias: number): string {
  const d = fechaUtc(fecha);
  d.setUTCDate(d.getUTCDate() + dias);
  return d.toISOString().slice(0, 10);
}

/** Próximos `cantidad` días hábiles (lunes a sábado) desde `desde` inclusive. */
export function diasHabiles(desde: string, cantidad: number): string[] {
  const dias: string[] = [];
  let fecha = desde;
  while (dias.length < cantidad) {
    if (fechaUtc(fecha).getUTCDay() !== 0) dias.push(fecha);
    fecha = sumarDias(fecha, 1);
  }
  return dias;
}

/** Iniciales para avatares: "Lucía Ferreyra" → "LF". */
export function iniciales(nombre: string): string {
  return nombre
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join('');
}
