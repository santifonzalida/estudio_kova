import { Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from '../core/auth/auth.service';

/** Layout de las páginas privadas: barra superior + contenido. */
@Component({
  selector: 'app-shell',
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  template: `
    <div class="min-h-dvh bg-stone-100">
      <header class="border-b border-stone-200 bg-white">
        <nav class="mx-auto flex max-w-5xl items-center gap-6 px-4 py-3 text-sm">
          <span class="font-semibold text-stone-900">Estudio Kova</span>
          <a
            routerLink="/admin"
            [routerLinkActiveOptions]="{ exact: true }"
            routerLinkActive="text-stone-900 font-medium"
            class="text-stone-500 hover:text-stone-900"
            >Inicio</a
          >
          @if (auth.hasPermissions('users.read')) {
            <a
              routerLink="/admin/usuarios"
              routerLinkActive="text-stone-900 font-medium"
              class="text-stone-500 hover:text-stone-900"
              >Usuarios</a
            >
          }
          <span class="ml-auto text-stone-500">{{ auth.user()?.email }}</span>
          <button
            type="button"
            (click)="logout()"
            class="rounded-lg border border-stone-300 px-3 py-1 text-stone-700 hover:bg-stone-50"
          >
            Salir
          </button>
        </nav>
      </header>
      <main class="mx-auto max-w-5xl px-4 py-8">
        <router-outlet />
      </main>
    </div>
  `,
})
export class Shell {
  protected readonly auth = inject(AuthService);

  protected logout(): void {
    this.auth.logout().subscribe();
  }
}
