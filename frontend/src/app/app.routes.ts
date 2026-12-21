import { Routes } from '@angular/router';
import { authGuard, guestGuard, inicioGuard, permissionsGuard } from './core/auth/auth.guards';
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
      { path: '', pathMatch: 'full', canActivate: [inicioGuard], children: [] },
      // Pilates
      {
        path: 'pilates',
        canActivate: [permissionsGuard('clases.read')],
        title: `Resumen de Pilates · ${ESTUDIO.nombre}`,
        loadComponent: () =>
          import('./features/admin/resumen/resumen-pilates').then((m) => m.ResumenPilates),
      },
      {
        path: 'clases',
        canActivate: [permissionsGuard('clases.read')],
        title: `Calendario de clases · ${ESTUDIO.nombre}`,
        loadComponent: () =>
          import('./features/admin/calendario/calendario').then((m) => m.Calendario),
      },
      {
        path: 'alumnos',
        canActivate: [permissionsGuard('clases.read')],
        title: `Alumnos · ${ESTUDIO.nombre}`,
        loadComponent: () =>
          import('./features/admin/alumnos-pilates/alumnos-pilates').then((m) => m.AlumnosPilates),
      },

      // Turnos
      {
        path: 'turnos',
        canActivate: [permissionsGuard('turnos.read')],
        title: `Resumen de Turnos · ${ESTUDIO.nombre}`,
        loadComponent: () =>
          import('./features/admin/resumen/resumen-turnos').then((m) => m.ResumenTurnos),
      },
      {
        path: 'agenda',
        canActivate: [permissionsGuard('turnos.read')],
        title: `Agenda · ${ESTUDIO.nombre}`,
        loadComponent: () => import('./features/admin/agenda/agenda').then((m) => m.Agenda),
      },

      // General
      {
        path: 'clientes',
        canActivate: [permissionsGuard('clientes.read')],
        title: `Clientes · ${ESTUDIO.nombre}`,
        loadComponent: () => import('./features/admin/alumnos/alumnos').then((m) => m.Alumnos),
      },
      {
        path: 'servicios',
        canActivate: [permissionsGuard('servicios.write')],
        title: `Servicios · ${ESTUDIO.nombre}`,
        loadComponent: () =>
          import('./features/admin/servicios/servicios').then((m) => m.Servicios),
      },
      {
        path: 'profesionales',
        canActivate: [permissionsGuard('profesionales.write')],
        title: `Profesionales · ${ESTUDIO.nombre}`,
        loadComponent: () =>
          import('./features/admin/profesionales/profesionales').then((m) => m.Profesionales),
      },
      {
        path: 'usuarios',
        canActivate: [permissionsGuard('users.read')],
        title: `Usuarios · ${ESTUDIO.nombre}`,
        loadComponent: () => import('./features/admin/usuarios/usuarios').then((m) => m.Usuarios),
      },
      {
        // La ven todos: ahí se cambia la contraseña. Los datos del estudio, solo Administración.
        path: 'configuracion',
        title: `Configuración · ${ESTUDIO.nombre}`,
        loadComponent: () =>
          import('./features/admin/configuracion/configuracion').then((m) => m.Configuracion),
      },

      // Direcciones de antes de separar las áreas
      { path: 'calendario', redirectTo: 'clases' },
      { path: 'cambiar-contrasena', redirectTo: 'configuracion' },
    ],
  },
  { path: 'login', redirectTo: 'admin/login' },
  { path: '**', redirectTo: '' },
];
