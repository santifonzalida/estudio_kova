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
        title: `Dashboard · ${ESTUDIO.nombre}`,
        loadComponent: () =>
          import('./features/admin/dashboard/dashboard').then((m) => m.Dashboard),
      },
      {
        path: 'calendario',
        canActivate: [permissionsGuard('clases.read')],
        title: `Calendario · ${ESTUDIO.nombre}`,
        loadComponent: () =>
          import('./features/admin/calendario/calendario').then((m) => m.Calendario),
      },
      {
        path: 'alumnos',
        canActivate: [permissionsGuard('clientes.read')],
        title: `Alumnos · ${ESTUDIO.nombre}`,
        loadComponent: () => import('./features/admin/alumnos/alumnos').then((m) => m.Alumnos),
      },
      {
        path: 'servicios',
        canActivate: [permissionsGuard('servicios.read')],
        title: `Servicios · ${ESTUDIO.nombre}`,
        loadComponent: () =>
          import('./features/admin/servicios/servicios').then((m) => m.Servicios),
      },
      {
        path: 'profesionales',
        canActivate: [permissionsGuard('profesionales.read')],
        title: `Profesionales · ${ESTUDIO.nombre}`,
        loadComponent: () =>
          import('./features/admin/profesionales/profesionales').then((m) => m.Profesionales),
      },
      {
        path: 'configuracion',
        title: `Configuración · ${ESTUDIO.nombre}`,
        loadComponent: () =>
          import('./features/admin/configuracion/configuracion').then((m) => m.Configuracion),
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
