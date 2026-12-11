import {
  diaSemana,
  esFechaValida,
  fechaLocal,
  horaLocal,
  localToUtc,
  lunesDeSemana,
  rangoDias,
  sumarDias,
} from './fecha';

describe('fecha', () => {
  const AR = 'America/Argentina/Buenos_Aires';

  it('convierte hora local de Argentina (UTC-3) a UTC', () => {
    expect(localToUtc('2026-12-01', '11:00', AR).toISOString()).toBe(
      '2026-12-01T14:00:00.000Z',
    );
  });

  it('cruza de día al convertir', () => {
    expect(localToUtc('2026-12-01', '22:30', AR).toISOString()).toBe(
      '2026-12-02T01:30:00.000Z',
    );
  });

  it('respeta el horario de verano en zonas con DST', () => {
    const tz = 'Europe/Madrid';
    expect(localToUtc('2026-01-15', '10:00', tz).toISOString()).toBe(
      '2026-01-15T09:00:00.000Z',
    );
    expect(localToUtc('2026-07-15', '10:00', tz).toISOString()).toBe(
      '2026-07-15T08:00:00.000Z',
    );
  });

  it('ida y vuelta: fechaLocal y horaLocal', () => {
    const d = localToUtc('2026-12-05', '08:15', AR);
    expect(fechaLocal(d, AR)).toBe('2026-12-05');
    expect(horaLocal(d, AR)).toBe('08:15');
  });

  it('sumarDias cruza meses y años', () => {
    expect(sumarDias('2026-12-30', 3)).toBe('2027-01-02');
    expect(sumarDias('2026-03-01', -1)).toBe('2026-02-28');
  });

  it('diaSemana ISO y lunes de la semana', () => {
    expect(diaSemana('2026-11-30')).toBe(1); // lunes
    expect(diaSemana('2026-12-06')).toBe(7); // domingo
    expect(lunesDeSemana('2026-12-03')).toBe('2026-11-30');
    expect(lunesDeSemana('2026-12-06')).toBe('2026-11-30');
  });

  it('esFechaValida descarta fechas imposibles', () => {
    expect(esFechaValida('2026-02-28')).toBe(true);
    expect(esFechaValida('2026-02-30')).toBe(false);
    expect(esFechaValida('2026-13-01')).toBe(false);
    expect(esFechaValida('1/12/2026')).toBe(false);
  });

  it('rangoDias cubre días locales completos', () => {
    const { inicio, fin } = rangoDias('2026-12-01', '2026-12-02', AR);
    expect(inicio.toISOString()).toBe('2026-12-01T03:00:00.000Z');
    expect(fin.toISOString()).toBe('2026-12-03T03:00:00.000Z');
  });
});
