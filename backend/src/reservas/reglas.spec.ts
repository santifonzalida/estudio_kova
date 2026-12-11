import { calcularVencimiento, limiteCancelacion } from './reglas';

describe('reglas de reserva', () => {
  const inicio = new Date('2026-12-15T21:00:00Z'); // 18:00 en Argentina
  const h = (horas: number) => new Date(inicio.getTime() - horas * 3_600_000);

  describe('calcularVencimiento', () => {
    it('con anticipación, vence 12 h antes del inicio', () => {
      const ahora = h(48);
      expect(calcularVencimiento(inicio, ahora)).toEqual(h(12));
    });

    it('reservando justo 12 h antes, da el plazo corto de 1 h', () => {
      const ahora = h(12);
      expect(calcularVencimiento(inicio, ahora)).toEqual(h(11));
    });

    it('reserva de último momento: 1 h para confirmar', () => {
      const ahora = h(5);
      expect(calcularVencimiento(inicio, ahora)).toEqual(h(4));
    });

    it('nunca vence después del inicio de la clase', () => {
      const ahora = h(0.5);
      expect(calcularVencimiento(inicio, ahora)).toEqual(inicio);
    });

    it('respeta reglas configuradas', () => {
      const reglas = {
        venceHorasAntes: 24,
        plazoCortoMin: 30,
        cancelacionHorasAntes: 3,
      };
      expect(calcularVencimiento(inicio, h(48), reglas)).toEqual(h(24));
      expect(calcularVencimiento(inicio, h(10), reglas)).toEqual(h(9.5));
    });
  });

  it('limiteCancelacion: 3 h antes del inicio', () => {
    expect(limiteCancelacion(inicio)).toEqual(h(3));
  });
});
