/** Evento para "Agregar al calendario" (formato iCalendar, RFC 5545). */
export interface EventoCalendario {
  uid: string;
  titulo: string;
  inicio: string | Date;
  fin: string | Date;
  lugar?: string;
  descripcion?: string;
}

/** 2026-12-01T09:00:00.000Z → 20261201T090000Z */
function fechaIcs(fecha: string | Date): string {
  return new Date(fecha)
    .toISOString()
    .replace(/[-:]/g, '')
    .replace(/\.\d{3}/, '');
}

/** Escapa los caracteres especiales de un texto iCalendar. */
function textoIcs(s: string): string {
  return s
    .replace(/\\/g, '\\\\')
    .replace(/\n/g, '\\n')
    .replace(/([,;])/g, '\\$1');
}

export function generarIcs(e: EventoCalendario, ahora = new Date()): string {
  const lineas = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Estudio Kova//Reservas//ES',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${e.uid}`,
    `DTSTAMP:${fechaIcs(ahora)}`,
    `DTSTART:${fechaIcs(e.inicio)}`,
    `DTEND:${fechaIcs(e.fin)}`,
    `SUMMARY:${textoIcs(e.titulo)}`,
    ...(e.lugar ? [`LOCATION:${textoIcs(e.lugar)}`] : []),
    ...(e.descripcion ? [`DESCRIPTION:${textoIcs(e.descripcion)}`] : []),
    'END:VEVENT',
    'END:VCALENDAR',
  ];
  return lineas.join('\r\n') + '\r\n';
}

/** Descarga el evento como archivo .ics (lo abre la app de calendario). */
export function descargarIcs(e: EventoCalendario, nombreArchivo = 'reserva.ics'): void {
  const blob = new Blob([generarIcs(e)], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = nombreArchivo;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
