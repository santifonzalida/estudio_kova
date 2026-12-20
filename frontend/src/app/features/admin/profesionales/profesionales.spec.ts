import { boton, escribir, montar, PROFESIONAL, SERVICIOS, texto } from '../testing';
import { Profesionales } from './profesionales';

describe('Profesionales', () => {
  async function setup() {
    const r = montar(Profesionales);
    r.http.expectOne('/api/admin/profesionales').flush([PROFESIONAL]);
    r.http.expectOne('/api/admin/servicios').flush(SERVICIOS);
    await r.fixture.whenStable();
    return r;
  }

  it('muestra las tarjetas', async () => {
    const { fixture } = await setup();
    const t = texto(fixture);
    expect(t).toContain('Lucía Ferreyra');
    expect(t).toContain('12 clases/semana');
    expect(t).toContain('54 alumnos');
  });

  it('da de alta un profesional con sus servicios', async () => {
    const { fixture, http } = await setup();
    escribir(fixture, '#p-nombre', 'Paula Herrera');
    escribir(fixture, '#p-email', 'paula@mail.com');
    const masaje = [...fixture.nativeElement.querySelectorAll('fieldset label')].find(
      (l: Element) => l.textContent!.includes('Masaje'),
    ) as HTMLLabelElement;
    masaje.querySelector('input')!.click();
    fixture.nativeElement.querySelector('form').dispatchEvent(new Event('submit'));

    const req = http.expectOne({ method: 'POST', url: '/api/admin/profesionales' });
    expect(req.request.body).toEqual({
      nombre: 'Paula Herrera',
      especialidad: '',
      email: 'paula@mail.com',
      telefono: null,
      mostrarEnSitio: true,
      servicioIds: [2],
    });
    req.flush({ ...PROFESIONAL, id: 6, nombre: 'Paula Herrera', clasesSemana: 0, alumnos: 0 });
    await fixture.whenStable();
    expect(texto(fixture)).toContain('Profesional guardado');
    expect(texto(fixture)).toContain('Paula Herrera');
  });

  it('Pilates es una sola casilla: "Instructor de pilates"', async () => {
    const yoga = { ...SERVICIOS[0]!, id: 3, nombre: 'Clase de Yoga' };
    const r = montar(Profesionales);
    r.http.expectOne('/api/admin/profesionales').flush([PROFESIONAL]);
    r.http.expectOne('/api/admin/servicios').flush([...SERVICIOS, yoga]);
    const { fixture, http } = r;
    await fixture.whenStable();
    // La tarjeta lo dice igual.
    expect(texto(fixture)).toContain('Instructor de pilates');

    const etiquetas = () =>
      [...fixture.nativeElement.querySelectorAll('fieldset label')].map((l: Element) =>
        l.textContent!.trim(),
      );
    expect(etiquetas()).toEqual(['Instructor de pilates', 'Masaje relajante']);

    escribir(fixture, '#p-nombre', 'Sol Díaz');
    (fixture.nativeElement.querySelector('fieldset input') as HTMLInputElement).click();
    await fixture.whenStable();
    fixture.nativeElement.querySelector('form').dispatchEvent(new Event('submit'));
    const req = http.expectOne({ method: 'POST', url: '/api/admin/profesionales' });
    // Marca todas las clases de Pilates.
    expect(req.request.body.servicioIds).toEqual([1, 3]);
  });

  it('al editar, desmarcar "Instructor de pilates" le saca las clases', async () => {
    const { fixture, http } = await setup();
    boton(fixture, 'Editar').click();
    await fixture.whenStable();
    const instructor = fixture.nativeElement.querySelector('fieldset input') as HTMLInputElement;
    expect(instructor.checked).toBe(true);
    instructor.click();
    await fixture.whenStable();
    fixture.nativeElement.querySelector('form').dispatchEvent(new Event('submit'));
    const req = http.expectOne({ method: 'PATCH', url: '/api/admin/profesionales/5' });
    expect(req.request.body.servicioIds).toEqual([]);
  });

  it('el interruptor cambia Activo/Inactivo', async () => {
    const { fixture, http } = await setup();
    boton(fixture, 'Activo').click();
    const req = http.expectOne({ method: 'PATCH', url: '/api/admin/profesionales/5' });
    expect(req.request.body).toEqual({ activo: false });
    req.flush({ ...PROFESIONAL, activo: false });
    await fixture.whenStable();
    expect(fixture.nativeElement.querySelector('[role=switch]').getAttribute('aria-checked')).toBe(
      'false',
    );
  });

  describe('horarios y bloqueos', () => {
    const LUNES = { diaSemana: 1, desde: '09:00', hasta: '13:00' };
    const FERIADO = {
      id: 1,
      profesional: null,
      desde: '2099-12-25',
      hasta: '2099-12-25',
      horaDesde: null,
      horaHasta: null,
      motivo: 'Navidad',
    };

    async function abrir() {
      const r = await setup();
      boton(r.fixture, 'Horarios').click();
      await r.fixture.whenStable();
      r.http.expectOne('/api/admin/profesionales/5/horarios').flush([LUNES]);
      r.http.expectOne('/api/admin/bloqueos?profesionalId=5').flush([FERIADO]);
      await r.fixture.whenStable();
      return r;
    }

    it('copia el lunes a la semana y guarda', async () => {
      const { fixture, http } = await abrir();
      expect(texto(fixture)).not.toContain('Domingo');
      boton(fixture, 'Copiar de martes a viernes').click();
      await fixture.whenStable();
      (
        fixture.nativeElement.querySelector(
          '[aria-label="Agregar horario el lunes"]',
        ) as HTMLButtonElement
      ).click();
      await fixture.whenStable();
      (
        fixture.nativeElement.querySelector(
          '[aria-labelledby="h-semana"] .btn-panel',
        ) as HTMLButtonElement
      ).click();

      const req = http.expectOne({ method: 'PUT', url: '/api/admin/profesionales/5/horarios' });
      expect(req.request.body).toEqual({
        franjas: [
          LUNES,
          { diaSemana: 1, desde: '15:00', hasta: '19:00' },
          ...[2, 3, 4, 5].map((diaSemana) => ({ ...LUNES, diaSemana })),
        ],
      });
      req.flush(req.request.body.franjas);
      await fixture.whenStable();
      expect(texto(fixture)).toContain('Horarios guardados');
    });

    it('el bloqueo del estudio se ve pero no se quita desde la profesional', async () => {
      const { fixture } = await abrir();
      expect(texto(fixture)).toContain('Todo el estudio · Navidad');
      expect(fixture.nativeElement.querySelector('[aria-label^="Quitar bloqueo"]')).toBeNull();
    });

    it('al bloquear avisa lo que ya estaba reservado', async () => {
      const { fixture, http } = await abrir();
      escribir(fixture, '#b-desde', '2099-01-05');
      escribir(fixture, '#b-hasta', '2099-01-16');
      fixture.nativeElement
        .querySelector('app-agenda-dialogo form')
        .dispatchEvent(new Event('submit'));
      const req = http.expectOne({ method: 'POST', url: '/api/admin/bloqueos' });
      expect(req.request.body).toEqual({
        profesionalId: 5,
        desde: '2099-01-05',
        hasta: '2099-01-16',
        motivo: null,
      });
      req.flush({ ...FERIADO, id: 2, afectados: { turnos: 2, clases: 1 } });
      http.expectOne('/api/admin/bloqueos?profesionalId=5').flush([FERIADO]);
      await fixture.whenStable();
      expect(texto(fixture)).toContain('ya hay 2 turnos y 1 clase: se mantienen');
    });

    it('"Feriados y cierres" muestra y quita solo los del estudio', async () => {
      const { fixture, http } = await setup();
      boton(fixture, 'Feriados y cierres').click();
      await fixture.whenStable();
      http
        .expectOne('/api/admin/bloqueos')
        .flush([
          FERIADO,
          { ...FERIADO, id: 3, motivo: 'Vacaciones', profesional: { id: 5, nombre: 'Lucía' } },
        ]);
      await fixture.whenStable();
      expect(texto(fixture)).toContain('Navidad');
      expect(texto(fixture)).not.toContain('Vacaciones');

      const confirmar = vi.spyOn(window, 'confirm').mockReturnValue(true);
      (
        fixture.nativeElement.querySelector('[aria-label^="Quitar bloqueo"]') as HTMLButtonElement
      ).click();
      http.expectOne({ method: 'DELETE', url: '/api/admin/bloqueos/1' }).flush(null);
      await fixture.whenStable();
      expect(texto(fixture)).toContain('No hay ninguno.');
      confirmar.mockRestore();
    });
  });
});
