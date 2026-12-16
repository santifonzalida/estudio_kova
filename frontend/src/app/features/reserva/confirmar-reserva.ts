import { Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { ESTUDIO } from '../../core/estudio';
import { formatoFechaLarga, formatoInstante } from '../../core/formato';
import { descargarIcs } from './calendario';
import { estadoHttp, mensajeError } from './errores';
import { MarcoReserva } from './marco-reserva';
import { ReservaApi } from './reserva-api.service';
import { DatosReserva } from './reserva.models';

type Estado =
  | { tipo: 'cargando' }
  | { tipo: 'ok'; reserva: DatosReserva }
  | { tipo: 'vencida' }
  | { tipo: 'cancelada' }
  | { tipo: 'invalido' }
  | { tipo: 'error'; mensaje: string };

/**
 * Destino del botón "Confirmar mi lugar" del correo (docs/diseno/Confirmacion.dc.html).
 * Confirma con un POST al abrir la página: los antivirus de correo que visitan
 * los enlaces hacen GET y no ejecutan JavaScript, así que no confirman solos.
 */
@Component({
  selector: 'app-confirmar-reserva',
  imports: [MarcoReserva, RouterLink],
  template: `
    <app-marco-reserva>
      @switch (estado().tipo) {
        @case ('cargando') {
          <p class="m-0 py-6 text-texto-2" role="status">Confirmando tu reserva…</p>
        }
        @case ('ok') {
          @if (reserva(); as r) {
            <div class="flex size-18 items-center justify-center rounded-full bg-acento-suave">
              <svg
                width="36"
                height="36"
                viewBox="0 0 24 24"
                fill="none"
                stroke="#2F5D4C"
                stroke-width="2"
                stroke-linecap="round"
                stroke-linejoin="round"
                aria-hidden="true"
              >
                <path d="m5 12 5 5L20 7"></path>
              </svg>
            </div>
            <span
              class="rounded-full bg-acento-suave px-3 py-1 text-[13px] font-semibold text-acento"
              >Reserva confirmada</span
            >
            <h1 class="m-0 font-display text-[32px] font-semibold">
              ¡Te esperamos, {{ r.cliente.nombre }}!
            </h1>
            <p class="m-0 text-base leading-[1.55] text-texto-3">
              Tu reserva de <strong>{{ r.servicio }}</strong> con {{ r.profesional }} está
              confirmada.
            </p>
            <dl
              class="m-0 flex w-full flex-wrap justify-between gap-3 rounded-[14px] border border-borde px-5 py-4 text-left"
            >
              <div class="flex flex-col gap-0.5">
                <dt class="text-xs tracking-[0.05em] text-texto-2 uppercase">Día</dt>
                <dd class="m-0 font-semibold">{{ dia() }}</dd>
              </div>
              <div class="flex flex-col gap-0.5">
                <dt class="text-xs tracking-[0.05em] text-texto-2 uppercase">Horario</dt>
                <dd class="m-0 font-semibold">{{ r.hora }} hs</dd>
              </div>
            </dl>
            @if (r.indicaciones) {
              <p
                class="m-0 w-full rounded-xl bg-fondo px-4 py-3.5 text-left text-sm leading-normal whitespace-pre-line text-texto-3"
              >
                <strong class="text-texto">Antes de venir:</strong> {{ r.indicaciones }}
              </p>
            }
            <p class="m-0 text-sm leading-normal text-texto-2">
              Podés cancelar hasta el {{ cancelableHasta() }} desde el mismo correo.
            </p>
            <div class="flex flex-wrap justify-center gap-3">
              <button type="button" class="btn-secundario" (click)="agregarAlCalendario(r)">
                Agregar al calendario
              </button>
              <a routerLink="/" class="btn-primario no-underline hover:text-white"
                >Hacer otra reserva</a
              >
            </div>
          }
        }
        @case ('vencida') {
          <h1 class="m-0 font-display text-[28px] font-semibold">La reserva venció</h1>
          <p class="m-0 text-base leading-[1.55] text-texto-3">
            No se confirmó a tiempo y el horario se liberó. Podés hacer una nueva reserva.
          </p>
          <a routerLink="/" class="btn-primario no-underline hover:text-white"
            >Hacer una nueva reserva</a
          >
        }
        @case ('cancelada') {
          <h1 class="m-0 font-display text-[28px] font-semibold">La reserva fue cancelada</h1>
          <p class="m-0 text-base leading-[1.55] text-texto-3">
            Esta reserva ya no está activa. Si querés venir, hacé una nueva reserva.
          </p>
          <a routerLink="/" class="btn-primario no-underline hover:text-white"
            >Hacer una nueva reserva</a
          >
        }
        @case ('invalido') {
          <h1 class="m-0 font-display text-[28px] font-semibold">El enlace no es válido</h1>
          <p class="m-0 text-base leading-[1.55] text-texto-3">
            Revisá que hayas abierto el enlace completo del último correo que te enviamos.
          </p>
          <a routerLink="/" class="btn-secundario no-underline">Ir al inicio</a>
        }
        @case ('error') {
          <h1 class="m-0 font-display text-[28px] font-semibold">
            No pudimos confirmar tu reserva
          </h1>
          <p class="m-0 text-base leading-[1.55] text-texto-3" role="alert">{{ mensajeError() }}</p>
          <button type="button" class="btn-primario" (click)="confirmar()">Reintentar</button>
        }
      }
    </app-marco-reserva>
  `,
})
export class ConfirmarReserva {
  private readonly api = inject(ReservaApi);
  private readonly token = inject(ActivatedRoute).snapshot.queryParamMap.get('token');

  protected readonly estado = signal<Estado>({ tipo: 'cargando' });

  protected readonly reserva = computed(() => {
    const e = this.estado();
    return e.tipo === 'ok' ? e.reserva : null;
  });
  protected readonly dia = computed(() => {
    const r = this.reserva();
    return r ? formatoFechaLarga(r.fecha) : '';
  });
  protected readonly cancelableHasta = computed(() => {
    const r = this.reserva();
    return r ? formatoInstante(r.cancelableHasta) : '';
  });
  protected readonly mensajeError = computed(() => {
    const e = this.estado();
    return e.tipo === 'error' ? e.mensaje : '';
  });

  constructor() {
    this.confirmar();
  }

  protected confirmar(): void {
    if (!this.token) {
      this.estado.set({ tipo: 'invalido' });
      return;
    }
    this.estado.set({ tipo: 'cargando' });
    this.api.confirmar(this.token).subscribe({
      next: (reserva) => this.estado.set({ tipo: 'ok', reserva }),
      error: (err) => {
        switch (estadoHttp(err)) {
          case 410:
            return this.estado.set({ tipo: 'vencida' });
          case 409:
            return this.estado.set({ tipo: 'cancelada' });
          case 400:
          case 404:
            return this.estado.set({ tipo: 'invalido' });
          default:
            return this.estado.set({ tipo: 'error', mensaje: mensajeError(err) });
        }
      },
    });
  }

  protected agregarAlCalendario(r: DatosReserva): void {
    descargarIcs(
      {
        uid: `${r.inicio}-${r.cliente.email}@estudio`,
        titulo: `${r.servicio} · Estudio ${ESTUDIO.nombre}`,
        inicio: r.inicio,
        fin: r.fin,
        lugar: `${ESTUDIO.direccion}, ${ESTUDIO.ciudad}`,
        descripcion: `Con ${r.profesional}.${r.sala ? ` Sala: ${r.sala}.` : ''}`,
      },
      'reserva.ics',
    );
  }
}
