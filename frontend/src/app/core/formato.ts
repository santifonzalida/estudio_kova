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

/** Texto sin mayúsculas ni tildes, para buscar "depilacion" y encontrar "Depilación". */
export function normalizar(s: string): string {
  return s
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .trim();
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

/** Lunes de la semana de `fecha` ("YYYY-MM-DD"). */
export function lunesDe(fecha: string): string {
  const dow = fechaUtc(fecha).getUTCDay(); // 0 = domingo
  return sumarDias(fecha, dow === 0 ? -6 : 1 - dow);
}

const mesCorto = (fecha: string) =>
  new Intl.DateTimeFormat('es-AR', { month: 'short', timeZone: 'UTC' })
    .format(fechaUtc(fecha))
    .replace('.', '');

/** Semana de lunes a sábado: "30 nov – 5 dic". */
export function formatoSemana(lunes: string): string {
  const sabado = sumarDias(lunes, 5);
  const d = (f: string) => fechaUtc(f).getUTCDate();
  return mesCorto(lunes) === mesCorto(sabado)
    ? `${d(lunes)} – ${d(sabado)} ${mesCorto(sabado)}`
    : `${d(lunes)} ${mesCorto(lunes)} – ${d(sabado)} ${mesCorto(sabado)}`;
}

/** Tiempo transcurrido para "Invitado · hace X": "5 min", "2 h", "3 d". */
export function haceCuanto(iso: string | Date, ahora = new Date()): string {
  const min = Math.max(0, Math.floor((ahora.getTime() - new Date(iso).getTime()) / 60_000));
  if (min < 1) return 'un momento';
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  if (h < 24) return `${h} h`;
  return `${Math.floor(h / 24)} d`;
}

/** "Hoy 11:00", "Mañana 08:00" o "Mié 3/12 08:00" (fecha y hora del estudio). */
export function formatoCuando(fecha: string, hora: string, hoy = hoyEnEstudio()): string {
  if (fecha === hoy) return `Hoy ${hora}`;
  if (fecha === sumarDias(hoy, 1)) return `Mañana ${hora}`;
  const { dow, num } = formatoDiaCorto(fecha);
  return `${dow} ${num}/${Number(fecha.slice(5, 7))} ${hora}`;
}

/** "Lucía Ferreyra" → "L. Ferreyra". */
export function nombreCorto(nombre: string): string {
  const partes = nombre.trim().split(/\s+/);
  if (partes.length < 2) return nombre;
  return `${partes[0]![0]}. ${partes.slice(1).join(' ')}`;
}
