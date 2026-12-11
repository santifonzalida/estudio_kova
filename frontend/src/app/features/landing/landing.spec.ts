import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { hoyEnEstudio } from '../../core/formato';
import { Categoria, ClaseDisponible, Servicio } from '../reserva/reserva.models';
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
};
const masaje: Servicio = {
  ...pilates,
  id: 2,
  categoriaId: 11,
  categoria: 'Spa & masajes',
  nombre: 'Masaje relajante',
  tipo: 'TURNO',
  precioEfectivo: null,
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

  it('muestra el catálogo con Pilates abierto y precio o "a consultar"', async () => {
    const f = await setup();
    const texto = el(f).textContent!;
    expect(texto).toContain('Clase de Pilates');
    expect(texto).toContain('Conocer días y horarios disponibles');
    expect(texto).toContain('Lucía Ferreyra');
    // Spa está cerrado por defecto: su servicio no se ve.
    expect(texto).not.toContain('Masaje relajante');

    boton(f, 'Spa & masajes').click();
    await f.whenStable();
    expect(el(f).textContent).toContain('Masaje relajante');
    expect(el(f).textContent).toContain('Precio a consultar');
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
    expect(boton(f, 'Continuar').disabled).toBe(true);

    boton(f, '10:00').click();
    await f.whenStable();
    expect(el(f).querySelector('aside[aria-label="Resumen de la reserva"]')!.textContent).toContain(
      '10:00 hs',
    );
    boton(f, 'Continuar').click();
    await f.whenStable();

    // Enviar vacío marca los errores y no llama a la API.
    const enviar = boton(f, 'Reservar como invitado');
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
    expect(el(f).textContent).not.toContain('Reservar como invitado');
  });

  it('muestra el error si la clase se completó mientras tanto', async () => {
    const f = await setup();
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

  it('para un turno de estética muestra que el paso está pendiente', async () => {
    const f = await setup();
    boton(f, 'Spa & masajes').click();
    await f.whenStable();
    boton(f, 'Agendar servicio').click();
    await f.whenStable();
    http.expectNone((r) => r.url === '/api/public/clases');
    expect(el(f).textContent).toContain('Todavía no se pueden reservar turnos de estética');
  });

  it('abre y cierra el detalle del servicio', async () => {
    const f = await setup();
    boton(f, 'más información').click();
    await f.whenStable();
    const dialogo = el(f).querySelector('[role=dialog]')!;
    expect(dialogo.textContent).toContain('Clases para todos los niveles.');
    expect(document.activeElement?.getAttribute('aria-label')).toBe('Cerrar');

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    await f.whenStable();
    expect(el(f).querySelector('[role=dialog]')).toBeNull();
  });
});
