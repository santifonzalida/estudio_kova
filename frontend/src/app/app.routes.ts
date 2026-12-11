import { Routes } from '@angular/router';
import { authGuard, guestGuard, permissionsGuard } from './core/auth/auth.guards';
import { ESTUDIO } from './core/estudio';

export const routes: Routes = [
  // ---------- Sitio público ----------
  {
    path: '',
    pathMatch: 'full',
    title: ESTUDIO.titulo,
    loadComponent: () => import('./features/landing/landing').then((m) => m.Landing),
  },
  {
    path: 'reserva/confirmar',
    title: `Confirmar reserva · ${ESTUDIO.nombre}`,
    loadComponent: () =>
      import('./features/reserva/confirmar-reserva').then((m) => m.ConfirmarReserva),
  },
  {
    path: 'reserva/cancelar',
    title: `Cancelar reserva · ${ESTUDIO.nombre}`,
    loadComponent: () =>
      import('./features/reserva/cancelar-reserva').then((m) => m.CancelarReserva),
  },

  // ---------- Panel de administración ----------
  {
    path: 'admin/login',
    canActivate: [guestGuard],
    title: `Iniciar sesión · ${ESTUDIO.nombre}`,
    loadComponent: () => import('./features/auth/login/login').then((m) => m.Login),
  },
  {
    path: 'admin',
    canActivate: [authGuard],
    loadComponent: () => import('./layout/shell').then((m) => m.Shell),
    children: [
      {
        path: '',
        title: `Panel · ${ESTUDIO.nombre}`,
        loadComponent: () => import('./features/home/home').then((m) => m.Home),
      },
      {
        path: 'usuarios',
        canActivate: [permissionsGuard('users.read')],
        title: `Usuarios · ${ESTUDIO.nombre}`,
        loadComponent: () => import('./features/users/users').then((m) => m.Users),
      },
    ],
  },
  { path: 'login', redirectTo: 'admin/login' },
  { path: '**', redirectTo: '' },
];
