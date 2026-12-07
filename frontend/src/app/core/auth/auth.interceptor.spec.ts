import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { authInterceptor } from './auth.interceptor';
import { AuthService } from './auth.service';
import { session } from './testing';

describe('authInterceptor', () => {
  let http: HttpClient;
  let backend: HttpTestingController;
  let auth: AuthService;

  const unauthorized = { status: 401, statusText: 'Unauthorized' };

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
        provideRouter([]),
      ],
    });
    http = TestBed.inject(HttpClient);
    backend = TestBed.inject(HttpTestingController);
    auth = TestBed.inject(AuthService);
    vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);

    // Sesión iniciada con token-1
    auth.login({ email: 'a', password: 'b' }).subscribe();
    backend.expectOne('/api/auth/login').flush(session('token-1'));
  });

  afterEach(() => backend.verify());

  it('agrega el access token a las requests a /api', () => {
    http.get('/api/users').subscribe();

    const req = backend.expectOne('/api/users');
    expect(req.request.headers.get('Authorization')).toBe('Bearer token-1');
    req.flush([]);
  });

  it('no agrega el token a requests fuera de /api', () => {
    http.get('https://otro-sitio.com/data').subscribe();

    const req = backend.expectOne('https://otro-sitio.com/data');
    expect(req.request.headers.has('Authorization')).toBe(false);
    req.flush({});
  });

  it('no agrega el token a login/refresh', () => {
    auth.refresh().subscribe();

    const req = backend.expectOne('/api/auth/refresh');
    expect(req.request.headers.has('Authorization')).toBe(false);
    req.flush(session('token-2'));
  });

  it('ante un 401 renueva la sesión y reintenta con el token nuevo', () => {
    let result: unknown;
    http.get('/api/users').subscribe((r) => (result = r));

    backend.expectOne('/api/users').flush(null, unauthorized);
    backend.expectOne('/api/auth/refresh').flush(session('token-2'));
    const retry = backend.expectOne('/api/users');
    expect(retry.request.headers.get('Authorization')).toBe('Bearer token-2');
    retry.flush(['ok']);

    expect(result).toEqual(['ok']);
  });

  it('varios 401 simultáneos comparten un solo refresh', () => {
    http.get('/api/a').subscribe();
    http.get('/api/b').subscribe();

    backend.expectOne('/api/a').flush(null, unauthorized);
    backend.expectOne('/api/b').flush(null, unauthorized);
    backend.expectOne('/api/auth/refresh').flush(session('token-2'));

    backend.expectOne('/api/a').flush({});
    backend.expectOne('/api/b').flush({});
  });

  it('si el refresh falla, cierra la sesión y propaga el 401', () => {
    const expired = vi.spyOn(auth, 'handleSessionExpired');
    let status: number | undefined;
    http.get('/api/users').subscribe({ error: (e) => (status = e.status) });

    backend.expectOne('/api/users').flush(null, unauthorized);
    backend.expectOne('/api/auth/refresh').flush(null, unauthorized);

    expect(expired).toHaveBeenCalled();
    expect(status).toBe(401);
    expect(auth.isAuthenticated()).toBe(false);
  });

  it('no intenta refrescar ante otros errores', () => {
    let status: number | undefined;
    http.get('/api/users').subscribe({ error: (e) => (status = e.status) });

    backend.expectOne('/api/users').flush(null, { status: 403, statusText: 'Forbidden' });

    expect(status).toBe(403);
    backend.expectNone('/api/auth/refresh');
  });

  it('un 401 en el login no dispara un refresh', () => {
    auth.login({ email: 'a', password: 'mala' }).subscribe({ error: () => undefined });

    backend.expectOne('/api/auth/login').flush(null, unauthorized);
    backend.expectNone('/api/auth/refresh');
  });
});
