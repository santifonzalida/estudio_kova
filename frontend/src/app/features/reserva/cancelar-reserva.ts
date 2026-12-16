import { Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { ESTUDIO, urlWhatsapp } from '../../core/estudio';
import { formatoFechaLarga } from '../../core/formato';
import { estadoHttp, mensajeError } from './errores';
import { MarcoReserva } from './marco-reserva';
import { ReservaApi } from './reserva-api.service';
import { DatosReserva } from './reserva.models';

type Estado =
  | { tipo: 'preguntar' }
  | { tipo: 'cancelando' }
  | { tipo: 'cancelada'; reserva: DatosReserva }
  | { tipo: 'rechazada'; mensaje: string }
  | { tipo: 'invalido' }
  | { tipo: 'error'; mensaje: string };

/**
 * Destino del enlace "Cancelá acá" del correo. Cancela solo cuando la persona
 * toca el botón: abrir el enlace (o que lo abra un antivirus) no cancela nada.
 */
@Component({
  selector: 'app-cancelar-reserva',
  imports: [MarcoReserva, RouterLink],
  template: `
    <app-marco-reserva>
      @switch (estado().tipo) {
        @case ('preguntar') {
          <h1 class="m-0 font-display text-[28px] font-semibold">¿Cancelar tu reserva?</h1>
          <p class="m-0 text-base leading-[1.55] text-texto-3">
            Si cancelás, tu horario queda libre para otra persona. Esta acción no se puede deshacer.
          </p>
          <div class="flex flex-wrap justify-center gap-3">
            <a routerLink="/" class="btn-secundario no-underline">No, mantener mi reserva</a>
            <button
              type="button"
              class="btn-primario bg-peligro hover:bg-[#82271a]"
              (click)="cancelar()"
            >
              Sí, cancelar mi reserva
            </button>
          </div>
        }
        @case ('cancelando') {
          <p class="m-0 py-6 text-texto-2" role="status">Cancelando…</p>
        }
        @case ('cancelada') {
          @if (cancelada(); as r) {
            <span class="rounded-full bg-gris-2 px-3 py-1 text-[13px] font-semibold text-texto-3"
              >Reserva cancelada</span
            >
            <h1 class="m-0 font-display text-[28px] font-semibold">
              Listo, {{ r.cliente.nombre }}
            </h1>
            <p class="m-0 text-base leading-[1.55] text-texto-3">
              Cancelamos tu reserva de <strong>{{ r.servicio }}</strong> del {{ dia() }} a las
              {{ r.hora }} hs.
            </p>
            <a routerLink="/" class="btn-primario no-underline hover:text-white"
              >Hacer otra reserva</a
            >
          }
        }
        @case ('rechazada') {
          <h1 class="m-0 font-display text-[28px] font-semibold">No se puede cancelar</h1>
          <p class="m-0 text-base leading-[1.55] text-texto-3" role="alert">{{ mensaje() }}</p>
          <p class="m-0 text-sm text-texto-2">Teléfono del estudio: {{ telefono }}</p>
          <div class="flex flex-wrap justify-center gap-3">
            @if (whatsapp; as wa) {
              <a [href]="wa" target="_blank" rel="noopener" class="btn-secundario no-underline"
                >Escribir por WhatsApp</a
              >
            }
            <a routerLink="/" class="btn-secundario no-underline">Ir al inicio</a>
          </div>
        }
        @case ('invalido') {
          <h1 class="m-0 font-display text-[28px] font-semibold">El enlace no es válido</h1>
          <p class="m-0 text-base leading-[1.55] text-texto-3">
            Revisá que hayas abierto el enlace completo del último correo que te enviamos.
          </p>
          <a routerLink="/" class="btn-secundario no-underline">Ir al inicio</a>
        }
        @case ('error') {
          <h1 class="m-0 font-display text-[28px] font-semibold">No pudimos cancelar</h1>
          <p class="m-0 text-base leading-[1.55] text-texto-3" role="alert">{{ mensaje() }}</p>
          <button type="button" class="btn-primario" (click)="cancelar()">Reintentar</button>
        }
      }
    </app-marco-reserva>
  `,
})
export class CancelarReserva {
  private readonly api = inject(ReservaApi);
  private readonly token = inject(ActivatedRoute).snapshot.queryParamMap.get('token');

  protected readonly estado = signal<Estado>(
    this.token ? { tipo: 'preguntar' } : { tipo: 'invalido' },
  );
  protected readonly telefono = ESTUDIO.telefono;
  protected readonly whatsapp = urlWhatsapp('Hola, quiero cancelar una reserva.');

  protected readonly cancelada = computed(() => {
    const e = this.estado();
    return e.tipo === 'cancelada' ? e.reserva : null;
  });
  protected readonly dia = computed(() => {
    const r = this.cancelada();
    return r ? formatoFechaLarga(r.fecha).toLowerCase() : '';
  });
  protected readonly mensaje = computed(() => {
    const e = this.estado();
    return e.tipo === 'rechazada' || e.tipo === 'error' ? e.mensaje : '';
  });

  protected cancelar(): void {
    if (!this.token || this.estado().tipo === 'cancelando') return;
    this.estado.set({ tipo: 'cancelando' });
    this.api.cancelar(this.token).subscribe({
      next: (reserva) => this.estado.set({ tipo: 'cancelada', reserva }),
      error: (err) => {
        switch (estadoHttp(err)) {
          case 409:
            return this.estado.set({ tipo: 'rechazada', mensaje: mensajeError(err) });
          case 400:
          case 404:
            return this.estado.set({ tipo: 'invalido' });
          default:
            return this.estado.set({ tipo: 'error', mensaje: mensajeError(err) });
        }
      },
    });
  }
}
