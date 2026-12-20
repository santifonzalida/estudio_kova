import { Component, computed, inject, input, output, signal } from '@angular/core';
import { formatoCuando, haceCuanto, iniciales } from '../../../core/formato';
import { mensajeError } from '../../reserva/errores';
import { AdminApi } from '../admin-api.service';
import { ReservaAdmin } from '../admin.models';

/** Reservas de invitados sin confirmar, con Confirmar y Reenviar correo. */
@Component({
  selector: 'app-pendientes',
  host: { class: 'flex min-w-0 flex-col gap-3.5 tarjeta' },
  template: `
    <h2 [id]="idTitulo()" class="m-0 font-display text-xl font-semibold">{{ titulo() }}</h2>
    @if (error(); as e) {
      <p class="aviso-error" role="alert">{{ e }}</p>
    }
    @if (aviso(); as a) {
      <p class="aviso-ok" role="status">{{ a }}</p>
    }
    @if (lista().length === 0) {
      <p class="m-0 py-6 text-center text-[15px] text-texto-2">{{ vacio() }}</p>
    }
    <ul class="m-0 flex list-none flex-col p-0" [attr.aria-labelledby]="idTitulo()">
      @for (p of lista(); track p.id) {
        <li class="flex flex-wrap items-center gap-3 border-t border-gris-2 py-3">
          <div
            class="flex size-10 items-center justify-center rounded-full bg-gris-3 text-sm font-semibold text-texto-3"
            aria-hidden="true"
          >
            {{ iniciales(p.cliente.nombre + ' ' + p.cliente.apellido) }}
          </div>
          <div class="flex min-w-0 flex-[1_1_200px] flex-col gap-0.5">
            <span class="text-[15px] font-semibold"
              >{{ p.cliente.nombre }} {{ p.cliente.apellido }}</span
            >
            <span class="text-[13px] text-texto-2">
              {{ p.clase.servicio }} · {{ cuando(p) }}
              @if (p.clase.id === null) {
                · con {{ p.clase.profesional }}
              }
            </span>
          </div>
          <span class="etiqueta etiqueta-pendiente">Invitado · hace {{ hace(p.createdAt) }}</span>
          <div class="flex gap-2">
            <button
              type="button"
              class="btn-chico"
              [disabled]="ocupada().has(p.id) || reenviadas().has(p.id)"
              (click)="reenviar(p)"
            >
              {{ reenviadas().has(p.id) ? 'Enviado ✓' : 'Reenviar correo' }}
            </button>
            <button
              type="button"
              class="btn-chico-primario"
              [disabled]="ocupada().has(p.id)"
              (click)="confirmar(p)"
              [attr.aria-label]="
                'Confirmar la reserva de ' + p.cliente.nombre + ' ' + p.cliente.apellido
              "
            >
              Confirmar
            </button>
          </div>
        </li>
      }
    </ul>
  `,
})
export class Pendientes {
  private readonly api = inject(AdminApi);

  readonly pendientes = input.required<ReservaAdmin[]>();
  readonly titulo = input('Reservas pendientes de confirmación');
  readonly vacio = input('No hay reservas pendientes.');
  readonly idTitulo = input('h-pend');
  /** Para que la página descuente la confirmada de sus números. */
  readonly confirmada = output<string>();

  protected readonly error = signal<string | null>(null);
  protected readonly aviso = signal<string | null>(null);
  /** Reservas con una acción en curso. */
  protected readonly ocupada = signal(new Set<string>());
  protected readonly reenviadas = signal(new Set<string>());
  private readonly confirmadas = signal(new Set<string>());

  protected readonly lista = computed(() =>
    this.pendientes().filter((p) => !this.confirmadas().has(p.id)),
  );

  protected readonly iniciales = iniciales;
  protected readonly hace = (iso: string) => haceCuanto(iso);
  protected readonly cuando = (p: ReservaAdmin) => formatoCuando(p.clase.fecha, p.clase.hora);

  protected confirmar(p: ReservaAdmin): void {
    this.accion(p, this.api.confirmarReserva(p.id), () => {
      this.confirmadas.update((s) => new Set(s).add(p.id));
      this.confirmada.emit(p.id);
      this.aviso.set(`Reserva de ${p.cliente.nombre} ${p.cliente.apellido} confirmada.`);
    });
  }

  protected reenviar(p: ReservaAdmin): void {
    this.accion(p, this.api.reenviarCorreo(p.id), () => {
      this.reenviadas.update((s) => new Set(s).add(p.id));
      this.aviso.set(`Le reenviamos el correo a ${p.cliente.email}.`);
    });
  }

  private accion(
    p: ReservaAdmin,
    op: ReturnType<AdminApi['confirmarReserva']>,
    ok: () => void,
  ): void {
    this.error.set(null);
    this.aviso.set(null);
    this.ocupada.update((s) => new Set(s).add(p.id));
    const liberar = () =>
      this.ocupada.update((s) => {
        const n = new Set(s);
        n.delete(p.id);
        return n;
      });
    op.subscribe({
      next: () => {
        liberar();
        ok();
      },
      error: (e) => {
        liberar();
        this.error.set(mensajeError(e));
      },
    });
  }
}
