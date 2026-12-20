import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import {
  ActivatedRouteSnapshot,
  CanActivateFn,
  provideRouter,
  Router,
  RouterStateSnapshot,
  UrlTree,
} from '@angular/router';
import { authGuard, guestGuard, inicioGuard, permissionsGuard } from './auth.guards';
import { AuthService } from './auth.service';
import { session, TEST_USER } from './testing';

describe('auth guards', () => {
  let router: Router;
  let http: HttpTestingController;

  const run = (guard: CanActivateFn, url = '/admin/usuarios') =>
    TestBed.runInInjectionContext(() =>
      guard({} as ActivatedRouteSnapshot, { url } as RouterStateSnapshot),
    ) as Promise<boolean | UrlTree> | boolean | UrlTree;

  const login = (extra: Partial<typeof TEST_USER> = {}) => {
    TestBed.inject(AuthService).login({ email: 'a', password: 'b' }).subscribe();
    http.expectOne('/api/auth/login').flush(session('token-1', { ...TEST_USER, ...extra }));
  };

  /** Ejecuta un guard async respondiendo al intento de recuperar la sesión. */
  async function runSinCookie(guard: CanActivateFn) {
    const result = run(guard);
    http.expectOne('/api/auth/refresh').flush(null, { status: 401, statusText: 'Unauthorized' });
    return result;
  }

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    router = TestBed.inject(Router);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  describe('authGuard', () => {
    it('sin sesión redirige al login del panel con returnUrl', async () => {
      const result = (await runSinCookie(authGuard)) as UrlTree;
      expect(router.serializeUrl(result)).toBe('/admin/login?returnUrl=%2Fadmin%2Fusuarios');
    });

    it('recupera la sesión desde la cookie antes de decidir', async () => {
      const result = run(authGuard);
      http.expectOne('/api/auth/refresh').flush(session());
      expect(await result).toBe(true);
    });

    it('con sesión deja pasar sin consultar el refresh', async () => {
      login();
      expect(await run(authGuard)).toBe(true);
    });

    it('con la contraseña puesta por un administrador, manda a Configuración a cambiarla', async () => {
      login({ debeCambiarPassword: true });
      const result = (await run(authGuard)) as UrlTree;
      expect(router.serializeUrl(result)).toBe('/admin/configuracion');
      expect(await run(authGuard, '/admin/configuracion')).toBe(true);
    });
  });

  describe('inicioGuard', () => {
    const inicio = () => router.serializeUrl(run(inicioGuard) as UrlTree);

    it('lleva a la primera pantalla del área', () => {
      login({ permissions: ['clases.read', 'turnos.read', 'clientes.read'] });
      expect(inicio()).toBe('/admin/pilates');
    });

    it('al área Turnos, a su resumen', () => {
      login({ permissions: ['turnos.read', 'clientes.read'] });
      expect(inicio()).toBe('/admin/turnos');
    });

    it('sin área, a Clientes', () => {
      login({ permissions: ['clientes.read'] });
      expect(inicio()).toBe('/admin/clientes');
    });
  });

  describe('guestGuard', () => {
    it('sin sesión deja pasar', async () => {
      expect(await runSinCookie(guestGuard)).toBe(true);
    });

    it('con sesión redirige al panel', async () => {
      login();
      expect(router.serializeUrl((await run(guestGuard)) as UrlTree)).toBe('/admin');
    });
  });

  describe('permissionsGuard', () => {
    it('deja pasar si tiene todos los permisos', () => {
      login();
      expect(run(permissionsGuard('users.read'))).toBe(true);
    });

    it('redirige al panel si le falta alguno', () => {
      login();
      const result = run(permissionsGuard('users.read', 'users.write')) as UrlTree;
      expect(router.serializeUrl(result)).toBe('/admin');
    });
  });
});
