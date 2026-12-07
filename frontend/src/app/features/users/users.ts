import { HttpClient } from '@angular/common/http';
import { Component, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { catchError, of } from 'rxjs';

interface UserRow {
  id: string;
  email: string;
  nombre: string;
  apellido: string;
  activo: boolean;
  roles: { name: string }[];
}

/** Ejemplo de pantalla protegida por permiso (users.read). */
@Component({
  selector: 'app-users',
  template: `
    <section class="space-y-4">
      <h1 class="text-2xl font-semibold text-stone-900">Usuarios</h1>
      @if (users(); as list) {
        <table class="w-full overflow-hidden rounded-xl bg-white text-left text-sm shadow-sm">
          <thead class="bg-stone-50 text-stone-500">
            <tr>
              <th class="px-4 py-2 font-medium">Nombre</th>
              <th class="px-4 py-2 font-medium">Email</th>
              <th class="px-4 py-2 font-medium">Roles</th>
              <th class="px-4 py-2 font-medium">Estado</th>
            </tr>
          </thead>
          <tbody>
            @for (u of list; track u.id) {
              <tr class="border-t border-stone-100">
                <td class="px-4 py-2">{{ u.nombre }} {{ u.apellido }}</td>
                <td class="px-4 py-2">{{ u.email }}</td>
                <td class="px-4 py-2">{{ roleNames(u) }}</td>
                <td class="px-4 py-2">{{ u.activo ? 'Activo' : 'Inactivo' }}</td>
              </tr>
            }
          </tbody>
        </table>
      } @else {
        <p class="text-sm text-stone-500">Cargando…</p>
      }
    </section>
  `,
})
export class Users {
  protected readonly users = toSignal(
    inject(HttpClient)
      .get<UserRow[]>('/api/users')
      .pipe(catchError(() => of([] as UserRow[]))),
  );

  protected roleNames(user: UserRow): string {
    return user.roles.map((r) => r.name).join(', ');
  }
}
