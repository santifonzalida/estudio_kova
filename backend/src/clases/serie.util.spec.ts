import { fechasDeSerie, seSuperponen } from './serie.util';

describe('fechasDeSerie', () => {
  // 2026-12-01 es martes (2)
  const base = {
    diaSemana: 2,
    desde: '2026-12-01',
    hasta: null,
    generadaHasta: null,
  };

  it('genera una fecha por semana hasta el límite', () => {
    expect(fechasDeSerie({ ...base, limite: '2026-12-22' })).toEqual([
      '2026-12-01',
      '2026-12-08',
      '2026-12-15',
      '2026-12-22',
    ]);
  });

  it('respeta la fecha "hasta" de la serie', () => {
    expect(
      fechasDeSerie({ ...base, hasta: '2026-12-10', limite: '2027-01-31' }),
    ).toEqual(['2026-12-01', '2026-12-08']);
  });

  it('continúa después de lo ya generado', () => {
    expect(
      fechasDeSerie({
        ...base,
        generadaHasta: '2026-12-08',
        limite: '2026-12-22',
      }),
    ).toEqual(['2026-12-15', '2026-12-22']);
  });

  it('si generadaHasta cae a mitad de semana, sigue en el día correcto', () => {
    expect(
      fechasDeSerie({
        ...base,
        generadaHasta: '2026-12-10',
        limite: '2026-12-22',
      }),
    ).toEqual(['2026-12-15', '2026-12-22']);
  });

  it('no genera fechas antes del mínimo (hoy)', () => {
    expect(
      fechasDeSerie({ ...base, minimo: '2026-12-09', limite: '2026-12-22' }),
    ).toEqual(['2026-12-15', '2026-12-22']);
  });

  it('devuelve vacío si ya se generó todo', () => {
    expect(
      fechasDeSerie({
        ...base,
        generadaHasta: '2026-12-22',
        limite: '2026-12-22',
      }),
    ).toEqual([]);
  });
});

describe('seSuperponen', () => {
  const d = (h: number, m = 0) => new Date(Date.UTC(2026, 11, 1, h, m));

  it('detecta superposición parcial', () => {
    expect(
      seSuperponen(
        { inicio: d(10), fin: d(11) },
        { inicio: d(10, 30), fin: d(11, 30) },
      ),
    ).toBe(true);
  });

  it('clases consecutivas no se superponen', () => {
    expect(
      seSuperponen(
        { inicio: d(10), fin: d(10, 50) },
        { inicio: d(10, 50), fin: d(11, 40) },
      ),
    ).toBe(false);
  });
});
