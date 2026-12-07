import { Component, inject } from '@angular/core';
import { AuthService } from '../../core/auth/auth.service';

@Component({
  selector: 'app-home',
  template: `
    @if (auth.user(); as user) {
      <section class="space-y-4">
        <h1 class="text-2xl font-semibold text-stone-900">Hola, {{ user.nombre }}</h1>
        <dl class="grid max-w-md grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
          <dt class="text-stone-500">Email</dt>
          <dd>{{ user.email }}</dd>
          <dt class="text-stone-500">Roles</dt>
          <dd>{{ user.roles.join(', ') }}</dd>
          <dt class="text-stone-500">Permisos</dt>
          <dd>{{ user.permissions.length ? user.permissions.join(', ') : '—' }}</dd>
        </dl>
      </section>
    }
  `,
})
export class Home {
  protected readonly auth = inject(AuthService);
}
