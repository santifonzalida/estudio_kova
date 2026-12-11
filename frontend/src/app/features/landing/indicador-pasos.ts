import { Component, computed, input } from '@angular/core';

/** Barra "1 Servicio → 2 Horario → 3 Mis datos". */
@Component({
  selector: 'app-indicador-pasos',
  template: `
    <ol
      aria-label="Pasos de la reserva"
      class="mx-auto m-0 flex max-w-[1200px] list-none items-center gap-4 px-6 py-5"
    >
      @for (p of pasos(); track p.n) {
        <li class="flex items-center gap-4" [class.flex-1]="p.n < 3">
          <span
            class="flex items-center gap-2.5 text-[15px] whitespace-nowrap"
            [attr.aria-current]="p.activo ? 'step' : null"
            [class]="
              p.activo
                ? 'font-semibold text-texto'
                : p.hecho
                  ? 'font-medium text-acento'
                  : 'text-texto-2'
            "
          >
            <span
              class="flex size-9 items-center justify-center rounded-full font-semibold"
              [class]="p.activo || p.hecho ? 'bg-acento text-white' : 'bg-gris-2 text-texto-3'"
            >
              @if (p.hecho) {
                <span aria-hidden="true">✓</span><span class="sr-only">Completado:</span>
              } @else {
                {{ p.n }}
              }
            </span>
            <span class="max-sm:sr-only">{{ p.label }}</span>
          </span>
          @if (p.n < 3) {
            <span
              aria-hidden="true"
              class="h-0.5 flex-1"
              [class]="p.hecho ? 'bg-acento' : 'bg-borde'"
            ></span>
          }
        </li>
      }
    </ol>
  `,
})
export class IndicadorPasos {
  /** 1, 2, 3; o 4 cuando la reserva ya se envió (todos completos). */
  readonly actual = input.required<number>();

  protected readonly pasos = computed(() =>
    ['Servicio', 'Horario', 'Mis datos'].map((label, i) => {
      const n = i + 1;
      return { n, label, hecho: n < this.actual(), activo: n === this.actual() };
    }),
  );
}
