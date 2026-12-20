import { ListadoClientes } from '../admin.models';
import { boton, escribir, montar, texto } from '../testing';
import { Alumnos } from './alumnos';

const LISTADO: ListadoClientes = {
  items: [
    {
      id: 'c1',
      nombre: 'Ana',
      apellido: 'Bravo',
      email: 'ana@mail.com',
      telefono: '351 555-0198',
      activo: true,
      estado: 'ACTIVO',
      createdAt: '2026-11-01T00:00:00Z',
      proximaClase: null,
    },
    {
      id: 'c2',
      nombre: 'Sofía',
      apellido: 'Méndez',
      email: 'sofia@mail.com',
      telefono: '351 555-0142',
      activo: true,
      estado: 'INVITADO',
      createdAt: '2026-11-01T00:00:00Z',
      proximaClase: null,
    },
  ],
  totales: { todos: 2, activos: 1, invitados: 1, inactivos: 0 },
};

describe('Alumnos', () => {
  afterEach(() => vi.useRealTimers());

  async function setup() {
    const r = montar(Alumnos);
    r.http.expectOne('/api/admin/clientes').flush(LISTADO);
    await r.fixture.whenStable();
    return r;
  }

  it('lista alumnos con estado y contadores', async () => {
    const { fixture } = await setup();
    const t = texto(fixture);
    expect(t).toContain('Ana Bravo');
    expect(t).toContain('Invitado');
    expect(boton(fixture, 'Activos').textContent).toContain('1');
  });

  it('las pestañas y el buscador filtran en el servidor', async () => {
    const { fixture, http } = await setup();
    boton(fixture, 'Invitados').click();
    const req = http.expectOne((r) => r.url === '/api/admin/clientes');
    expect(req.request.params.get('estado')).toBe('invitados');
    req.flush({ ...LISTADO, items: [LISTADO.items[1]] });

    await fixture.whenStable();
    vi.useFakeTimers();
    escribir(fixture, '#a-buscar', 'sof');
    vi.advanceTimersByTime(300);
    vi.useRealTimers();
    const busq = http.expectOne((r) => r.url === '/api/admin/clientes');
    expect(busq.request.params.get('q')).toBe('sof');
    expect(busq.request.params.get('estado')).toBe('invitados');
    busq.flush({ ...LISTADO, items: [] });
    await fixture.whenStable();
    expect(texto(fixture)).toContain('No hay clientes que coincidan');
  });

  it('da de alta un alumno desde el diálogo', async () => {
    const { fixture, http } = await setup();
    boton(fixture, '+ Nuevo cliente').click();
    await fixture.whenStable();
    expect(fixture.nativeElement.querySelector('[role=dialog]')).not.toBeNull();

    escribir(fixture, '#al-nombre', 'Lara');
    escribir(fixture, '#al-apellido', 'Sosa');
    escribir(fixture, '#al-email', 'lara@mail.com');
    escribir(fixture, '#al-tel', '351 555-0177');
    fixture.nativeElement.querySelector('[role=dialog] form').dispatchEvent(new Event('submit'));

    const req = http.expectOne({ method: 'POST', url: '/api/admin/clientes' });
    expect(req.request.body).toEqual({
      nombre: 'Lara',
      apellido: 'Sosa',
      email: 'lara@mail.com',
      telefono: '351 555-0177',
    });
    req.flush({ ...LISTADO.items[1], id: 'c3', reservas: [] });
    http.expectOne('/api/admin/clientes').flush(LISTADO);
    http
      .expectOne('/api/admin/clientes/c3')
      .flush({ ...LISTADO.items[1], id: 'c3', nombre: 'Lara', apellido: 'Sosa', reservas: [] });
    await fixture.whenStable();
    expect(texto(fixture)).toContain('Cliente dado de alta.');
  });

  it('la ficha muestra el historial', async () => {
    const { fixture, http } = await setup();
    boton(fixture, 'Ver ficha').click();
    await fixture.whenStable();
    http.expectOne('/api/admin/clientes/c1').flush({
      ...LISTADO.items[0],
      reservas: [
        {
          id: 'r1',
          estado: 'CONFIRMADA',
          servicio: 'Clase de Pilates',
          profesional: 'Lucía Ferreyra',
          inicio: '',
          fecha: '2026-12-03',
          hora: '08:00',
        },
      ],
    });
    await fixture.whenStable();
    const dialogo = fixture.nativeElement.querySelector('[role=dialog]').textContent;
    expect(dialogo).toContain('Clase de Pilates');
    expect(dialogo).toContain('Confirmada');
    expect(dialogo).toContain('Dar de baja');
  });
});
