import { HttpTestingController } from '@angular/common/http/testing';
import { ComponentFixture } from '@angular/core/testing';
import { hoyEnEstudio } from '../../../core/formato';
import { ReservaAdmin } from '../admin.models';
import {
  boton,
  clase,
  detalle,
  escribir,
  montar,
  PROFESIONAL,
  SERVICIOS,
  texto,
  turno,
} from '../testing';
import { Calendario } from './calendario';

describe('Calendario', () => {
  // Un miércoles: los domingos no se muestran, y lo de "hoy" no aparecería.
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-02T12:00:00Z') });
  });
  afterEach(() => vi.useRealTimers());

  let fixture: ComponentFixture<Calendario>;
  let http: HttpTestingController;

  /** La semana se pide siempre completa: clases y turnos. */
  function semana(clases: unknown[], turnos: ReservaAdmin[] = []) {
    const req = http.expectOne((r) => r.url === '/api/admin/clases');
    req.flush(clases);
    http.expectOne((r) => r.url === '/api/admin/turnos').flush(turnos);
    return req;
  }

  async function setup(
    servicios = SERVICIOS,
    turnos: ReservaAdmin[] = [],
    profesionales = [PROFESIONAL],
  ) {
    ({ fixture, http } = montar(Calendario));
    http.expectOne('/api/admin/profesionales').flush(profesionales);
    http.expectOne('/api/admin/servicios').flush(servicios);
    semana([clase()], turnos);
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
    expect(texto(fixture)).toContain('Ningún profesional activo dicta este servicio');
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

  describe('turnos', () => {
    const PAULA = {
      ...PROFESIONAL,
      id: 6,
      nombre: 'Paula Herrera',
      servicios: [{ id: 2, nombre: 'Masaje relajante' }],
    };

    it('aparecen con las clases, ordenados por hora, y se abre el detalle', async () => {
      await setup(SERVICIOS, [turno()]);
      const t = texto(fixture);
      expect(t.indexOf('10:00 a 11:00')).toBeGreaterThan(-1);
      expect(t.indexOf('10:00 a 11:00')).toBeLessThan(t.indexOf('2/6'));

      boton(fixture, '10:00').click();
      await fixture.whenStable();
      expect(texto(fixture)).toContain('Sofía Méndez');
      expect(texto(fixture)).toContain('sofia@mail.com');
      expect(texto(fixture)).toContain('con Paula Herrera');
    });

    it('cancela con aviso y sale del calendario', async () => {
      await setup(SERVICIOS, [turno()]);
      boton(fixture, '10:00').click();
      await fixture.whenStable();
      const confirmar = vi.spyOn(window, 'confirm').mockReturnValue(false);
      boton(fixture, 'Cancelar turno').click();
      http.expectNone('/api/admin/reservas/t1/cancelar');

      confirmar.mockReturnValue(true);
      boton(fixture, 'Cancelar turno').click();
      http.expectOne('/api/admin/reservas/t1/cancelar').flush({});
      semana([clase()]);
      await fixture.whenStable();
      expect(texto(fixture)).toContain('Turno de Sofía Méndez cancelado.');
      expect(texto(fixture)).not.toContain('Cancelar turno');
      confirmar.mockRestore();
    });

    it('uno pasado no se puede cancelar', async () => {
      await setup(SERVICIOS, [turno({ inicio: new Date(Date.now() - 3_600_000).toISOString() })]);
      boton(fixture, '10:00').click();
      await fixture.whenStable();
      expect(texto(fixture)).not.toContain('Cancelar turno');
    });

    it('crea uno con una de las horas libres', async () => {
      await setup(SERVICIOS, [], [PROFESIONAL, PAULA]);
      boton(fixture, '+ Nuevo turno').click();
      await fixture.whenStable();
      escribir(fixture, '#t-dia', '2099-06-02');
      const prof = fixture.nativeElement.querySelector('#t-prof') as HTMLSelectElement;
      expect(prof.options.length).toBe(2); // "Elegí…" y Paula: Lucía no hace masajes
      prof.selectedIndex = 1;
      prof.dispatchEvent(new Event('change'));
      await fixture.whenStable();

      const libres = http.expectOne((r) => r.url === '/api/admin/turnos/disponibles');
      expect(libres.request.params.get('profesionalId')).toBe('6');
      expect(libres.request.params.get('fecha')).toBe('2099-06-02');
      libres.flush(['09:00', '09:30']);
      await fixture.whenStable();
      boton(fixture, '09:30').click();

      escribir(fixture, '#t-nombre', 'Lara');
      escribir(fixture, '#t-apellido', 'Sosa');
      escribir(fixture, '#t-email', 'lara@mail.com');
      escribir(fixture, '#t-tel', '1122334455');
      fixture.nativeElement.querySelector('form').dispatchEvent(new Event('submit'));

      const req = http.expectOne({ method: 'POST', url: '/api/admin/turnos' });
      expect(req.request.body).toEqual({
        servicioId: 2,
        profesionalId: 6,
        fecha: '2099-06-02',
        hora: '09:30',
        nombre: 'Lara',
        apellido: 'Sosa',
        email: 'lara@mail.com',
        telefono: '1122334455',
      });
      req.flush(turno());
      semana([clase()], [turno()]);
      await fixture.whenStable();
      expect(texto(fixture)).toContain('Turno de Sofía Méndez guardado');
    });

    it('no acepta domingos', async () => {
      await setup(SERVICIOS, [], [PAULA]);
      boton(fixture, '+ Nuevo turno').click();
      await fixture.whenStable();
      escribir(fixture, '#t-dia', '2099-06-07');
      await fixture.whenStable();
      expect(texto(fixture)).toContain('El estudio no abre los domingos.');
    });

    it('sin servicios de turno, el calendario no los ofrece', async () => {
      await setup([SERVICIOS[0]!]);
      expect(texto(fixture)).not.toContain('Nuevo turno');
    });
  });
});
