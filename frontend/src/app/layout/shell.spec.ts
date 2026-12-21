import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AuthService } from '../core/auth/auth.service';
import { session, TEST_USER } from '../core/auth/testing';
import { Shell } from './shell';

describe('Shell', () => {
  function menu(permissions: string[]) {
    TestBed.configureTestingModule({
      imports: [Shell],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    const http = TestBed.inject(HttpTestingController);
    TestBed.inject(AuthService).login({ email: 'a', password: 'b' }).subscribe();
    http.expectOne('/api/auth/login').flush(session('t', { ...TEST_USER, permissions }));
    const fixture = TestBed.createComponent(Shell);
    fixture.detectChanges();
    const nav = fixture.nativeElement.querySelector('nav') as HTMLElement;
    return [...nav.querySelectorAll('h2, a')].map((e) => e.textContent!.trim());
  }

  const COMUNES = ['clientes.read', 'clientes.write', 'servicios.read', 'profesionales.read'];

  it('el área Pilates ve su sección, Clientes y Configuración', () => {
    expect(menu(['clases.read', 'clases.write', ...COMUNES])).toEqual([
      'Pilates',
      'Resumen',
      'Calendario de clases',
      'Alumnos',
      'General',
      'Clientes',
      'Configuración',
    ]);
  });

  it('el área Turnos ve su sección, Clientes y Configuración', () => {
    expect(menu(['turnos.read', 'turnos.write', ...COMUNES])).toEqual([
      'Turnos',
      'Resumen',
      'Agenda',
      'General',
      'Clientes',
      'Configuración',
    ]);
  });

  it('Administración ve todo', () => {
    expect(
      menu([
        'clases.read',
        'turnos.read',
        ...COMUNES,
        'servicios.write',
        'profesionales.write',
        'users.read',
        'configuracion.read',
      ]),
    ).toEqual([
      'Pilates',
      'Resumen',
      'Calendario de clases',
      'Alumnos',
      'Turnos',
      'Resumen',
      'Agenda',
      'General',
      'Clientes',
      'Servicios',
      'Profesionales',
      'Usuarios',
      'Configuración',
    ]);
  });
});
