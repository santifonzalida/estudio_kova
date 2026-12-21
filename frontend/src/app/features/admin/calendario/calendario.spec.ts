import { HttpTestingController } from '@angular/common/http/testing';
import { ComponentFixture } from '@angular/core/testing';
import { hoyEnEstudio } from '../../../core/formato';
import { boton, clase, detalle, escribir, montar, PROFESIONAL, SERVICIOS, texto } from '../testing';
import { PlanPilates } from '../admin.models';
import { Calendario } from './calendario';

const PLANES: PlanPilates[] = [
  { id: 1, clasesSemanales: 1, precioEfectivo: 30000, precioTransferencia: 33000 },
  { id: 2, clasesSemanales: 2, precioEfectivo: 50000, precioTransferencia: 55000 },
  { id: 3, clasesSemanales: 3, precioEfectivo: null, precioTransferencia: null },
];

describe('Calendario', () => {
  // Un miércoles: los domingos no se muestran, y lo de "hoy" no aparecería.
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-02T12:00:00Z') });
  });
  afterEach(() => vi.useRealTimers());

  let fixture: ComponentFixture<Calendario>;
  let http: HttpTestingController;

  /** La semana se pide siempre completa. Los turnos no: están en la Agenda. */
  function semana(clases: unknown[]) {
    const req = http.expectOne((r) => r.url === '/api/admin/clases');
    req.flush(clases);
    http.expectNone((r) => r.url === '/api/admin/turnos');
    return req;
  }

  async function setup(servicios = SERVICIOS, profesionales = [PROFESIONAL]) {
    ({ fixture, http } = montar(Calendario));
    http.expectOne('/api/admin/profesionales').flush(profesionales);
    http.expectOne('/api/admin/servicios').flush(servicios);
    semana([clase()]);
    await fixture.whenStable();
  }

  afterEach(() => http.verify());

  it('muestra la semana y abre el detalle de una clase', async () => {
    await setup();
    expect(texto(fixture)).toContain('L. Ferreyra');
    expect(texto(fixture)).toContain('2/6');

    boton(fixture, '11:00').click();
    http.expectOne('/api/admin/clases/100').flush(detalle());
    await fixture.whenStable();
    const t = texto(fixture);
    expect(t).toContain('1 confirmados');
    expect(t).toContain('1 invitados');
    expect(t).toContain('Ana Bravo');
    expect(t).toContain('Primera clase');
  });

  it('una clase suelta no ofrece editar todas las semanas', async () => {
    await setup();
    boton(fixture, '11:00').click();
    http.expectOne('/api/admin/clases/100').flush(detalle());
    await fixture.whenStable();
    expect(texto(fixture)).toContain('Editar clase');
    expect(texto(fixture)).not.toContain('Editar todas las semanas');
  });

  it('edita todas las semanas: avisa antes de mover el horario', async () => {
    await setup();
    boton(fixture, '11:00').click();
    http.expectOne('/api/admin/clases/100').flush(detalle({ serieId: 7 }));
    await fixture.whenStable();
    expect(detalle().reservas[0].fija).toBe(true);
    expect(texto(fixture)).toContain('Alumno fijo');

    boton(fixture, 'Editar todas las semanas').click();
    await fixture.whenStable();
    http.expectOne('/api/admin/pilates/series/7').flush({
      serieId: 7,
      diaSemana: 4,
      hora: '11:00',
      duracionMin: 50,
      cupo: 6,
      inscriptos: 2,
      profesional: { id: 5, nombre: 'Lucía Ferreyra' },
      sala: null,
    });
    await fixture.whenStable();
    expect(texto(fixture)).toContain('Este horario tiene 2 alumnos fijos.');
    const campo = (id: string) => fixture.nativeElement.querySelector(id);
    expect(campo('#s-hora').value).toBe('11:00');

    escribir(fixture, '#s-hora', '12:30');
    escribir(fixture, '#s-cupo', '8');
    await fixture.whenStable();
    expect(texto(fixture)).toContain('Las reservas sueltas o de prueba');

    const confirmar = vi.spyOn(window, 'confirm').mockReturnValue(false);
    fixture.nativeElement.querySelector('app-form-serie form').dispatchEvent(new Event('submit'));
    expect(confirmar).toHaveBeenCalled();
    http.expectNone({ method: 'PATCH', url: '/api/admin/pilates/series/7' });

    confirmar.mockReturnValue(true);
    fixture.nativeElement.querySelector('app-form-serie form').dispatchEvent(new Event('submit'));
    const req = http.expectOne({ method: 'PATCH', url: '/api/admin/pilates/series/7' });
    expect(req.request.body).toEqual({ hora: '12:30', cupo: 8 });
    req.flush({
      serie: {},
      clasesActualizadas: 8,
      reservasCanceladas: 2,
      sinMover: [{ fecha: '2026-12-03', hora: '11:00' }],
    });
    await fixture.whenStable();
    semana([clase()]);
    http.expectOne('/api/admin/clases/100').flush(detalle({ serieId: 7 }));
    await fixture.whenStable();
    const t = texto(fixture);
    expect(t).toContain('Guardamos el cambio en 8 clases.');
    expect(t).toContain('Se cancelaron 2 reservas sueltas y se les avisó por correo.');
    expect(t).toContain('La clase del 3/12 11:00 quedó como estaba');
    confirmar.mockRestore();
  });

  it('cambiar de semana pide el rango nuevo', async () => {
    await setup();
    (
      fixture.nativeElement.querySelector('[aria-label="Semana siguiente"]') as HTMLButtonElement
    ).click();
    const req = semana([]);
    expect(req.request.params.get('desde')! > hoyEnEstudio()).toBe(true);
    await fixture.whenStable();
    expect(texto(fixture)).toContain('Sin clases');
  });

  it('crea una clase semanal', async () => {
    await setup();
    boton(fixture, '+ Nueva clase').click();
    await fixture.whenStable();
    // Con una sola clase de Pilates no se elige el tipo.
    expect(fixture.nativeElement.querySelector('#n-tipo')).toBeNull();

    const prof = fixture.nativeElement.querySelector('#n-prof') as HTMLSelectElement;
    prof.selectedIndex = 1; // Lucía (la única que dicta Pilates)
    prof.dispatchEvent(new Event('change'));
    escribir(fixture, '#n-hora', '18:00');
    (fixture.nativeElement.querySelector('form') as HTMLFormElement).dispatchEvent(
      new Event('submit'),
    );

    const req = http.expectOne({ method: 'POST', url: '/api/admin/clases' });
    expect(req.request.body).toMatchObject({
      servicioId: 1,
      profesionalId: 5,
      hora: '18:00',
      duracionMin: 50,
      cupo: 6,
      repetirSemanal: true,
      sala: null,
    });
    req.flush([clase(), clase({ id: 101 })]);
    semana([]);
    await fixture.whenStable();
    expect(texto(fixture)).toContain('Se crearon 2 clases');
  });

  it('al cambiar de servicio toma su duración y descarta a quien no lo dicta', async () => {
    const yoga = { ...SERVICIOS[0]!, id: 3, nombre: 'Yoga', duracionMin: 75 };
    await setup([...SERVICIOS, yoga]);
    boton(fixture, '+ Nueva clase').click();
    await fixture.whenStable();
    const el = <T extends HTMLElement>(s: string) => fixture.nativeElement.querySelector(s) as T;
    const elegir = async (s: string, i: number) => {
      el<HTMLSelectElement>(s).selectedIndex = i;
      el(s).dispatchEvent(new Event('change'));
      await fixture.whenStable();
    };
    expect(el<HTMLInputElement>('#n-dur').value).toBe('50');

    await elegir('#n-prof', 1);
    await elegir('#n-tipo', 1);
    expect(el<HTMLInputElement>('#n-dur').value).toBe('75');

    // Nadie dicta Yoga: no se puede guardar con la profesional anterior.
    escribir(fixture, '#n-hora', '18:00');
    el('form').dispatchEvent(new Event('submit'));
    await fixture.whenStable();
    http.expectNone({ method: 'POST', url: '/api/admin/clases' });
    expect(texto(fixture)).toContain('No hay instructores activos');
  });

  it('agrega un alumno a la clase', async () => {
    await setup();
    boton(fixture, '11:00').click();
    http.expectOne('/api/admin/clases/100').flush(detalle());
    await fixture.whenStable();

    boton(fixture, 'Agregar alumno').click();
    await fixture.whenStable();
    escribir(fixture, '#a-nombre', 'Lara');
    escribir(fixture, '#a-apellido', 'Sosa');
    escribir(fixture, '#a-email', 'lara@mail.com');
    escribir(fixture, '#a-tel', '1122334455');
    (
      fixture.nativeElement.querySelector('app-detalle-clase form') as HTMLFormElement
    ).dispatchEvent(new Event('submit'));

    const req = http.expectOne({ method: 'POST', url: '/api/admin/clases/100/reservas' });
    expect(req.request.body).toEqual({
      nombre: 'Lara',
      apellido: 'Sosa',
      email: 'lara@mail.com',
      telefono: '1122334455',
    });
    req.flush({});
    semana([clase({ ocupados: 3 })]);
    http.expectOne('/api/admin/clases/100').flush(detalle());
    await fixture.whenStable();
    expect(texto(fixture)).toContain('Lara Sosa quedó anotado.');
  });

  it('cancelar la clase pide confirmación', async () => {
    await setup();
    boton(fixture, '11:00').click();
    http.expectOne('/api/admin/clases/100').flush(detalle());
    await fixture.whenStable();

    const confirmar = vi.spyOn(window, 'confirm').mockReturnValue(false);
    boton(fixture, 'Cancelar clase y avisar por correo').click();
    expect(confirmar).toHaveBeenCalledWith(expect.stringContaining('Se cancelan 2 reservas'));
    http.expectNone('/api/admin/clases/100/cancelar');

    confirmar.mockReturnValue(true);
    boton(fixture, 'Cancelar clase y avisar por correo').click();
    http.expectOne('/api/admin/clases/100/cancelar').flush({ reservasCanceladas: 2 });
    semana([clase({ estado: 'CANCELADA' })]);
    http.expectOne('/api/admin/clases/100').flush(detalle({ estado: 'CANCELADA' }));
    await fixture.whenStable();
    expect(texto(fixture)).toContain('Clase cancelada');
    confirmar.mockRestore();
  });

  it('edita los datos de la clase que se ven en el sitio', async () => {
    await setup();
    boton(fixture, 'Datos de la clase').click();
    http.expectOne('/api/admin/pilates/clase').flush(SERVICIOS[0]);
    http.expectOne('/api/admin/pilates/planes').flush(PLANES);
    await fixture.whenStable();
    const campo = (id: string) =>
      fixture.nativeElement.querySelector(id) as HTMLInputElement | HTMLTextAreaElement;
    expect(campo('#d-nombre').value).toBe('Clase de Pilates');
    expect(campo('#d-duracion').value).toBe('50');
    expect(campo('#p-1-efectivo').value).toBe('30000');
    expect(campo('#p-3-efectivo').value).toBe('');

    escribir(fixture, '#d-efectivo', '12000');
    escribir(fixture, '#p-3-efectivo', '60000');
    escribir(fixture, '#p-1-transferencia', '');
    escribir(fixture, '#d-desc', ' Grupos reducidos ');
    escribir(fixture, '#d-indicaciones', '  ');
    fixture.nativeElement.querySelector('app-datos-clase form').dispatchEvent(new Event('submit'));
    const req = http.expectOne({ method: 'PATCH', url: '/api/admin/pilates/clase' });
    expect(req.request.body).toEqual({
      nombre: 'Clase de Pilates',
      duracionMin: 50,
      precioEfectivo: 12000,
      precioTransferencia: null,
      descripcion: 'Grupos reducidos',
      descripcionLarga: '',
      incluye: null,
      indicaciones: null,
    });
    const reqPlanes = http.expectOne({ method: 'PUT', url: '/api/admin/pilates/planes' });
    expect(reqPlanes.request.body).toEqual({
      planes: [
        { clasesSemanales: 1, precioEfectivo: 30000, precioTransferencia: null },
        { clasesSemanales: 2, precioEfectivo: 50000, precioTransferencia: 55000 },
        { clasesSemanales: 3, precioEfectivo: 60000, precioTransferencia: null },
      ],
    });
    req.flush({ ...SERVICIOS[0], duracionMin: 55, precioEfectivo: 12000 });
    reqPlanes.flush(PLANES);
    await fixture.whenStable();
    expect(texto(fixture)).toContain('Datos de la clase guardados');

    // "Nueva clase" ya propone la duración nueva.
    boton(fixture, '+ Nueva clase').click();
    await fixture.whenStable();
    expect(campo('#n-dur').value).toBe('55');
  });

  it('valida los datos de la clase antes de guardar', async () => {
    await setup();
    boton(fixture, 'Datos de la clase').click();
    http.expectOne('/api/admin/pilates/clase').flush(SERVICIOS[0]);
    http.expectOne('/api/admin/pilates/planes').flush(PLANES);
    await fixture.whenStable();
    escribir(fixture, '#d-nombre', '  ');
    escribir(fixture, '#d-efectivo', '-5');
    escribir(fixture, '#p-2-transferencia', '1.5');
    fixture.nativeElement.querySelector('app-datos-clase form').dispatchEvent(new Event('submit'));
    await fixture.whenStable();
    http.expectNone({ method: 'PATCH', url: '/api/admin/pilates/clase' });
    http.expectNone({ method: 'PUT', url: '/api/admin/pilates/planes' });
    expect(
      fixture.nativeElement.querySelector('#p-2-transferencia').getAttribute('aria-invalid'),
    ).toBe('true');
    expect(texto(fixture)).toContain('Revisá los datos marcados.');
  });

  it('es solo de clases: el filtro ofrece a quienes las dan', async () => {
    const paula = { ...PROFESIONAL, id: 6, nombre: 'Paula Herrera', servicios: [] };
    await setup(SERVICIOS, [PROFESIONAL, paula]);
    expect(texto(fixture)).toContain('Calendario de clases');
    expect(texto(fixture)).not.toContain('Nuevo turno');
    const filtro = fixture.nativeElement.querySelector('#f-prof') as HTMLSelectElement;
    expect([...filtro.options].map((o) => o.text)).toEqual([
      'Todos los profesionales',
      'Lucía Ferreyra',
    ]);
  });
});
