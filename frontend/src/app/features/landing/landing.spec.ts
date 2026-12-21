import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { hoyEnEstudio } from '../../core/formato';
import { Categoria, ClaseDisponible, Servicio, TurnosDisponibles } from '../reserva/reserva.models';
import { Landing } from './landing';

const pilates: Servicio = {
  id: 1,
  categoriaId: 10,
  categoria: 'Pilates',
  nombre: 'Clase de Pilates',
  tipo: 'CLASE',
  duracionMin: 50,
  precioEfectivo: 15000,
  precioTransferencia: null,
  descripcion: 'Grupos reducidos.',
  descripcionLarga: 'Clases para todos los niveles.',
  incluye: null,
  profesionales: [{ id: 5, nombre: 'Lucía Ferreyra' }],
  planes: [
    { clasesSemanales: 1, precioEfectivo: 30000, precioTransferencia: 33000 },
    { clasesSemanales: 2, precioEfectivo: null, precioTransferencia: 52000 },
  ],
};
const masaje: Servicio = {
  ...pilates,
  id: 2,
  categoriaId: 11,
  categoria: 'Spa & masajes',
  nombre: 'Masaje relajante',
  tipo: 'TURNO',
  precioEfectivo: null,
  planes: [],
};
const CATALOGO: Categoria[] = [
  { id: 10, nombre: 'Pilates', servicios: [pilates] },
  { id: 11, nombre: 'Spa & masajes', servicios: [masaje] },
];

function clase(id: number, hora: string, libres: number): ClaseDisponible {
  const fecha = hoyEnEstudio();
  return {
    id,
    inicio: `${fecha}T${hora}:00-03:00`,
    fin: `${fecha}T${hora}:50-03:00`,
    fecha,
    hora,
    duracionMin: 50,
    cupo: 6,
    libres,
    profesional: { id: 5, nombre: 'Lucía Ferreyra' },
  };
}

