import { Component, computed, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from '../core/auth/auth.service';
import { ESTUDIO } from '../core/estudio';
import { LogoEstudio } from '../features/landing/logo-estudio';

interface ItemMenu {
  ruta: string;
  label: string;
  /** Trazos SVG del ícono (viewBox 24x24). */
  icono: string;
  /** Sin permiso: la ven todos. */
  permiso?: string;
}

interface SeccionMenu {
  titulo: string;
  items: ItemMenu[];
}

const ICONO = {
  resumen: 'M3 3h7v9H3zM14 3h7v5h-7zM14 12h7v9h-7zM3 16h7v5H3z',
  calendario: 'M4 5h16v16H4zM4 10h16M8 3v4M16 3v4',
  agenda: 'M12 7v5l3 2M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z',
  alumnos: 'M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0',
};

/** Cada área ve su sección y General; Administración ve todo. */
const MENU: SeccionMenu[] = [
  {
    titulo: 'Pilates',
    items: [
      { ruta: '/admin/pilates', label: 'Resumen', icono: ICONO.resumen, permiso: 'clases.read' },
      {
        ruta: '/admin/clases',
        label: 'Calendario de clases',
        icono: ICONO.calendario,
        permiso: 'clases.read',
      },
      { ruta: '/admin/alumnos', label: 'Alumnos', icono: ICONO.alumnos, permiso: 'clases.read' },
    ],
  },
  {
    titulo: 'Turnos',
    items: [
      { ruta: '/admin/turnos', label: 'Resumen', icono: ICONO.resumen, permiso: 'turnos.read' },
      { ruta: '/admin/agenda', label: 'Agenda', icono: ICONO.agenda, permiso: 'turnos.read' },
    ],
  },
  {
    titulo: 'General',
    items: [
      {
        ruta: '/admin/clientes',
        label: 'Clientes',
        icono:
          'M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM2 21a7 7 0 0 1 14 0M17 11a3 3 0 1 0 0-6M22 21a6 6 0 0 0-4-5.6',
        permiso: 'clientes.read',
      },
      {
        ruta: '/admin/servicios',
        label: 'Servicios',
        icono: 'M9 6h12M9 12h12M9 18h12M4 6h.01M4 12h.01M4 18h.01',
        permiso: 'servicios.write',
      },
      {
        ruta: '/admin/profesionales',
        label: 'Profesionales',
        icono: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM5 21a7 7 0 0 1 14 0',
        permiso: 'profesionales.write',
      },
      {
        ruta: '/admin/usuarios',
        label: 'Usuarios',
        icono: 'M12 3l8 4v5c0 5-3.5 8-8 9-4.5-1-8-4-8-9V7z',
        permiso: 'users.read',
      },
      {
        ruta: '/admin/configuracion',
        label: 'Configuración',
        icono:
          'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM4 12h2M18 12h2M12 4v2M12 18v2M6.3 6.3l1.4 1.4M16.3 16.3l1.4 1.4M6.3 17.7l1.4-1.4M16.3 7.7l1.4-1.4',
        // Para todos: ahí se cambia la contraseña.
      },
    ],
  },
];

/** Layout del panel: menú lateral fijo (arriba en celular) + contenido. */
@Component({
  selector: 'app-shell',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, LogoEstudio],
  template: `
    <div class="flex min-h-dvh flex-wrap bg-fondo-panel">
      <aside
        class="flex max-w-full flex-[1_1_240px] flex-col gap-6 border-borde bg-white px-4 py-6 max-md:border-b md:sticky md:top-0 md:h-dvh md:max-w-[260px] md:border-r"
      >
        <a
          routerLink="/admin"
          class="flex items-center gap-2.5 px-2 text-texto no-underline hover:text-texto"
        >
          <app-logo-estudio />
          <span class="font-display text-[17px] font-semibold">{{ nombre }}</span>
        </a>
        <nav aria-label="Principal" class="flex flex-col gap-5 max-md:flex-row max-md:flex-wrap">
          @for (seccion of menu(); track seccion.titulo) {
            <div class="flex flex-col gap-1 max-md:flex-row max-md:flex-wrap max-md:items-center">
              <h2
                class="m-0 px-3 pb-1 text-xs font-semibold tracking-[0.08em] text-texto-2 uppercase max-md:w-full"
              >
                {{ seccion.titulo }}
              </h2>
              @for (item of seccion.items; track item.ruta) {
                <a
                  [routerLink]="item.ruta"
                  routerLinkActive="bg-acento-suave font-semibold !text-acento"
                  ariaCurrentWhenActive="page"
                  class="flex min-h-11 items-center gap-3 rounded-[10px] px-3 text-[15px] text-texto-3 no-underline hover:bg-gris-3 hover:text-texto"
                >
                  <svg
                    width="20"
                    height="20"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="1.8"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    aria-hidden="true"
                  >
                    <path [attr.d]="item.icono"></path>
                  </svg>
                  {{ item.label }}
                </a>
              }
            </div>
          }
        </nav>
        <div class="mt-auto flex flex-col gap-1">
          <span class="truncate px-3 text-[13px] text-texto-2">{{ auth.user()?.email }}</span>
          <button
            type="button"
            (click)="logout()"
            class="flex min-h-11 items-center gap-3 rounded-[10px] px-3 text-left text-[15px] text-texto-3 hover:bg-gris-3 hover:text-texto"
          >
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="1.8"
              stroke-linecap="round"
              stroke-linejoin="round"
              aria-hidden="true"
            >
              <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"></path>
            </svg>
            Cerrar sesión
          </button>
        </div>
      </aside>
      <main class="flex min-w-0 flex-[999_1_640px] flex-col gap-6 p-8 max-sm:p-5">
        <router-outlet />
      </main>
    </div>
  `,
})
export class Shell {
  protected readonly auth = inject(AuthService);
  protected readonly nombre = `Estudio ${ESTUDIO.nombre}`;

  protected readonly menu = computed(() => {
    this.auth.user(); // recalcula si cambia la sesión
    return MENU.map((s) => ({
      ...s,
      items: s.items.filter((i) => !i.permiso || this.auth.hasPermissions(i.permiso)),
    })).filter((s) => s.items.length > 0);
  });

  protected logout(): void {
    this.auth.logout().subscribe();
  }
}
