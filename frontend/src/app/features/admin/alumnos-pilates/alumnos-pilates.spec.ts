import { HttpTestingController } from '@angular/common/http/testing';
import { ComponentFixture } from '@angular/core/testing';
import { hoyEnEstudio } from '../../../core/formato';
import { AlumnoPilates, HorarioPilates, PlanPilates } from '../admin.models';
import { boton, escribir, montar, texto } from '../testing';
import { AlumnosPilates } from './alumnos-pilates';

const PLANES: PlanPilates[] = [
  { id: 1, clasesSemanales: 1, precioEfectivo: 30000, precioTransferencia: 33000 },
  { id: 2, clasesSemanales: 2, precioEfectivo: 50000, precioTransferencia: null },
  { id: 3, clasesSemanales: 3, precioEfectivo: null, precioTransferencia: null },
];
const lucia = { id: 5, nombre: 'Lucía Ferreyra' };
const HORARIOS: HorarioPilates[] = [
  {
    serieId: 1,
    diaSemana: 1,
    hora: '18:00',
    duracionMin: 50,
    cupo: 6,
    inscriptos: 1,
    profesional: lucia,
  },
  {
    serieId: 2,
    diaSemana: 4,
    hora: '18:00',
    duracionMin: 50,
    cupo: 6,
    inscriptos: 0,
    profesional: lucia,
  },
  {
    serieId: 3,
    diaSemana: 5,
    hora: '09:00',
    duracionMin: 50,
    cupo: 2,
    inscriptos: 2,
    profesional: lucia,
  },
];
const ANA: AlumnoPilates = {
  id: 'i1',
  cliente: {
    id: 'c1',
    nombre: 'Ana',
    apellido: 'Bravo',
    email: 'ana@mail.com',
    telefono: '1122334455',
  },
  plan: { clasesSemanales: 1, precioEfectivo: 30000, precioTransferencia: 33000 },
  desde: '2026-12-01',
  hasta: null,
  horarios: [{ serieId: 1, diaSemana: 1, hora: '18:00', duracionMin: 50, profesional: lucia }],
  cuotas: {
    delMes: {
      id: 'q1',
      periodo: '2026-12-01',
      estado: 'PAGADA',
      vence: '2026-12-10',
      precioEfectivo: 30000,
      precioTransferencia: 33000,
    },
    vencidas: 0,
  },
};
const conCuota = (
  id: string,
  nombre: string,
  estado: 'PENDIENTE' | 'VENCIDA',
  vencidas: number,
): AlumnoPilates => ({
  ...ANA,
  id,
  cliente: { ...ANA.cliente, id: `c-${id}`, nombre },
  cuotas: { delMes: { ...ANA.cuotas.delMes!, estado, vence: '2026-12-20' }, vencidas },
});

