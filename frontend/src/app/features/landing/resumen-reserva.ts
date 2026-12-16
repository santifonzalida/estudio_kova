import { Component, computed, input, output } from '@angular/core';
import { formatoDuracion, formatoFechaLarga, formatoPrecio } from '../../core/formato';
import { Servicio } from '../reserva/reserva.models';
import { FORM_RESERVA_ID } from './paso-datos';

/** Clase o turno elegido. */
export interface Eleccion {
  fecha: string;
  hora: string;
  /** Solo turnos. */
  horaFin?: string;
  profesional: { nombre: string };
}

/** Columna "Tu reserva": se completa a medida que se elige. */
@Component({
  selector: 'app-resumen-reserva',
  template: `
    <aside
      aria-label="Resumen de la reserva"
      class="flex flex-col gap-4 rounded-[18px] border border-borde bg-white p-6"
    >
      <h2 class="m-0 font-display text-xl font-semibold">Tu reserva</h2>
      <div class="flex flex-col gap-1 rounded-xl bg-acento-suave px-4 py-3.5">
        <span class="text-xs font-semibold tracking-[0.05em] text-acento uppercase">{{
          servicio().categoria
        }}</span>
        <span class="text-[17px] font-semibold">{{ servicio().nombre }}</span>
        <span class="text-sm text-texto-3">{{ detalleServicio() }}</span>
      </div>
      <dl class="m-0 grid grid-cols-[auto_1fr] gap-x-4 gap-y-2.5 text-[15px]">
        <dt class="text-texto-2">Día</dt>
        <dd class="m-0 font-medium">{{ dia() }}</dd>
        <dt class="text-texto-2">Horario</dt>
        <dd class="m-0 font-medium">{{ horario() }}</dd>
        <dt class="text-texto-2">Profesional</dt>
        <dd class="m-0 font-medium">{{ eleccion()?.profesional?.nombre ?? '—' }}</dd>
      </dl>
      @if (paso() === 2) {
        <button
          type="button"
          class="btn-primario"
          [disabled]="!eleccion()"
          (click)="continuar.emit()"
        >
          {{ eleccion() ? 'Continuar' : 'Elegí un horario' }}
        </button>
      } @else if (paso() === 3) {
        <button type="submit" class="btn-primario" [attr.form]="formId" [disabled]="enviando()">
          {{ enviando() ? 'Enviando…' : 'Reservar como invitado' }}
        </button>
      }
    </aside>
  `,
})
export class ResumenReserva {
  readonly servicio = input.required<Servicio>();
  readonly eleccion = input<Eleccion | null>(null);
  /** 2 o 3 muestran el botón; otro valor lo oculta (reserva enviada). */
  readonly paso = input.required<number>();
  readonly enviando = input(false);
  readonly continuar = output<void>();

  protected readonly formId = FORM_RESERVA_ID;

  protected readonly detalleServicio = computed(() => {
    const s = this.servicio();
    const precio = formatoPrecio(s.precioEfectivo) ?? 'Precio a consultar';
    return `${formatoDuracion(s.duracionMin)} · ${precio}`;
  });

  protected readonly dia = computed(() => {
    const e = this.eleccion();
    return e ? formatoFechaLarga(e.fecha) : '—';
  });
  protected readonly horario = computed(() => {
    const e = this.eleccion();
    if (!e) return '—';
    return e.horaFin ? `${e.hora} a ${e.horaFin} hs` : `${e.hora} hs`;
  });
}
