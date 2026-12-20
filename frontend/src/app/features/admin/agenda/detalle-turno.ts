import { Component, computed, inject, input, output, signal } from '@angular/core';
import { Observable } from 'rxjs';
import { formatoFechaLarga } from '../../../core/formato';
import { mensajeError } from '../../reserva/errores';
import { AdminApi } from '../admin-api.service';
import { ReservaAdmin } from '../admin.models';

/** Columna de detalle de un turno de la agenda. */
@Component({
  selector: 'app-detalle-turno',
  template: `
    @let t = turno();
    <div class="flex flex-col gap-4">
      <div class="flex flex-col gap-1">
        <span class="text-[13px] text-texto-2"
          >{{ dia() }} · {{ t.clase.hora }} a {{ t.clase.horaFin }} hs</span
        >
        <h2 class="m-0 font-display text-[22px] font-semibold">{{ t.clase.servicio }}</h2>
        <span class="text-sm text-texto-3">con {{ t.clase.profesional }}</span>
      </div>
      <span
        class="etiqueta self-start"
        [class]="t.estado === 'CONFIRMADA' ? 'etiqueta-ok' : 'etiqueta-pendiente'"
        >{{ t.estado === 'CONFIRMADA' ? 'Confirmado' : 'Sin confirmar' }}</span
      >

      <dl class="m-0 grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 border-t border-gris-2 pt-3 text-sm">
        <dt class="text-texto-2">Nombre</dt>
        <dd class="m-0 font-medium">{{ t.cliente.nombre }} {{ t.cliente.apellido }}</dd>
        <dt class="text-texto-2">Teléfono</dt>
        <dd class="m-0">
          <a [href]="'tel:' + t.cliente.telefono">{{ t.cliente.telefono }}</a>
        </dd>
        <dt class="text-texto-2">Correo</dt>
        <dd class="m-0 break-all">{{ t.cliente.email }}</dd>
        <dt class="text-texto-2">Primera vez</dt>
        <dd class="m-0">{{ t.primeraVez ? 'Sí' : 'No' }}</dd>
      </dl>

      @if (error(); as e) {
        <p class="aviso-error text-sm" role="alert">{{ e }}</p>
      }
      @if (futuro()) {
        @if (t.estado === 'PENDIENTE') {
          <button type="button" class="btn-panel" [disabled]="ocupado()" (click)="confirmar()">
            Confirmar turno
          </button>
          <button
            type="button"
            class="btn-panel-secundario"
            [disabled]="ocupado()"
            (click)="reenviar()"
          >
            Reenviar correo
          </button>
        }
        <button
          type="button"
          class="h-11 text-sm text-peligro underline disabled:opacity-60"
          [disabled]="ocupado()"
          (click)="cancelar()"
        >
          Cancelar turno y avisar por correo
        </button>
      }
    </div>
  `,
})
export class DetalleTurno {
  private readonly api = inject(AdminApi);

  readonly turno = input.required<ReservaAdmin>();
  /** Se confirmó o canceló: lleva el mensaje para mostrar. */
  readonly cambio = output<string>();

  protected readonly ocupado = signal(false);
  protected readonly error = signal<string | null>(null);

  protected readonly dia = computed(() => formatoFechaLarga(this.turno().clase.fecha));
  protected readonly futuro = computed(() => new Date(this.turno().inicio) > new Date());

  private readonly nombre = computed(() => {
    const { nombre, apellido } = this.turno().cliente;
    return `${nombre} ${apellido}`;
  });

  protected confirmar(): void {
    this.ejecutar(
      this.api.confirmarReserva(this.turno().id),
      `Turno de ${this.nombre()} confirmado.`,
    );
  }

  protected reenviar(): void {
    this.ejecutar(
      this.api.reenviarCorreo(this.turno().id),
      `Correo reenviado a ${this.turno().cliente.email}.`,
    );
  }

  protected cancelar(): void {
    if (!confirm(`¿Cancelar el turno de ${this.nombre()}? Se le avisa por correo.`)) return;
    this.ejecutar(
      this.api.cancelarReserva(this.turno().id),
      `Turno de ${this.nombre()} cancelado.`,
    );
  }

  private ejecutar(op: Observable<unknown>, ok: string): void {
    this.ocupado.set(true);
    this.error.set(null);
    op.subscribe({
      next: () => {
        this.ocupado.set(false);
        this.cambio.emit(ok);
      },
      error: (e) => {
        this.ocupado.set(false);
        this.error.set(mensajeError(e));
      },
    });
  }
}
