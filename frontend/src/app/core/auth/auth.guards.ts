import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { ADMIN_HOME, AuthService, LOGIN_URL } from './auth.service';

/** Solo usuarios logueados. Si no, al login recordando a dónde quería ir. */
export const authGuard: CanActivateFn = async (_route, state) => {
  const auth = inject(AuthService);
  const router = inject(Router);
  await auth.ensureSession();
  if (auth.isAuthenticated()) return true;
  return router.createUrlTree([LOGIN_URL], {
    queryParams: { returnUrl: state.url },
  });
};

/** Solo usuarios NO logueados (login). Si ya hay sesión, al panel. */
export const guestGuard: CanActivateFn = async () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  await auth.ensureSession();
  return auth.isAuthenticated() ? router.createUrlTree([ADMIN_HOME]) : true;
};

/**
 * Exige todos los permisos indicados. Usar junto con authGuard.
 * Es solo UX: la protección real la hace el backend.
 */
export const permissionsGuard =
  (...permissions: string[]): CanActivateFn =>
  () =>
    inject(AuthService).hasPermissions(...permissions) ||
    inject(Router).createUrlTree([ADMIN_HOME]);