describe('AlumnosPilates', () => {
  let fixture: ComponentFixture<AlumnosPilates>;
  let http: HttpTestingController;

  async function setup(alumnos: AlumnoPilates[] = [ANA]) {
    ({ fixture, http } = montar(AlumnosPilates));
    await fixture.whenStable();
    cargar(alumnos);
    await fixture.whenStable();
  }

  function cargar(alumnos: AlumnoPilates[] = [ANA]) {
    http.expectOne('/api/admin/pilates/alumnos').flush(alumnos);
    http.expectOne('/api/admin/pilates/planes').flush(PLANES);
    http.expectOne('/api/admin/pilates/horarios').flush(HORARIOS);
  }

  const el = () => fixture.nativeElement as HTMLElement;
  const horario = (inicio: string) =>
    [...el().querySelectorAll<HTMLLabelElement>('fieldset label')]
      .find((l) => l.textContent!.trim().startsWith(inicio))!
      .querySelector('input') as HTMLInputElement;
  const plan = (n: number) => horario(n === 1 ? '1 clase por semana' : `${n} clases por semana`);
  const enviar = async () => {
    el().querySelector('form')!.dispatchEvent(new Event('submit'));
    await fixture.whenStable();
  };

  it('lista los alumnos con su plan y sus horarios', async () => {
    await setup();
    // Los precios llevan espacio duro entre "$" y el número.
    const t = texto(fixture).replace(/\s+/g, ' ');
    expect(t).toContain('Ana Bravo');
    expect(t).toContain('1 clase por semana');
    expect(t).toContain('Lun 18:00 (L. Ferreyra)');
    // Los planes con su cuota y los horarios con sus lugares fijos.
    expect(t).toContain('$ 30.000 efectivo · $ 33.000 transferencia por mes');
    expect(t).toContain('Sin precio cargado');
    expect(t).toContain('1 de 6 lugares fijos ocupados');
    expect(t).toContain('Completo (2 alumnos fijos)');
    expect(horario('Viernes 09:00').disabled).toBe(true);
    http.verify();
  });

  it('marca cómo está cada alumno con las cuotas y filtra por eso', async () => {
    await setup([
      ANA,
      conCuota('i2', 'Bea', 'PENDIENTE', 0),
      conCuota('i3', 'Caro', 'VENCIDA', 1),
      conCuota('i4', 'Dani', 'PENDIENTE', 2),
    ]);
    const t = texto(fixture).replace(/\s+/g, ' ');
    expect(t).toContain('Al día');
    expect(t).toContain('Pendiente · vence el 20/12');
    expect(t).toContain('Cuota vencida');
    expect(t).toContain('2 cuotas vencidas');

    const pestania = (inicio: string) =>
      [...el().querySelectorAll<HTMLButtonElement>('[role=tab]')].find((b) =>
        b.textContent!.trim().startsWith(inicio),
      )!;
    expect(pestania('Todos').textContent).toContain('4');
    expect(pestania('Al día').textContent).toContain('1');
    expect(pestania('Pendientes').textContent).toContain('1');
    expect(pestania('Vencidas').textContent).toContain('2');

    pestania('Vencidas').click();
    await fixture.whenStable();
    const nombres = [...el().querySelectorAll('li .font-semibold')].map((x) =>
      x.textContent!.trim(),
    );
    expect(nombres).toEqual(['Caro Bravo', 'Dani Bravo']);
    expect(pestania('Vencidas').getAttribute('aria-selected')).toBe('true');
  });

  it('abre los pagos del alumno y recarga la lista al registrar uno', async () => {
    await setup();
    el().querySelector<HTMLButtonElement>('[aria-label="Pagos de Ana Bravo"]')!.click();
    await fixture.whenStable();
    http.expectOne('/api/admin/pilates/alumnos/i1/cuotas').flush([
      {
        id: 'q1',
        periodo: '2026-12-01',
        clasesSemanales: 1,
        clasesMes: 5,
        clasesCobradas: 5,
        precioEfectivo: 30000,
        precioTransferencia: 33000,
        vence: '2026-12-10',
        estado: 'PENDIENTE',
        pago: null,
      },
    ]);
    await fixture.whenStable();
    expect(texto(fixture)).toContain('Diciembre 2026');
    expect(el().querySelector('#a-nombre')).toBeNull();

    boton(fixture, 'Registrar pago').click();
    await fixture.whenStable();
    el().querySelector('form')!.dispatchEvent(new Event('submit'));
    await fixture.whenStable();
    http.expectOne('/api/admin/pilates/cuotas/q1/pago').flush({});
    await fixture.whenStable();
    http.expectOne('/api/admin/pilates/alumnos/i1/cuotas').flush([]);
    cargar();
    await fixture.whenStable();

    boton(fixture, 'Cerrar').click();
    await fixture.whenStable();
    expect(el().querySelector('#a-nombre')).not.toBeNull();
    http.verify();
  });

  it('sin alumnos muestra cómo empezar', async () => {
    await setup([]);
    expect(texto(fixture)).toContain('Todavía no hay alumnos');
  });

  it('inscribe con tantos horarios como clases tiene el plan', async () => {
    await setup();
    escribir(fixture, '#a-nombre', ' Sofía ');
    escribir(fixture, '#a-apellido', 'Paz');
    escribir(fixture, '#a-email', 'sofia@mail.com');
    escribir(fixture, '#a-telefono', '1199887766');
    plan(2).click();
    horario('Lunes 18:00').click();
    await enviar();
    http.expectNone('/api/admin/pilates/alumnos');
    expect(texto(fixture)).toContain(
      'Elegí 2 horarios, uno por clase semanal del plan (1 elegido)',
    );

    horario('Jueves 18:00').click();
    await enviar();
    const req = http.expectOne({ method: 'POST', url: '/api/admin/pilates/alumnos' });
    expect(req.request.body).toEqual({
      nombre: 'Sofía',
      apellido: 'Paz',
      email: 'sofia@mail.com',
      telefono: '1199887766',
      clasesSemanales: 2,
      serieIds: [1, 2],
      desde: hoyEnEstudio(),
    });
    req.flush({
      alumno: { ...ANA, cliente: { ...ANA.cliente, nombre: 'Sofía', apellido: 'Paz' } },
      sinLugar: [{ fecha: '2026-12-24', hora: '18:00' }],
    });
    await fixture.whenStable();
    cargar();
    await fixture.whenStable();
    const t = texto(fixture);
    expect(t).toContain('Inscribimos a Sofía Paz.');
    expect(t).toContain('No había lugar en 24/12 18:00');
    // El formulario vuelve a quedar vacío.
    expect((el().querySelector('#a-nombre') as HTMLInputElement).value).toBe('');
  });

  it('edita el plan y los horarios, y da de baja', async () => {
    await setup();
    boton(fixture, 'Editar').click();
    await fixture.whenStable();
    expect((el().querySelector('#a-nombre') as HTMLInputElement).value).toBe('Ana');
    expect(horario('Lunes 18:00').checked).toBe(true);
    // Su propio lugar no cuenta como ocupado.
    expect(texto(fixture)).toContain('0 de 6 lugares fijos ocupados');
    expect(el().querySelector('#a-desde')).toBeNull();

    plan(2).click();
    horario('Jueves 18:00').click();
    await enviar();
    const req = http.expectOne({ method: 'PATCH', url: '/api/admin/pilates/alumnos/i1' });
    expect(req.request.body).toMatchObject({ clasesSemanales: 2, serieIds: [1, 2] });
    req.flush({ alumno: ANA, sinLugar: [] });
    await fixture.whenStable();
    cargar();
    await fixture.whenStable();
    expect(texto(fixture)).toContain('Guardamos los cambios de Ana Bravo.');

    boton(fixture, 'Editar').click();
    await fixture.whenStable();
    const confirmar = vi.spyOn(window, 'confirm').mockReturnValue(false);
    boton(fixture, 'Dar de baja').click();
    expect(confirmar).toHaveBeenCalledWith(expect.stringContaining('¿Dar de baja a Ana Bravo'));
    http.expectNone('/api/admin/pilates/alumnos/i1/baja');

    confirmar.mockReturnValue(true);
    boton(fixture, 'Dar de baja').click();
    http
      .expectOne({ method: 'POST', url: '/api/admin/pilates/alumnos/i1/baja' })
      .flush({ ...ANA, hasta: hoyEnEstudio() });
    await fixture.whenStable();
    cargar([{ ...ANA, hasta: '2026-12-31' }]);
    await fixture.whenStable();
    expect(texto(fixture)).toContain('Ana Bravo quedó dado de baja.');
    expect(texto(fixture)).toContain('Hasta el 31/12');
    confirmar.mockRestore();
  });
});
