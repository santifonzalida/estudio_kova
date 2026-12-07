import {
  HttpErrorResponse,
  HttpInterceptorFn,
  HttpRequest,
  HttpStatusCode,
} from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, switchMap, throwError } from 'rxjs';
import { AUTH_API, AuthService } from './auth.service';

/** Endpoints que no llevan access token ni disparan un refresh ante un 401. */
const SKIP_URLS = ['login', 'register', 'refresh', 'logout'].map((p) => `${AUTH_API}/${p}`);

const withToken = (req: HttpRequest<unknown>, token: string | null) =>
  token ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : req;

/**
 * - Agrega `Authorization: Bearer` a las requests a /api.
 * - Si una responde 401 (access token vencido), renueva la sesión una vez
 *   y reintenta. Si la renovación falla, manda al login.
 */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  if (!req.url.startsWith('/api/') || SKIP_URLS.some((u) => req.url.startsWith(u))) {
    return next(req);
  }

  const auth = inject(AuthService);

  return next(withToken(req, auth.accessToken())).pipe(
    catchError((error: unknown) => {
      if (!(error instanceof HttpErrorResponse) || error.status !== HttpStatusCode.Unauthorized) {
        return throwError(() => error);
      }
      return auth.refresh().pipe(
        catchError(() => {
          auth.handleSessionExpired();
          return throwError(() => error);
        }),
        switchMap((session) => next(withToken(req, session.accessToken))),
      );
    }),
  );
};
