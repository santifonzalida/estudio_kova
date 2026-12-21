import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Type } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { hoyEnEstudio } from '../../core/formato';
import {
  ClaseDetalle,
  ClaseResumen,
  ProfesionalAdmin,
  ReservaAdmin,
  ServicioAdmin,
} from './admin.models';

export function montar<T>(componente: Type<T>): {
  fixture: ComponentFixture<T>;
  http: HttpTestingController;
} {
  TestBed.configureTestingModule({
    imports: [componente],
    providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
  });
  const http = TestBed.inject(HttpTestingController);
  const fixture = TestBed.createComponent(componente);
  return { fixture, http };
}

export const texto = (f: ComponentFixture<unknown>) =>
  (f.nativeElement as HTMLElement).textContent ?? '';

export function boton(f: ComponentFixture<unknown>, inicio: string): HTMLButtonElement {
  const b = [...(f.nativeElement as HTMLElement).querySelectorAll('button')].find((x) =>
    x.textContent!.trim().startsWith(inicio),
  );
  if (!b) throw new Error(`No hay botón "${inicio}"`);
  return b;
}

export function escribir(f: ComponentFixture<unknown>, selector: string, valor: string): void {
  const el = (f.nativeElement as HTMLElement).querySelector<HTMLInputElement>(selector)!;
  el.value = valor;
  el.dispatchEvent(new Event('input'));
  el.dispatchEvent(new Event('change'));
}

export const SERVICIOS: ServicioAdmin[] = [
  {
    id: 1,
    nombre: 'Clase de Pilates',
    tipo: 'CLASE',
    activo: true,
    duracionMin: 50,
    precioEfectivo: null,
    precioTransferencia: null,
    descripcion: '',
    descripcionLarga: '',
    incluye: null,
    indicaciones: null,
    margenMin: 0,
    anticipacionMinHoras: 2,
    categoria: { id: 1, nombre: 'Pilates' },
    profesionales: [{ id: 5, nombre: 'Lucía Ferreyra' }],
  },
  {
    id: 2,
    nombre: 'Masaje relajante',
    tipo: 'TURNO',
    activo: true,
    duracionMin: 60,
    precioEfectivo: null,
    precioTransferencia: null,
    descripcion: '',
    descripcionLarga: '',
    incluye: null,
    indicaciones: null,
    margenMin: 0,
    anticipacionMinHoras: 2,
    categoria: { id: 2, nombre: 'Spa & masajes' },
    profesionales: [],
  },
];

export const PROFESIONAL: ProfesionalAdmin = {
  id: 5,
  nombre: 'Lucía Ferreyra',
  especialidad: 'Instructora de pilates',
  email: 'lucia@mail.com',
  telefono: null,
  activo: true,
  mostrarEnSitio: true,
  orden: 0,
  servicios: [{ id: 1, nombre: 'Clase de Pilates' }],
  clasesSemana: 12,
  alumnos: 54,
};

export function clase(extra: Partial<ClaseResumen> = {}): ClaseResumen {
  const fecha = hoyEnEstudio();
  return {
    id: 100,
    servicioId: 1,
    servicio: 'Clase de Pilates',
    profesional: { id: 5, nombre: 'Lucía Ferreyra' },
    inicio: new Date(Date.now() + 86_400_000).toISOString(),
    fin: new Date(Date.now() + 86_400_000 + 3_000_000).toISOString(),
    fecha,
    hora: '11:00',
    duracionMin: 50,
    cupo: 6,
    ocupados: 2,
    libres: 4,
    sala: null,
    estado: 'ACTIVA',
    serieId: null,
    ...extra,
  };
}

export function detalle(extra: Partial<ClaseDetalle> = {}): ClaseDetalle {
  return {
    ...clase(),
    confirmados: 1,
    pendientes: 1,
    reservas: [
      {
        id: 'r1',
        estado: 'CONFIRMADA',
        primeraVez: false,
        venceEn: new Date().toISOString(),
        fija: true,
        cliente: {
          id: 'c1',
          nombre: 'Ana',
          apellido: 'Bravo',
          email: 'ana@mail.com',
          telefono: '1122334455',
        },
      },
      {
        id: 'r2',
        estado: 'PENDIENTE',
        primeraVez: true,
        venceEn: new Date(Date.now() + 3_600_000).toISOString(),
        fija: false,
        cliente: {
          id: 'c2',
          nombre: 'Sofía',
          apellido: 'Méndez',
          email: 'sofia@mail.com',
          telefono: '1122334455',
        },
      },
    ],
    ...extra,
  };
}

export function pendiente(extra: Partial<ReservaAdmin> = {}): ReservaAdmin {
  return {
    id: 'r2',
    inicio: new Date(Date.now() + 86_400_000).toISOString(),
    estado: 'PENDIENTE',
    primeraVez: true,
    venceEn: new Date(Date.now() + 3_600_000).toISOString(),
    createdAt: new Date(Date.now() - 20 * 60_000).toISOString(),
    confirmadaEn: null,
    profesionalId: 5,
    cliente: {
      id: 'c2',
      nombre: 'Sofía',
      apellido: 'Méndez',
      email: 'sofia@mail.com',
      telefono: '1122334455',
    },
    clase: {
      id: 100,
      servicio: 'Clase de Pilates',
      profesional: 'Lucía Ferreyra',
      fecha: hoyEnEstudio(),
      hora: '11:00',
      horaFin: '11:50',
    },
    ...extra,
  };
}

/** Turno de masaje, para el calendario y el dashboard. */
export function turno(extra: Partial<ReservaAdmin> = {}): ReservaAdmin {
  return {
    ...pendiente(),
    id: 't1',
    estado: 'CONFIRMADA',
    profesionalId: 7,
    clase: {
      id: null,
      servicio: 'Masaje relajante',
      profesional: 'Paula Herrera',
      fecha: hoyEnEstudio(),
      hora: '10:00',
      horaFin: '11:00',
    },
    ...extra,
  };
}
