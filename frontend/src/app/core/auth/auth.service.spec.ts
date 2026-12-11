import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { AuthService } from './auth.service';
import { session, TEST_USER } from './testing';

describe('AuthService', () => {
  let auth: AuthService;
  let http: HttpTestingController;
  let router: Router;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    auth = TestBed.inject(AuthService);
    http = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
    vi.spyOn(router, 'navigate').mockResolvedValue(true);
    vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
  });

  afterEach(() => http.verify());

  it('arranca sin sesión', () => {
    expect(auth.isAuthenticated()).toBe(false);
    expect(auth.accessToken()).toBeNull();
  });

  it('login guarda el usuario y el access token', () => {
    let result: unknown;
    auth.login({ email: 'ana@mail.com', password: 'x' }).subscribe((u) => (result = u));

    const req = http.expectOne('/api/auth/login');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ email: 'ana@mail.com', password: 'x' });
    req.flush(session());

    expect(result).toEqual(TEST_USER);
    expect(auth.user()).toEqual(TEST_USER);
    expect(auth.accessToken()).toBe('token-1');
    expect(auth.isAuthenticated()).toBe(true);
  });

  it('refresh concurrentes hacen una sola request', () => {
    const results: string[] = [];
    auth.refresh().subscribe((s) => results.push(s.accessToken));
    auth.refresh().subscribe((s) => results.push(s.accessToken));

    http.expectOne('/api/auth/refresh').flush(session('nuevo'));

    expect(results).toEqual(['nuevo', 'nuevo']);
    expect(auth.accessToken()).toBe('nuevo');
  });

  it('después de terminar, un nuevo refresh hace otra request', () => {
    auth.refresh().subscribe();
    http.expectOne('/api/auth/refresh').flush(session('a'));
    auth.refresh().subscribe();
    http.expectOne('/api/auth/refresh').flush(session('b'));

    expect(auth.accessToken()).toBe('b');
  });

  it('si el refresh falla, limpia la sesión', () => {
    auth.login({ email: 'a', password: 'b' }).subscribe();
    http.expectOne('/api/auth/login').flush(session());

    auth.refresh().subscribe({ error: () => undefined });
    http.expectOne('/api/auth/refresh').flush(null, { status: 401, statusText: 'Unauthorized' });

    expect(auth.isAuthenticated()).toBe(false);
  });

  it('restoreSession devuelve null si no hay sesión, sin fallar', async () => {
    const promise = auth.restoreSession();
    http.expectOne('/api/auth/refresh').flush(null, { status: 401, statusText: 'Unauthorized' });

    await expect(promise).resolves.toBeNull();
  });

  it('restoreSession recupera el usuario si hay cookie', async () => {
    const promise = auth.restoreSession();
    http.expectOne('/api/auth/refresh').flush(session());

    await expect(promise).resolves.toEqual(TEST_USER);
    expect(auth.isAuthenticated()).toBe(true);
  });

  it('logout limpia la sesión y va al login, aunque el server falle', () => {
    auth.login({ email: 'a', password: 'b' }).subscribe();
    http.expectOne('/api/auth/login').flush(session());

    auth.logout().subscribe();
    http.expectOne('/api/auth/logout').flush(null, { status: 500, statusText: 'Error' });

    expect(auth.isAuthenticated()).toBe(false);
    expect(router.navigateByUrl).toHaveBeenCalledWith('/admin/login');
  });

  it('ensureSession consulta el refresh una sola vez', async () => {
    const primera = auth.ensureSession();
    http.expectOne('/api/auth/refresh').flush(null, { status: 401, statusText: 'Unauthorized' });
    await primera;

    await auth.ensureSession();
    http.expectNone('/api/auth/refresh');
    expect(auth.isAuthenticated()).toBe(false);
  });

  it('hasRole y hasPermissions', () => {
    expect(auth.hasPermissions('users.read')).toBe(false);

    auth.login({ email: 'a', password: 'b' }).subscribe();
    http.expectOne('/api/auth/login').flush(session());

    expect(auth.hasRole('ADMIN', 'USER')).toBe(true);
    expect(auth.hasRole('ADMIN')).toBe(false);
    expect(auth.hasPermissions('users.read')).toBe(true);
    expect(auth.hasPermissions('users.read', 'users.write')).toBe(false);
  });
});
