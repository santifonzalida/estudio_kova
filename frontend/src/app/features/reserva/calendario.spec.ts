import { generarIcs } from './calendario';

describe('generarIcs', () => {
  const ics = generarIcs(
    {
      uid: 'reserva-1@estudio',
      titulo: 'Clase de Pilates, con Lucía',
      inicio: '2026-12-01T09:00:00.000Z',
      fin: '2026-12-01T09:50:00.000Z',
      lugar: 'Av. Siempre Viva 123; Springfield',
    },
    new Date('2026-11-30T12:00:00.000Z'),
  );

  it('usa fechas UTC y saltos CRLF', () => {
    expect(ics).toContain('DTSTART:20261201T090000Z\r\n');
    expect(ics).toContain('DTEND:20261201T095000Z\r\n');
    expect(ics).toContain('DTSTAMP:20261130T120000Z\r\n');
  });

  it('escapa comas y punto y coma', () => {
    expect(ics).toContain('SUMMARY:Clase de Pilates\\, con Lucía');
    expect(ics).toContain('LOCATION:Av. Siempre Viva 123\\; Springfield');
  });

  it('omite los campos vacíos', () => {
    expect(ics).not.toContain('DESCRIPTION:');
    expect(ics.startsWith('BEGIN:VCALENDAR')).toBe(true);
    expect(ics.trimEnd().endsWith('END:VCALENDAR')).toBe(true);
  });
});
