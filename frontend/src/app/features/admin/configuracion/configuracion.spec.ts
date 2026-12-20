import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AuthService } from '../../../core/auth/auth.service';
import { session, TEST_USER } from '../../../core/auth/testing';
import { texto } from '../testing';
import { Configuracion } from './configuracion';

describe('Configuracion', () => {
  function setup(permissions: string[], debeCambiarPassword = false) {
    TestBed.configureTestingModule({
      imports: [Configuracion],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    const http = TestBed.inject(HttpTestingController);
    TestBed.inject(AuthService).login({ email: 'a', password: 'b' }).subscribe();
    http
      .expectOne('/api/auth/login')
      .flush(session('t', { ...TEST_USER, permissions, debeCambiarPassword }));
    const fixture = TestBed.createComponent(Configuracion);
    fixture.detectChanges();
    return texto(fixture);
  }

  it('Administración ve los datos del estudio y el cambio de contraseña', () => {
    const t = setup(['configuracion.read']);
    expect(t).toContain('Datos del estudio');
    expect(t).toContain('Cambiar contraseña');
  });

  it('un área ve solo el cambio de contraseña', () => {
    const t = setup(['turnos.read']);
    expect(t).not.toContain('Datos del estudio');
    expect(t).toContain('Cambiar contraseña');
  });

  it('mientras tiene que cambiar la contraseña, solo ve eso', () => {
    const t = setup(['configuracion.read'], true);
    expect(t).not.toContain('Datos del estudio');
    expect(t).toContain('Es tu primera vez en el panel');
  });
});
