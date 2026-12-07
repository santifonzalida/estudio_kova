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
import { authGuard, guestGuard, permissionsGuard } from './auth.guards';
import { AuthService } from './auth.service';
import { session } from './testing';

describe('auth guards', () => {
  let router: Router;

  const run = (guard: CanActivateFn, url = '/usuarios') =>
    TestBed.runInInjectionContext(() =>
      guard({} as ActivatedRouteSnapshot, { url } as RouterStateSnapshot),
    );

  const login = () => {
    TestBed.inject(AuthService).login({ email: 'a', password: 'b' }).subscribe();
    TestBed.inject(HttpTestingController).expectOne('/api/auth/login').flush(session());
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    router = TestBed.inject(Router);
  });

  describe('authGuard', () => {
    it('sin sesión redirige al login con returnUrl', () => {
      const result = run(authGuard) as UrlTree;
      expect(router.serializeUrl(result)).toBe('/login?returnUrl=%2Fusuarios');
    });

    it('con sesión deja pasar', () => {
      login();
      expect(run(authGuard)).toBe(true);
    });
  });

  describe('guestGuard', () => {
    it('sin sesión deja pasar', () => {
      expect(run(guestGuard)).toBe(true);
    });

    it('con sesión redirige al inicio', () => {
      login();
      expect(router.serializeUrl(run(guestGuard) as UrlTree)).toBe('/');
    });
  });

  describe('permissionsGuard', () => {
    it('deja pasar si tiene todos los permisos', () => {
      login();
      expect(run(permissionsGuard('users.read'))).toBe(true);
    });

    it('redirige al inicio si le falta alguno', () => {
      login();
      const result = run(permissionsGuard('users.read', 'users.write')) as UrlTree;
      expect(router.serializeUrl(result)).toBe('/');
    });
  });
});
