import { HttpClient } from '@angular/common/http';
import { computed, inject, Injectable, signal } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, finalize, firstValueFrom, map, Observable, of, shareReplay, tap } from 'rxjs';
import { LoginRequest, SessionResponse, UserProfile } from './auth.models';

export const AUTH_API = '/api/auth';
export const LOGIN_URL = '/admin/login';
export const ADMIN_HOME = '/admin';
/** Configuración, donde está el cambio de contraseña. */
export const CAMBIAR_PASSWORD_URL = '/admin/configuracion';

/**
 * Estado de la sesión.
 * - El access token vive solo en memoria (nunca en localStorage).
 * - El refresh token está en una cookie httpOnly que maneja el navegador;
 *   este servicio nunca lo ve.
 */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);

  private readonly _user = signal<UserProfile | null>(null);
  private readonly _accessToken = signal<string | null>(null);
  /** Refresh en curso: se comparte para no pedir dos a la vez (el backend lo tomaría como reuso). */
  private refreshInFlight$: Observable<SessionResponse> | null = null;

  readonly user = this._user.asReadonly();
  readonly accessToken = this._accessToken.asReadonly();
  readonly isAuthenticated = computed(() => this._user() !== null);
  /** Ya se intentó recuperar la sesión desde la cookie (se hace una sola vez). */
  private sessionChecked = false;

  login(credentials: LoginRequest): Observable<UserProfile> {
    return this.http
      .post<SessionResponse>(`${AUTH_API}/login`, credentials)
      .pipe(map((session) => this.setSession(session)));
  }

  /** Cambia la contraseña propia; el backend cierra las otras sesiones y da una nueva. */
  cambiarPassword(actual: string, nueva: string): Observable<UserProfile> {
    return this.http
      .post<SessionResponse>(`${AUTH_API}/cambiar-password`, { actual, nueva })
      .pipe(map((session) => this.setSession(session)));
  }

  /** La primera pantalla del panel según el área: Pilates, Turnos o Clientes. */
  inicio(): string {
    if (this.hasPermissions('clases.read')) return '/admin/pilates';
    if (this.hasPermissions('turnos.read')) return '/admin/turnos';
    return '/admin/clientes';
  }

  refresh(): Observable<SessionResponse> {
    this.refreshInFlight$ ??= this.http.post<SessionResponse>(`${AUTH_API}/refresh`, {}).pipe(
      tap({
        next: (session) => this.setSession(session),
        error: () => this.clearSession(),
      }),
      finalize(() => (this.refreshInFlight$ = null)),
      shareReplay(1),
    );
    return this.refreshInFlight$;
  }

  /**
   * Antes de entrar al panel: si no hay sesión en memoria, intenta recuperarla
   * desde la cookie una sola vez (no se hace en la landing pública).
   */
  async ensureSession(): Promise<void> {
    if (this.isAuthenticated() || this.sessionChecked) return;
    this.sessionChecked = true;
    await this.restoreSession();
  }

  /** Recupera la sesión si existe la cookie. Nunca falla. */
  restoreSession(): Promise<UserProfile | null> {
    return firstValueFrom(
      this.refresh().pipe(
        map((session) => session.user),
        catchError(() => of(null)),
      ),
    );
  }

  logout(): Observable<void> {
    return this.http.post<void>(`${AUTH_API}/logout`, {}).pipe(
      catchError(() => of(undefined)),
      finalize(() => {
        this.clearSession();
        void this.router.navigateByUrl(LOGIN_URL);
      }),
    );
  }

  /** La sesión venció y no se pudo renovar: limpiar y mandar al login. */
  handleSessionExpired(): void {
    const returnUrl = this.router.url;
    this.clearSession();
    void this.router.navigate([LOGIN_URL], {
      queryParams: returnUrl && !returnUrl.startsWith(LOGIN_URL) ? { returnUrl } : {},
    });
  }

  hasRole(...roles: string[]): boolean {
    const user = this._user();
    return !!user && roles.some((r) => user.roles.includes(r));
  }

  hasPermissions(...permissions: string[]): boolean {
    const user = this._user();
    return !!user && permissions.every((p) => user.permissions.includes(p));
  }

  private setSession(session: SessionResponse): UserProfile {
    this._accessToken.set(session.accessToken);
    this._user.set(session.user);
    return session.user;
  }

  private clearSession(): void {
    this._accessToken.set(null);
    this._user.set(null);
  }
}