describe('Landing', () => {
  // Un miércoles: los domingos no se muestran, y lo de "hoy" no aparecería.
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-02T12:00:00Z') });
  });
  afterEach(() => vi.useRealTimers());

  let http: HttpTestingController;

  async function setup() {
    TestBed.configureTestingModule({
      imports: [Landing],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(Landing);
    http.expectOne('/api/public/categorias').flush(CATALOGO);
    http
      .expectOne('/api/public/profesionales')
      .flush([{ id: 5, nombre: 'Lucía Ferreyra', especialidad: 'Instructora de pilates' }]);
    await fixture.whenStable();
    return fixture;
  }

  const el = (f: { nativeElement: HTMLElement }) => f.nativeElement;
  const boton = (f: { nativeElement: HTMLElement }, texto: string) =>
    [...el(f).querySelectorAll('button')].find((b) => b.textContent!.trim().startsWith(texto))!;

  function escribir(f: { nativeElement: HTMLElement }, id: string, valor: string) {
    const input = el(f).querySelector<HTMLInputElement>(`#${id}`)!;
    input.value = valor;
    input.dispatchEvent(new Event('input'));
  }

  afterEach(() => http.verify());

  it('muestra las categorías cerradas y, al abrir una, sus servicios completos', async () => {
    const f = await setup();
    expect(boton(f, 'Pilates').getAttribute('aria-expanded')).toBe('false');
    expect(boton(f, 'Spa & masajes').getAttribute('aria-expanded')).toBe('false');
    expect(el(f).querySelector('article')).toBeNull();

    boton(f, 'Pilates').click();
    await f.whenStable();
    expect(el(f).textContent).toContain('Clase de Pilates');
    expect(el(f).textContent).toContain('Grupos reducidos.');
    expect(el(f).textContent).toContain('Conocer días y horarios disponibles');
    expect(el(f).textContent).not.toContain('Masaje relajante');

    boton(f, 'Spa & masajes').click();
    await f.whenStable();
    expect(el(f).textContent).toContain('Masaje relajante');
    expect(el(f).textContent).toContain('Precio a consultar');

    boton(f, 'Pilates').click();
    await f.whenStable();
    expect(el(f).textContent).not.toContain('Clase de Pilates');
  });

  it('el buscador filtra sin importar tildes', async () => {
    const f = await setup();
    escribir(f, 's-buscar', 'MASAJE');
    await f.whenStable();
    expect(el(f).textContent).toContain('Masaje relajante');
    expect(el(f).textContent).not.toContain('Clase de Pilates');

    escribir(f, 's-buscar', 'zzz');
    await f.whenStable();
    expect(el(f).textContent).toContain('No encontramos servicios');
  });

  it('reserva una clase de punta a punta', async () => {
    const f = await setup();
    boton(f, 'Pilates').click();
    await f.whenStable();
    boton(f, 'Conocer días y horarios disponibles').click();
    await f.whenStable();

    const req = http.expectOne((r) => r.url === '/api/public/clases');
    expect(req.request.params.get('servicioId')).toBe('1');
    req.flush([clase(100, '08:00', 0), clase(101, '09:00', 1), clase(102, '10:00', 4)]);
    await f.whenStable();

    const completa = boton(f, '08:00');
    expect(completa.disabled).toBe(true);
    expect(completa.textContent).toContain('Completa');
    expect(boton(f, '09:00').textContent).toContain('Último lugar');
    expect(boton(f, 'Elegí un horario').disabled).toBe(true);

    boton(f, '10:00').click();
    await f.whenStable();
    expect(el(f).querySelector('aside[aria-label="Resumen de la reserva"]')!.textContent).toContain(
      '10:00 hs',
    );
    boton(f, 'Continuar').click();
    await f.whenStable();

    // Enviar vacío marca los errores y no llama a la API.
    const enviar = boton(f, 'Reservar');
    expect(enviar.getAttribute('form')).toBe('form-reserva');
    el(f).querySelector('form')!.dispatchEvent(new Event('submit'));
    await f.whenStable();
    expect(el(f).textContent).toContain('Ingresá un correo válido');
    http.expectNone('/api/public/reservas');

    escribir(f, 'f-nombre', ' Sofía ');
    escribir(f, 'f-apellido', 'Pérez');
    escribir(f, 'f-tel', '1122334455');
    escribir(f, 'f-email', 'sofia@mail.com');
    el(f).querySelector('form')!.dispatchEvent(new Event('submit'));
    await f.whenStable();

    const post = http.expectOne('/api/public/reservas');
    expect(post.request.body).toEqual({
      claseId: 102,
      nombre: 'Sofía',
      apellido: 'Pérez',
      telefono: '1122334455',
      email: 'sofia@mail.com',
      primeraVez: false,
    });
    post.flush({
      estado: 'PENDIENTE',
      email: 'sofia@mail.com',
      servicio: 'Clase de Pilates',
      profesional: 'Lucía Ferreyra',
      fecha: hoyEnEstudio(),
      hora: '10:00',
      horaFin: '10:50',
      venceEn: '2026-12-01T09:00:00.000Z',
    });
    await f.whenStable();

    expect(el(f).textContent).toContain('Revisá tu correo');
    expect(el(f).textContent).toContain('sofia@mail.com');
    expect(el(f).textContent).toContain('martes 1/12, 06:00 hs');
    // Ya no está el botón para volver a enviarla.
    expect(el(f).querySelector('button[type=submit]')).toBeNull();
  });

  it('muestra el error si la clase se completó mientras tanto', async () => {
    const f = await setup();
    boton(f, 'Pilates').click();
    await f.whenStable();
    boton(f, 'Conocer días y horarios disponibles').click();
    await f.whenStable();
    http.expectOne((r) => r.url === '/api/public/clases').flush([clase(102, '10:00', 1)]);
    await f.whenStable();
    boton(f, '10:00').click();
    await f.whenStable();
    boton(f, 'Continuar').click();
    await f.whenStable();

    escribir(f, 'f-nombre', 'Sofía');
    escribir(f, 'f-apellido', 'Pérez');
    escribir(f, 'f-tel', '1122334455');
    escribir(f, 'f-email', 'sofia@mail.com');
    el(f).querySelector('form')!.dispatchEvent(new Event('submit'));
    await f.whenStable();
    http
      .expectOne('/api/public/reservas')
      .flush({ message: 'La clase está completa' }, { status: 409, statusText: 'Conflict' });
    await f.whenStable();

    expect(el(f).querySelector('[role=alert]')!.textContent).toContain('La clase está completa');

    // Al volver a elegir horario se conserva lo escrito.
    boton(f, '← Cambiar horario').click();
    await f.whenStable();
    http.expectOne((r) => r.url === '/api/public/clases').flush([clase(103, '11:00', 3)]);
    await f.whenStable();
    boton(f, '11:00').click();
    await f.whenStable();
    boton(f, 'Continuar').click();
    await f.whenStable();
    expect(el(f).querySelector<HTMLInputElement>('#f-email')!.value).toBe('sofia@mail.com');
  });

  describe('turnos', () => {
    // Martes a lunes: el domingo 6 no tiene lugar y no se muestra.
    const FECHAS = [1, 2, 3, 4, 5, 6, 7].map((d) => `2026-12-0${d}`);
    const DISPONIBLES: TurnosDisponibles = {
      duracionMin: 60,
      profesionales: [
        { id: 6, nombre: 'Paula Herrera' },
        { id: 7, nombre: 'Camila Ríos' },
      ],
      dias: FECHAS.map((fecha, i) => ({
        fecha,
        horarios:
          i === 1
            ? [
                { hora: '10:30', profesionalIds: [7, 6] },
                { hora: '15:00', profesionalIds: [7] },
              ]
            : i === 6
              ? [{ hora: '09:00', profesionalIds: [6] }]
              : [],
      })),
    };
    const resumen = (f: { nativeElement: HTMLElement }) =>
      el(f).querySelector('aside[aria-label="Resumen de la reserva"]')!.textContent!;

    async function pasoTurno(disponibles = DISPONIBLES) {
      const f = await setup();
      boton(f, 'Spa & masajes').click();
      await f.whenStable();
      boton(f, 'Agendar servicio').click();
      await f.whenStable();
      http.expectOne('/api/public/turnos?servicioId=2').flush(disponibles);
      await f.whenStable();
      return f;
    }

    async function completarYEnviar(f: Awaited<ReturnType<typeof setup>>) {
      boton(f, 'Continuar').click();
      await f.whenStable();
      escribir(f, 'f-nombre', 'Sofía');
      escribir(f, 'f-apellido', 'Pérez');
      escribir(f, 'f-tel', '1122334455');
      escribir(f, 'f-email', 'sofia@mail.com');
      el(f).querySelector('form')!.dispatchEvent(new Event('submit'));
      await f.whenStable();
      return http.expectOne('/api/public/reservas/turnos');
    }

    it('reserva sin preferencia y muestra quién la atiende', async () => {
      const f = await pasoTurno();
      // Abre el primer día con lugar y no muestra el domingo vacío.
      expect(el(f).querySelector('#t-dia')!.textContent).toContain('Miércoles 2 de diciembre');
      expect(el(f).querySelector('[aria-label^="Domingo"]')).toBeNull();
      expect(el(f).textContent).toContain('Mañana');
      expect(el(f).textContent).toContain('Tarde');

      boton(f, '10:30').click();
      await f.whenStable();
      expect(resumen(f)).toContain('10:30 a 11:30 hs');
      expect(resumen(f)).toContain('Camila Ríos');

      const post = await completarYEnviar(f);
      expect(post.request.body).toEqual({
        servicioId: 2,
        profesionalId: null,
        fecha: '2026-12-02',
        hora: '10:30',
        nombre: 'Sofía',
        apellido: 'Pérez',
        telefono: '1122334455',
        email: 'sofia@mail.com',
        primeraVez: false,
      });
      // Mientras tanto Camila se ocupó: la atiende Paula.
      post.flush({
        estado: 'PENDIENTE',
        email: 'sofia@mail.com',
        profesional: 'Paula Herrera',
        venceEn: '2026-12-01T09:00:00.000Z',
      });
      await f.whenStable();
      expect(el(f).textContent).toContain('tu turno');
      expect(resumen(f)).toContain('Paula Herrera');
    });

    it('al elegir profesional conserva la hora solo si esa persona la tiene', async () => {
      const f = await pasoTurno();
      boton(f, '15:00').click();
      await f.whenStable();
      const paula = [...el(f).querySelectorAll('button')].find((b) =>
        b.textContent!.includes('Paula Herrera'),
      )!;
      expect(paula.textContent).toContain('Desde el mié 2/12, 10:30');
      paula.click();
      await f.whenStable();
      expect(boton(f, '15:00')).toBeUndefined();
      expect(boton(f, 'Elegí un horario').disabled).toBe(true);

      boton(f, '10:30').click();
      await f.whenStable();
      expect(resumen(f)).toContain('Paula Herrera');
      const post = await completarYEnviar(f);
      expect(post.request.body.profesionalId).toBe(6);
      post.flush(
        { message: 'Ese horario ya no está disponible. Elegí otro.' },
        { status: 409, statusText: 'Conflict' },
      );
      await f.whenStable();
      expect(el(f).querySelector('[role=alert]')!.textContent).toContain('ya no está disponible');

      // Al volver se piden de nuevo los horarios y el ocupado deja de estar elegido.
      boton(f, '← Cambiar horario').click();
      await f.whenStable();
      http.expectOne('/api/public/turnos?servicioId=2').flush({
        ...DISPONIBLES,
        dias: DISPONIBLES.dias.map((d, i) => (i === 1 ? { ...d, horarios: [] } : d)),
      });
      await f.whenStable();
      expect(boton(f, 'Elegí un horario').disabled).toBe(true);
      expect(el(f).textContent).toContain('Paula Herrera no tiene horarios libres este día.');
      boton(f, 'Ver el próximo libre: lun 7/12, 09:00').click();
      await f.whenStable();
      expect(boton(f, '09:00')).toBeDefined();
    });

    it('avisa si no queda ningún horario', async () => {
      const f = await pasoTurno({
        ...DISPONIBLES,
        dias: FECHAS.map((fecha) => ({ fecha, horarios: [] })),
      });
      expect(el(f).textContent).toContain('No hay horarios libres por ahora');
    });
  });

  it('abre y cierra el detalle del servicio', async () => {
    const f = await setup();
    boton(f, 'Pilates').click();
    await f.whenStable();
    boton(f, 'más información').click();
    await f.whenStable();
    const dialogo = el(f).querySelector('[role=dialog]')!;
    expect(dialogo.textContent).toContain('Clases para todos los niveles.');
    // La clase de Pilates muestra el precio de la clase suelta y los planes.
    expect(dialogo.textContent).toContain('Clase suelta');
    const planes = [...dialogo.querySelectorAll('[aria-label="Planes mensuales"] li')].map((li) =>
      [...li.children].map((c) => c.textContent!.replace(/\s+/g, ' ').trim()),
    );
    expect(planes).toEqual([
      ['1 clase por semana', '$ 30.000 en efectivo · $ 33.000 por transferencia'],
      ['2 clases por semana', '$ 52.000 por transferencia'],
    ]);
    expect(document.activeElement?.getAttribute('aria-label')).toBe('Cerrar');

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    await f.whenStable();
    expect(el(f).querySelector('[role=dialog]')).toBeNull();
  });
});
