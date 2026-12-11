/**
 * Datos del estudio que se muestran en el sitio.
 *
 * PENDIENTE (docs/ESPECIFICACION.md, "Pendientes"): completar estos datos.
 * Los valores entre corchetes son marcadores del diseño; no son datos reales.
 * Más adelante pueden venir de la pantalla "Configuración" del panel.
 */
export const ESTUDIO = {
  nombre: '[Nombre]',
  /** Título de la landing. */
  titulo: '[Nombre] | Estética & Pilates',
  descripcion:
    '[Descripción del lugar: un espacio de estética y pilates, cómo atienden, el ambiente y qué tratamientos ofrecen.]',
  direccion: '[Dirección]',
  ciudad: '[Ciudad]',
  telefono: '[Teléfono]',
  /** Número en formato internacional sin "+" ni espacios, ej: 5491122334455. */
  whatsapp: '',
  horarioDias: 'Lun a Sáb',
  horario: '[horario]',
  instagram: '',
  facebook: '',
} as const;

export function urlMaps(): string {
  const q = `${ESTUDIO.direccion}, ${ESTUDIO.ciudad}`;
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`;
}

export function urlWhatsapp(texto?: string): string | null {
  if (!ESTUDIO.whatsapp) return null;
  const t = texto ? `?text=${encodeURIComponent(texto)}` : '';
  return `https://wa.me/${ESTUDIO.whatsapp}${t}`;
}
