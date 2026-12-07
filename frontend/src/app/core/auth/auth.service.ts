import { HttpClient } from '@angular/common/http';
import { computed, inject, Injectable, signal } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, finalize, firstValueFrom, map, Observable, of, shareReplay, tap } from 'rxjs';
import { LoginRequest, RegisterRequest, SessionResponse, UserProfile } from './auth.models';

export const AUTH_API = '/api/auth';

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

  login(credentials: LoginRequest): Observable<UserProfile> {
    return this.http
      .post<SessionResponse>(`${AUTH_API}/login`, credentials)
      .pipe(map((session) => this.setSession(session)));
  }

  register(data: RegisterRequest): Observable<UserProfile> {
    return this.http
      .post<SessionResponse>(`${AUTH_API}/register`, data)
      .pipe(map((session) => this.setSession(session)));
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

  /** Al iniciar la app: recupera la sesión si existe la cookie. Nunca falla. */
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
        void this.router.navigate(['/login']);
      }),
    );
  }

  /** La sesión venció y no se pudo renovar: limpiar y mandar al login. */
  handleSessionExpired(): void {
    const returnUrl = this.router.url;
    this.clearSession();
    void this.router.navigate(['/login'], {
      queryParams: returnUrl && returnUrl !== '/login' ? { returnUrl } : {},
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
