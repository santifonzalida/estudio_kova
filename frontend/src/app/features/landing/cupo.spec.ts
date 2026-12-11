import { etiquetaCupo } from './cupo';

describe('etiquetaCupo', () => {
  it.each([
    [0, 'Completa', 'completa'],
    [-1, 'Completa', 'completa'],
    [1, 'Último lugar', 'pocos'],
    [2, '2 lugares', 'pocos'],
    [3, '3 lugares', 'libre'],
  ])('%i libres → %s (%s)', (libres, texto, tono) => {
    expect(etiquetaCupo(libres)).toEqual({ texto, tono });
  });
});
