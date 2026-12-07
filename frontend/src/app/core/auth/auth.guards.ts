import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from './auth.service';

/** Solo usuarios logueados. Si no, al login recordando a dónde quería ir. */
export const authGuard: CanActivateFn = (_route, state) => {
  const auth = inject(AuthService);
  if (auth.isAuthenticated()) return true;
  return inject(Router).createUrlTree(['/login'], {
    queryParams: { returnUrl: state.url },
  });
};

/** Solo usuarios NO logueados (login, registro). Si ya hay sesión, al inicio. */
export const guestGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  return auth.isAuthenticated() ? inject(Router).createUrlTree(['/']) : true;
};

/**
 * Exige todos los permisos indicados. Usar junto con authGuard.
 * Es solo UX: la protección real la hace el backend.
 */
export const permissionsGuard =
  (...permissions: string[]): CanActivateFn =>
  () =>
    inject(AuthService).hasPermissions(...permissions) || inject(Router).createUrlTree(['/']);
