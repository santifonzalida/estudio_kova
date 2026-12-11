import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ESTUDIO } from '../../core/estudio';
import { LogoEstudio } from '../landing/logo-estudio';

/** Marco de las páginas que se abren desde el correo: logo arriba y tarjeta centrada. */
@Component({
  selector: 'app-marco-reserva',
  imports: [RouterLink, LogoEstudio],
  template: `
    <div class="flex min-h-dvh flex-col bg-fondo-panel">
      <header class="border-b border-borde bg-white">
        <div class="mx-auto flex max-w-[1200px] items-center gap-2.5 px-6 py-4">
          <a
            routerLink="/"
            class="flex items-center gap-2.5 text-texto no-underline hover:text-texto"
          >
            <app-logo-estudio />
            <span class="font-display text-xl font-semibold">{{ nombre }}</span>
          </a>
        </div>
      </header>
      <main class="flex flex-1 justify-center px-6 py-16 max-sm:py-10">
        <div
          class="flex w-full max-w-[520px] flex-col items-center gap-[18px] self-start rounded-[20px] border border-borde bg-white px-8 py-10 text-center max-sm:px-5"
        >
          <ng-content />
        </div>
      </main>
    </div>
  `,
})
export class MarcoReserva {
  protected readonly nombre = `Estudio ${ESTUDIO.nombre}`;
}
