export type TonoCupo = 'completa' | 'pocos' | 'libre';

/**
 * Etiqueta de lugares libres (docs/ESPECIFICACION.md, "Cupo"):
 * completa no se puede elegir; con 1 libre "Último lugar"; con 2 o menos, ámbar.
 */
export function etiquetaCupo(libres: number): { texto: string; tono: TonoCupo } {
  if (libres <= 0) return { texto: 'Completa', tono: 'completa' };
  if (libres === 1) return { texto: 'Último lugar', tono: 'pocos' };
  return { texto: `${libres} lugares`, tono: libres <= 2 ? 'pocos' : 'libre' };
}
