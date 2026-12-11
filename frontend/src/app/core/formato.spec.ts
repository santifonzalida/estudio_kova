import {
  diasHabiles,
  formatoCuando,
  formatoDiaCorto,
  formatoDuracion,
  formatoFechaLarga,
  formatoInstante,
  formatoPrecio,
  formatoSemana,
  haceCuanto,
  hoyEnEstudio,
  iniciales,
  lunesDe,
  nombreCorto,
} from './formato';

describe('formato', () => {
  it('formatoPrecio', () => {
    expect(formatoPrecio(null)).toBeNull();
    expect(formatoPrecio(15000)?.replace(/\s/g, ' ')).toBe('$ 15.000');
  });

  it('formatoDuracion', () => {
    expect(formatoDuracion(50)).toBe('50 min');
    expect(formatoDuracion(60)).toBe('1 h');
    expect(formatoDuracion(75)).toBe('1 h 15 min');
  });

  it('formatoFechaLarga', () => {
    expect(formatoFechaLarga('2026-12-01')).toBe('Martes 1 de diciembre');
  });

  it('formatoDiaCorto', () => {
    expect(formatoDiaCorto('2026-12-02')).toEqual({ dow: 'Mié', num: '2' });
  });

  it('formatoInstante usa la hora del estudio (UTC-3)', () => {
    expect(formatoInstante('2026-12-01T09:00:00Z')).toBe('martes 1/12, 06:00 hs');
  });

  it('hoyEnEstudio usa la zona del estudio', () => {
    // 02:00 UTC del 2/12 todavía es 1/12 en Argentina
    expect(hoyEnEstudio(new Date('2026-12-02T02:00:00Z'))).toBe('2026-12-01');
  });

  it('diasHabiles salta los domingos', () => {
    // 2026-12-05 es sábado
    expect(diasHabiles('2026-12-05', 3)).toEqual(['2026-12-05', '2026-12-07', '2026-12-08']);
  });

  it('iniciales', () => {
    expect(iniciales('Lucía Ferreyra')).toBe('LF');
    expect(iniciales('Ana')).toBe('A');
  });
});

describe('formatos del panel', () => {
  it('lunesDe', () => {
    expect(lunesDe('2026-12-01')).toBe('2026-11-30'); // martes
    expect(lunesDe('2026-11-30')).toBe('2026-11-30'); // lunes
    expect(lunesDe('2026-12-06')).toBe('2026-11-30'); // domingo
  });

  it('formatoSemana', () => {
    expect(formatoSemana('2026-11-30')).toBe('30 nov – 5 dic');
    expect(formatoSemana('2026-12-07')).toBe('7 – 12 dic');
  });

  it('haceCuanto', () => {
    const ahora = new Date('2026-12-01T12:00:00Z');
    expect(haceCuanto('2026-12-01T11:40:00Z', ahora)).toBe('20 min');
    expect(haceCuanto('2026-12-01T09:00:00Z', ahora)).toBe('3 h');
    expect(haceCuanto('2026-11-28T12:00:00Z', ahora)).toBe('3 d');
    expect(haceCuanto('2026-12-01T12:00:00Z', ahora)).toBe('un momento');
  });

  it('formatoCuando', () => {
    expect(formatoCuando('2026-12-01', '11:00', '2026-12-01')).toBe('Hoy 11:00');
    expect(formatoCuando('2026-12-02', '08:00', '2026-12-01')).toBe('Mañana 08:00');
    expect(formatoCuando('2026-12-03', '08:00', '2026-12-01')).toBe('Jue 3/12 08:00');
  });

  it('nombreCorto', () => {
    expect(nombreCorto('Lucía Ferreyra')).toBe('L. Ferreyra');
    expect(nombreCorto('Ana')).toBe('Ana');
  });
});
