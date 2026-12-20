import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { AuthService } from '../../../core/auth/auth.service';
import { session, TEST_USER } from '../../../core/auth/testing';
import { escribir, texto } from '../../admin/testing';
import { CambiarPassword } from './cambiar-password';

describe('CambiarPassword', () => {
  let http: HttpTestingController;

  function setup(debeCambiarPassword: boolean, permissions = ['turnos.read']) {
    TestBed.configureTestingModule({
      imports: [CambiarPassword],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    const auth = TestBed.inject(AuthService);
    auth.login({ email: 'a', password: 'b' }).subscribe();
    http
      .expectOne('/api/auth/login')
      .flush(session('t1', { ...TEST_USER, permissions, debeCambiarPassword }));
    const fixture = TestBed.createComponent(CambiarPassword);
    fixture.detectChanges();
    return { fixture, auth };
  }

  const enviar = (f: ReturnType<typeof setup>['fixture']) =>
    f.nativeElement.querySelector('form').dispatchEvent(new Event('submit'));

  afterEach(() => http.verify());

  it('la primera vez explica por qué y, al guardar, lleva al inicio del área', async () => {
    const { fixture } = setup(true);
    const navegar = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    await fixture.whenStable();
    expect(texto(fixture)).toContain('Es tu primera vez en el panel');
    expect(texto(fixture)).toContain('Contraseña que te dieron');

    escribir(fixture, '#cp-actual', 'inicial-123');
    escribir(fixture, '#cp-nueva', 'mi-clave-456');
    escribir(fixture, '#cp-repetir', 'mi-clave-456');
    enviar(fixture);
    const req = http.expectOne({ method: 'POST', url: '/api/auth/cambiar-password' });
    expect(req.request.body).toEqual({ actual: 'inicial-123', nueva: 'mi-clave-456' });
    req.flush(session('t2', { ...TEST_USER, permissions: ['turnos.read'] }));
    expect(navegar).toHaveBeenCalledWith('/admin/turnos');
  });

  it('valida largo y que coincidan antes de enviar', async () => {
    const { fixture } = setup(false);
    escribir(fixture, '#cp-actual', 'vieja');
    escribir(fixture, '#cp-nueva', 'corta');
    escribir(fixture, '#cp-repetir', 'corta');
    enviar(fixture);
    await fixture.whenStable();
    expect(texto(fixture)).toContain('al menos 8 caracteres');

    escribir(fixture, '#cp-nueva', 'mi-clave-456');
    escribir(fixture, '#cp-repetir', 'otra-clave-789');
    enviar(fixture);
    await fixture.whenStable();
    expect(texto(fixture)).toContain('no coinciden');
    http.expectNone('/api/auth/cambiar-password');
  });

  it('muestra si la actual no es correcta, sin cerrar la sesión', async () => {
    const { fixture, auth } = setup(false);
    escribir(fixture, '#cp-actual', 'otra');
    escribir(fixture, '#cp-nueva', 'mi-clave-456');
    escribir(fixture, '#cp-repetir', 'mi-clave-456');
    enviar(fixture);
    http
      .expectOne('/api/auth/cambiar-password')
      .flush(
        { message: 'La contraseña actual no es correcta' },
        { status: 400, statusText: 'Bad Request' },
      );
    await fixture.whenStable();
    expect(texto(fixture)).toContain('La contraseña actual no es correcta');
    expect(auth.isAuthenticated()).toBe(true);
  });

  it('cuando no es obligatorio, avisa y se queda', async () => {
    const { fixture } = setup(false);
    escribir(fixture, '#cp-actual', 'vieja-clave');
    escribir(fixture, '#cp-nueva', 'mi-clave-456');
    escribir(fixture, '#cp-repetir', 'mi-clave-456');
    enviar(fixture);
    http.expectOne('/api/auth/cambiar-password').flush(session('t2'));
    await fixture.whenStable();
    expect(texto(fixture)).toContain('Listo, cambiamos tu contraseña.');
  });
});
