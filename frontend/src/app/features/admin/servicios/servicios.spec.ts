import { ComponentFixture } from '@angular/core/testing';
import { CategoriaAdmin, ServicioAdmin } from '../admin.models';
import { boton, escribir, montar, PROFESIONAL, SERVICIOS, texto } from '../testing';
import { Servicios } from './servicios';

const CATEGORIAS: CategoriaAdmin[] = [
  { id: 1, nombre: 'Pilates', orden: 0, activa: true, permiteClases: true },
  { id: 2, nombre: 'Spa & masajes', orden: 1, activa: true, permiteClases: false },
  { id: 3, nombre: 'Nails', orden: 2, activa: true, permiteClases: false },
];
const PILATES = SERVICIOS[0]!;
const MASAJE = SERVICIOS[1]!;

describe('Servicios', () => {
  async function setup() {
    const r = montar(Servicios);
    r.http.expectOne('/api/admin/servicios').flush(SERVICIOS);
    r.http.expectOne('/api/admin/categorias').flush(CATEGORIAS);
    r.http.expectOne('/api/admin/profesionales').flush([PROFESIONAL]);
    await r.fixture.whenStable();
    return r;
  }

  const el = (f: ComponentFixture<unknown>) => f.nativeElement as HTMLElement;
  // Sin selector CSS: el de jsdom no encuentra etiquetas con "&".
  const porLabel = (f: ComponentFixture<unknown>, label: string) =>
    [...el(f).querySelectorAll<HTMLButtonElement>('[aria-label]')].find(
      (b) => b.getAttribute('aria-label') === label,
    )!;
  const titulos = (f: ComponentFixture<unknown>) =>
    [...el(f).querySelectorAll('section h2')].map((h) => h.textContent!.trim());
  const enviar = (f: ComponentFixture<unknown>) =>
    el(f).querySelector('app-form-servicio form')!.dispatchEvent(new Event('submit'));

  afterEach(() => vi.restoreAllMocks());

  it('agrupa por categoría, con las vacías, y busca sin tildes', async () => {
    const { fixture } = await setup();
    // Pilates no está: su clase se maneja desde el Calendario de clases.
    expect(titulos(fixture)).toEqual(['Spa & masajes', 'Nails']);
    expect(texto(fixture)).not.toContain('Clase de Pilates');
    expect(texto(fixture)).toContain('Sin servicios');

    escribir(fixture, '#s-buscar', 'MASÁJE');
    await fixture.whenStable();
    expect(titulos(fixture)).toEqual(['Spa & masajes']);
  });

  it('las categorías empiezan expandidas y se contraen de a una o todas', async () => {
    const { fixture } = await setup();
    const visibles = () =>
      [...el(fixture).querySelectorAll('article h3')].map((h) => h.textContent!.trim());
    expect(visibles()).toEqual(['Masaje relajante']);

    boton(fixture, 'Spa & masajes').click();
    await fixture.whenStable();
    expect(boton(fixture, 'Spa & masajes').getAttribute('aria-expanded')).toBe('false');
    expect(titulos(fixture)).toEqual(['Spa & masajes', 'Nails']);
    expect(visibles()).toEqual([]);

    // Al buscar se ven los resultados aunque su categoría esté contraída.
    escribir(fixture, '#s-buscar', 'masaje');
    await fixture.whenStable();
    expect(visibles()).toEqual(['Masaje relajante']);
    escribir(fixture, '#s-buscar', '');
    await fixture.whenStable();
    expect(visibles()).toEqual([]);

    boton(fixture, 'Contraer todas').click();
    await fixture.whenStable();
    boton(fixture, 'Expandir todas').click();
    await fixture.whenStable();
    expect(visibles()).toEqual(['Masaje relajante']);
  });

  it('al guardar expande la categoría del servicio', async () => {
    const { fixture, http } = await setup();
    boton(fixture, 'Contraer todas').click();
    await fixture.whenStable();
    porLabel(fixture, 'Nuevo servicio en Nails').click();
    await fixture.whenStable();
    escribir(fixture, '#s-nombre', 'Esmaltado');
    enviar(fixture);
    http.expectOne({ method: 'POST', url: '/api/admin/servicios' }).flush({
      ...MASAJE,
      id: 9,
      nombre: 'Esmaltado',
      categoria: { id: 3, nombre: 'Nails' },
    });
    await fixture.whenStable();
    expect(porLabel(fixture, 'Editar Esmaltado')).not.toBeNull();
  });

  it('crea un servicio desde su categoría', async () => {
    const { fixture, http } = await setup();
    porLabel(fixture, 'Nuevo servicio en Nails').click();
    await fixture.whenStable();
    escribir(fixture, '#s-nombre', ' Esmaltado ');
    escribir(fixture, '#s-duracion', '45');
    escribir(fixture, '#s-efectivo', '15000');
    escribir(fixture, '#s-indicaciones', 'Vení sin esmalte');
    // Todos los servicios de esta pantalla son turnos: el tipo no se elige.
    expect(el(fixture).querySelector('input[type=radio]')).toBeNull();
    expect(texto(fixture)).toContain('Tipo: Turno');
    escribir(fixture, '#s-margen', '15');
    el(fixture).querySelector<HTMLInputElement>('fieldset input[type=checkbox]')!.click();
    enviar(fixture);

    const req = http.expectOne({ method: 'POST', url: '/api/admin/servicios' });
    expect(req.request.body).toEqual({
      categoriaId: 3,
      nombre: 'Esmaltado',
      tipo: 'TURNO',
      duracionMin: 45,
      precioEfectivo: 15000,
      precioTransferencia: null,
      descripcion: '',
      descripcionLarga: '',
      incluye: null,
      indicaciones: 'Vení sin esmalte',
      profesionalIds: [5],
      margenMin: 15,
      anticipacionMinHoras: 2,
    });
    const creado: ServicioAdmin = {
      ...PILATES,
      id: 9,
      nombre: 'Esmaltado',
      tipo: 'TURNO',
      categoria: { id: 3, nombre: 'Nails' },
    };
    req.flush(creado);
    await fixture.whenStable();
    expect(texto(fixture)).toContain('Esmaltado ya está creado');
    expect(porLabel(fixture, 'Editar Esmaltado')).not.toBeNull();
    expect(el(fixture).querySelector<HTMLInputElement>('#s-nombre')!.value).toBe('');
  });

  it('sin nombre ni categoría no envía, y lleva al primer error', async () => {
    const { fixture, http } = await setup();
    document.body.append(el(fixture)); // sin esto no puede recibir foco
    escribir(fixture, '#s-nombre', '   ');
    enviar(fixture);
    await fixture.whenStable();
    http.expectNone({ method: 'POST', url: '/api/admin/servicios' });
    expect(texto(fixture)).toContain('Ingresá el nombre.');
    expect(texto(fixture)).toContain('Elegí una categoría.');
    expect(document.activeElement?.id).toBe('s-nombre');
  });

  it('edita sin mandar el tipo si no cambió, y muestra el error del servidor', async () => {
    const { fixture, http } = await setup();
    porLabel(fixture, 'Editar Masaje relajante').click();
    await fixture.whenStable();
    expect(el(fixture).querySelector<HTMLInputElement>('#s-duracion')!.value).toBe('60');
    escribir(fixture, '#s-nombre', 'Masaje descontracturante');
    enviar(fixture);

    const req = http.expectOne({ method: 'PATCH', url: '/api/admin/servicios/2' });
    expect(req.request.body).toMatchObject({
      nombre: 'Masaje descontracturante',
      profesionalIds: [],
      margenMin: 0,
    });
    expect(req.request.body).not.toHaveProperty('tipo');
    req.flush({ message: 'Ya existe un servicio' }, { status: 409, statusText: 'Conflict' });
    await fixture.whenStable();
    expect(texto(fixture)).toContain('Ya existe un servicio');
  });

  it('el formulario no ofrece la categoría Pilates', async () => {
    const { fixture } = await setup();
    const opciones = [
      ...el(fixture).querySelectorAll<HTMLOptionElement>('#s-categoria option'),
    ].map((o) => o.textContent!.trim());
    expect(opciones).toEqual(['Elegí una categoría', 'Spa & masajes', 'Nails']);
  });

  describe('desactivar', () => {
    it('avisa qué se mantiene antes de hacerlo', async () => {
      const confirmar = vi.spyOn(window, 'confirm').mockReturnValue(true);
      const { fixture, http } = await setup();
      porLabel(fixture, 'Activo: Masaje relajante').click();
      http
        .expectOne('/api/admin/servicios/2/impacto')
        .flush({ clasesFuturas: 0, reservasActivas: 1, ultimaClase: null, seriesActivas: 0 });
      expect(confirmar.mock.calls[0]![0]).toContain('Tiene 1 turno reservado. Se mantienen');

      const req = http.expectOne({ method: 'PATCH', url: '/api/admin/servicios/2' });
      expect(req.request.body).toEqual({ activo: false });
      req.flush({ ...MASAJE, activo: false });
      await fixture.whenStable();
      expect(porLabel(fixture, 'Activo: Masaje relajante').getAttribute('aria-checked')).toBe(
        'false',
      );
    });

    it('en un turno avisa los que ya están reservados', async () => {
      const confirmar = vi.spyOn(window, 'confirm').mockReturnValue(false);
      const { fixture, http } = await setup();
      porLabel(fixture, 'Activo: Masaje relajante').click();
      http
        .expectOne('/api/admin/servicios/2/impacto')
        .flush({ clasesFuturas: 0, reservasActivas: 3, ultimaClase: null, seriesActivas: 0 });
      expect(confirmar.mock.calls[0]![0]).toContain('Tiene 3 turnos reservados. Se mantienen');
    });

    it('si no se acepta, no cambia nada', async () => {
      vi.spyOn(window, 'confirm').mockReturnValue(false);
      const { fixture, http } = await setup();
      porLabel(fixture, 'Activo: Masaje relajante').click();
      http
        .expectOne('/api/admin/servicios/2/impacto')
        .flush({ clasesFuturas: 0, reservasActivas: 0, ultimaClase: null, seriesActivas: 0 });
      http.expectNone({ method: 'PATCH', url: '/api/admin/servicios/2' });
    });
  });

  describe('categorías', () => {
    it('crea, renombra y ordena', async () => {
      const { fixture, http } = await setup();
      const nueva = el(fixture).querySelector<HTMLInputElement>('#c-nueva')!;
      nueva.value = ' Yoga ';
      nueva.form!.dispatchEvent(new Event('submit'));
      const alta = http.expectOne({ method: 'POST', url: '/api/admin/categorias' });
      expect(alta.request.body).toEqual({ nombre: 'Yoga' });
      alta.flush({ id: 4, nombre: 'Yoga', orden: 3, activa: true, permiteClases: false });
      await fixture.whenStable();

      porLabel(fixture, 'Renombrar Yoga').click();
      await fixture.whenStable();
      const campo = el(fixture).querySelector<HTMLInputElement>('#c-nombre')!;
      campo.value = 'Movimiento';
      campo.form!.dispatchEvent(new Event('submit'));
      const cambio = http.expectOne({ method: 'PATCH', url: '/api/admin/categorias/4' });
      expect(cambio.request.body).toEqual({ nombre: 'Movimiento' });
      cambio.flush({ id: 4, nombre: 'Movimiento', orden: 3, activa: true, permiteClases: false });
      await fixture.whenStable();

      expect(porLabel(fixture, 'Bajar Movimiento').disabled).toBe(true);
      porLabel(fixture, 'Subir Movimiento').click();
      const orden = http.expectOne({ method: 'PUT', url: '/api/admin/categorias/orden' });
      // Pilates (oculta) va primera: el backend pide la lista completa.
      expect(orden.request.body).toEqual({ ids: [1, 2, 4, 3] });
    });

    it('pide confirmación para ocultar una con servicios activos', async () => {
      const confirmar = vi.spyOn(window, 'confirm').mockReturnValue(false);
      const { fixture, http } = await setup();
      porLabel(fixture, 'Ocultar Spa & masajes').click();
      expect(confirmar.mock.calls[0]![0]).toContain('Su servicio activo deja de mostrarse');
      http.expectNone({ method: 'PATCH', url: '/api/admin/categorias/2' });
    });
  });
});
