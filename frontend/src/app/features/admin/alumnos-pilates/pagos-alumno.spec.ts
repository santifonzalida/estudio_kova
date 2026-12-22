import { HttpTestingController } from '@angular/common/http/testing';
import { ComponentFixture } from '@angular/core/testing';
import { hoyEnEstudio } from '../../../core/formato';
import { AlumnoPilates, CuotaAdmin } from '../admin.models';
import { boton, escribir, montar, texto } from '../testing';
import { nombreMes, PagosAlumno } from './pagos-alumno';

const ANA = {
  id: 'i1',
  cliente: { id: 'c1', nombre: 'Ana', apellido: 'Bravo', email: 'a@m.com', telefono: '112233' },
} as AlumnoPilates;

const NOV: CuotaAdmin = {
  id: 'q-nov',
  periodo: '2026-11-01',
  clasesSemanales: 2,
  clasesMes: 9,
  clasesCobradas: 4,
  precioEfectivo: 22222,
  precioTransferencia: 24444,
  vence: '2026-11-18',
  estado: 'PAGADA',
  pago: {
    fecha: '2026-11-18',
    medio: 'TRANSFERENCIA',
    monto: 24000,
    nota: 'Redondeado',
    registradoPor: 'Sofía',
  },
};
const DIC: CuotaAdmin = {
  ...NOV,
  id: 'q-dic',
  periodo: '2026-12-01',
  clasesMes: 9,
  clasesCobradas: 9,
  precioEfectivo: 50000,
  precioTransferencia: 55000,
  vence: '2026-12-10',
  estado: 'VENCIDA',
  pago: null,
};

describe('PagosAlumno', () => {
  let fixture: ComponentFixture<PagosAlumno>;
  let http: HttpTestingController;
  let cambios: number;

  async function setup(cuotas: CuotaAdmin[] = [DIC, NOV]) {
    ({ fixture, http } = montar(PagosAlumno));
    fixture.componentRef.setInput('alumno', ANA);
    cambios = 0;
    fixture.componentInstance.cambio.subscribe(() => cambios++);
    await fixture.whenStable();
    http.expectOne('/api/admin/pilates/alumnos/i1/cuotas').flush(cuotas);
    await fixture.whenStable();
  }

  const el = () => fixture.nativeElement as HTMLElement;
  const t = () => texto(fixture).replace(/\s+/g, ' ');
  const monto = () => el().querySelector<HTMLInputElement>('#p-monto')!;

  it('nombra los meses', () => {
    expect(nombreMes('2026-12-01')).toBe('Diciembre 2026');
    expect(nombreMes('2027-01-01')).toBe('Enero 2027');
  });

  it('muestra cada cuota con su estado, el proporcional y el pago', async () => {
    await setup();
    expect(t()).toContain('Diciembre 2026');
    expect(t()).toContain('Vencida');
    expect(t()).toContain('2 clases por semana · $ 50.000 efectivo · $ 55.000 transferencia');
    expect(t()).toContain('proporcional: 4 de 9 clases');
    expect(t()).toContain('Pagada');
    expect(t()).toContain('Pagó $ 24.000 por transferencia el 18/11 · lo cargó Sofía');
    expect(t()).toContain('Redondeado');
  });

  it('una cuota sin vencer dice cuándo vence', async () => {
    await setup([{ ...DIC, estado: 'PENDIENTE' }]);
    expect(t()).toContain('Vence el 10/12');
  });

  it('registra el pago proponiendo el precio de la forma de pago', async () => {
    await setup();
    el()
      .querySelector<HTMLButtonElement>('[aria-label="Registrar pago de Diciembre 2026"]')!
      .click();
    await fixture.whenStable();
    expect(monto().value).toBe('50000');

    const transferencia = [...el().querySelectorAll('label')]
      .find((l) => l.textContent!.trim() === 'Transferencia')!
      .querySelector('input')!;
    transferencia.click();
    await fixture.whenStable();
    expect(monto().value).toBe('55000');

    // Quien cobra puede cambiar el monto.
    escribir(fixture, '#p-monto', '52000');
    escribir(fixture, '#p-nota', ' Descuento ');
    el().querySelector('form')!.dispatchEvent(new Event('submit'));
    await fixture.whenStable();
    const req = http.expectOne('/api/admin/pilates/cuotas/q-dic/pago');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({
      medio: 'TRANSFERENCIA',
      monto: 52000,
      fecha: hoyEnEstudio(),
      nota: 'Descuento',
    });
    req.flush({});
    await fixture.whenStable();
    http.expectOne('/api/admin/pilates/alumnos/i1/cuotas').flush([NOV]);
    await fixture.whenStable();
    expect(t()).toContain('Pago de Diciembre 2026 registrado.');
    expect(cambios).toBe(1);
    http.verify();
  });

  it('no deja guardar sin monto', async () => {
    await setup();
    boton(fixture, 'Registrar pago').click();
    await fixture.whenStable();
    escribir(fixture, '#p-monto', '');
    el().querySelector('form')!.dispatchEvent(new Event('submit'));
    await fixture.whenStable();
    expect(t()).toContain('Completá el monto');
    http.verify();
  });

  it('deshace un pago después de confirmar', async () => {
    await setup();
    const confirmar = vi.spyOn(window, 'confirm').mockReturnValueOnce(false);
    boton(fixture, 'Deshacer pago').click();
    http.verify();

    confirmar.mockReturnValueOnce(true);
    boton(fixture, 'Deshacer pago').click();
    const req = http.expectOne('/api/admin/pilates/cuotas/q-nov/pago');
    expect(req.request.method).toBe('DELETE');
    req.flush(null);
    await fixture.whenStable();
    http.expectOne('/api/admin/pilates/alumnos/i1/cuotas').flush([DIC]);
    await fixture.whenStable();
    expect(t()).toContain('Se deshizo el pago de Noviembre 2026.');
    expect(cambios).toBe(1);
    confirmar.mockRestore();
  });
});
