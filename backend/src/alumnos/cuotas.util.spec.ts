import {
  calcularCuota,
  clasesEnMes,
  finDePeriodo,
  periodoDe,
  periodoSiguiente,
} from './cuotas.util';

describe('cuotas', () => {
  it('períodos', () => {
    expect(periodoDe('2026-12-22')).toBe('2026-12-01');
    expect(periodoSiguiente('2026-12-01')).toBe('2027-01-01');
    expect(finDePeriodo('2027-02-01')).toBe('2027-02-28');
    expect(finDePeriodo('2028-02-01')).toBe('2028-02-29');
  });

  it('cuenta las clases del mes por día de la semana', () => {
    // Enero 2027 empieza viernes: 4 lunes (4, 11, 18, 25) y 5 viernes.
    expect(clasesEnMes([1], '2027-01-01')).toBe(4);
    expect(clasesEnMes([5], '2027-01-01')).toBe(5);
    expect(clasesEnMes([1, 5], '2027-01-01')).toBe(9);
    // Dos horarios el mismo día cuentan dos clases.
    expect(clasesEnMes([1, 1], '2027-01-01')).toBe(8);
    expect(clasesEnMes([1, 5], '2027-01-01', '2027-01-18')).toBe(4);
  });

  it('mes completo: el precio del plan, vence el 10', () => {
    expect(
      calcularCuota({
        periodo: '2027-01-01',
        desde: '2026-11-03',
        diasSemana: [1, 4],
        precioEfectivo: 50000,
        precioTransferencia: null,
      }),
    ).toEqual({
      clasesMes: 8,
      clasesCobradas: 8,
      precioEfectivo: 50000,
      precioTransferencia: null,
      vence: '2027-01-10',
    });
  });

  it('primer mes: proporcional a las clases que le quedan', () => {
    // Lunes y jueves de enero 2027: 8 clases; desde el 18 le quedan 4.
    const c = calcularCuota({
      periodo: '2027-01-01',
      desde: '2027-01-18',
      diasSemana: [1, 4],
      precioEfectivo: 50000,
      precioTransferencia: 55555,
    });
    expect(c).toEqual({
      clasesMes: 8,
      clasesCobradas: 4,
      precioEfectivo: 25000,
      precioTransferencia: 27778,
      // Empieza después del 10: vence el día que empieza.
      vence: '2027-01-18',
    });
  });

  it('si empieza antes del 10 vence el 10', () => {
    const c = calcularCuota({
      periodo: '2027-01-01',
      desde: '2027-01-05',
      diasSemana: [1],
      precioEfectivo: 30000,
      precioTransferencia: 30000,
    });
    expect(c).toMatchObject({ clasesCobradas: 3, vence: '2027-01-10' });
  });

  it('sin clases que le queden ese mes, no hay cuota', () => {
    expect(
      calcularCuota({
        periodo: '2027-01-01',
        desde: '2027-01-26',
        diasSemana: [1],
        precioEfectivo: 30000,
        precioTransferencia: null,
      }),
    ).toBeNull();
  });
});
