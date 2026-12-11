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
});
