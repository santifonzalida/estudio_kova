import { localToUtc } from '../common/fecha';
import { horariosLibres } from './horarios.util';

const DIA = '2026-12-01';
const a = (hora: string) => localToUtc(DIA, hora);
const ocupado = (desde: string, hasta: string) => ({
  inicio: a(desde),
  fin: a(hasta),
});

const horas = (opts: Partial<Parameters<typeof horariosLibres>[0]> = {}) =>
  horariosLibres({
    franjas: [{ desde: '09:00', hasta: '12:00' }],
    ocupados: [],
    duracionMin: 60,
    margenMin: 0,
    desde: a('00:00'),
    instante: a,
    ...opts,
  }).map((h) => h.hora);

describe('horariosLibres', () => {
  it('ofrece cada 30 minutos mientras el turno termine en la franja', () => {
    expect(horas()).toEqual(['09:00', '09:30', '10:00', '10:30', '11:00']);
    expect(horas({ duracionMin: 200 })).toEqual([]);
  });

  it('une varias franjas en orden y no cruza el corte', () => {
    expect(
      horas({
        franjas: [
          { desde: '15:00', hasta: '16:00' },
          { desde: '09:00', hasta: '10:00' },
        ],
      }),
    ).toEqual(['09:00', '15:00']);
  });

  it('salta lo ocupado, y permite empezar justo cuando se libera', () => {
    expect(horas({ ocupados: [ocupado('10:00', '10:30')] })).toEqual([
      '09:00',
      '10:30',
      '11:00',
    ]);
  });

  it('reserva el margen propio antes de lo que sigue, no al cierre', () => {
    expect(
      horas({ margenMin: 15, ocupados: [ocupado('10:00', '10:30')] }),
    ).toEqual(['10:30', '11:00']);
  });

  it('respeta la anticipación mínima', () => {
    expect(horas({ desde: a('10:01') })).toEqual(['10:30', '11:00']);
  });
});
