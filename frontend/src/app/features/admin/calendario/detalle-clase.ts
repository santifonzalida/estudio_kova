import { Component, computed, inject, input, output, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Observable } from 'rxjs';
import { formatoFechaLarga } from '../../../core/formato';
import { mensajeError } from '../../reserva/errores';
import { AdminApi } from '../admin-api.service';
import { ClaseDetalle } from '../admin.models';

/** Columna de detalle de una clase del calendario. */
@Component({
  selector: 'app-detalle-clase',
  imports: [ReactiveFormsModule],
  template: `
    @let c = clase();
    <div class="flex flex-col gap-4">
      <div class="flex flex-col gap-1">
        <span class="text-[13px] text-texto-2">{{ dia() }} · {{ c.hora }} hs</span>
        <h2 class="m-0 font-display text-[22px] font-semibold">{{ c.servicio }}</h2>
        <span class="text-sm text-texto-3">
          con {{ c.profesional.nombre }}
          @if (c.sala) {
            · {{ c.sala }}
          }
        </span>
      </div>

      @if (c.estado === 'CANCELADA') {
        <span class="etiqueta etiqueta-neutra self-start">Clase cancelada</span>
      } @else {
        <div class="flex flex-wrap gap-2">
          <span class="etiqueta etiqueta-ok">{{ c.confirmados }} confirmados</span>
          <span class="etiqueta etiqueta-pendiente">{{ c.pendientes }} invitados</span>
          <span class="etiqueta etiqueta-neutra">{{ c.libres }} libres</span>
        </div>
      }

      @if (aviso(); as a) {
        <p class="aviso-ok" role="status">{{ a }}</p>
      }
      @if (error(); as e) {
        <p class="aviso-error text-sm" role="alert">{{ e }}</p>
      }

      @if (c.reservas.length) {
        <ul class="m-0 flex list-none flex-col p-0" aria-label="Personas anotadas">
          @for (r of c.reservas; track r.id) {
            <li
              class="flex flex-wrap items-center justify-between gap-2 border-t border-gris-2 py-2.5"
            >
              <span class="flex min-w-0 flex-col">
                <span class="text-sm">{{ r.cliente.nombre }} {{ r.cliente.apellido }}</span>
                @if (r.fija) {
                  <span class="text-xs text-texto-2">Alumno fijo</span>
                } @else if (r.primeraVez) {
                  <span class="text-xs text-texto-2">Primera clase</span>
                }
              </span>
              <span class="flex items-center gap-2">
                @if (r.estado === 'CONFIRMADA') {
                  <span class="etiqueta etiqueta-ok">Confirmado</span>
                } @else {
                  <span class="etiqueta etiqueta-pendiente">Invitado</span>
                }
                @if (editable()) {
                  @if (r.estado === 'PENDIENTE') {
                    <button
                      type="button"
                      class="text-[13px] text-acento underline"
                      [disabled]="ocupado()"
                      (click)="confirmar(r.id)"
                    >
                      Confirmar
                    </button>
                  }
                  <button
                    type="button"
                    class="text-[13px] text-texto-2 underline"
                    [disabled]="ocupado()"
                    (click)="quitar(r.id, r.cliente.nombre + ' ' + r.cliente.apellido, r.fija)"
                    [attr.aria-label]="'Quitar a ' + r.cliente.nombre + ' ' + r.cliente.apellido"
                  >
                    Quitar
                  </button>
                }
              </span>
            </li>
          }
        </ul>
      } @else if (c.estado === 'ACTIVA') {
        <p class="m-0 text-sm text-texto-2">Todavía no hay personas anotadas.</p>
      }

      @if (editable()) {
        @if (agregando()) {
          <form
            [formGroup]="alumno"
            (ngSubmit)="agregar()"
            novalidate
            class="flex flex-col gap-2.5 rounded-xl bg-fondo p-3.5"
          >
            <h3 class="m-0 text-[15px] font-semibold">Agregar alumno</h3>
            <p class="m-0 text-[13px] text-texto-2">
              Queda confirmado. Si ya existe, se usa su ficha.
            </p>
            <div class="grid grid-cols-2 gap-2">
              <div class="flex flex-col gap-1">
                <label for="a-nombre" class="text-[13px] font-medium">Nombre</label>
                <input
                  id="a-nombre"
                  class="campo h-10"
                  formControlName="nombre"
                  autocomplete="off"
                />
              </div>
              <div class="flex flex-col gap-1">
                <label for="a-apellido" class="text-[13px] font-medium">Apellido</label>
                <input
                  id="a-apellido"
                  class="campo h-10"
                  formControlName="apellido"
                  autocomplete="off"
                />
              </div>
            </div>
            <div class="flex flex-col gap-1">
              <label for="a-email" class="text-[13px] font-medium">Correo</label>
              <input
                id="a-email"
                class="campo h-10"
                type="email"
                formControlName="email"
                autocomplete="off"
              />
            </div>
            <div class="flex flex-col gap-1">
              <label for="a-tel" class="text-[13px] font-medium">Teléfono</label>
              <input
                id="a-tel"
                class="campo h-10"
                type="tel"
                formControlName="telefono"
                autocomplete="off"
              />
            </div>
            @if (alumno.invalid && alumno.touched) {
              <p class="m-0 text-[13px] text-peligro">
                Completá nombre, apellido, un correo válido y un teléfono.
              </p>
            }
            <div class="flex gap-2">
              <button type="button" class="btn-chico flex-1" (click)="agregando.set(false)">
                Cancelar
              </button>
              <button type="submit" class="btn-chico-primario flex-1" [disabled]="ocupado()">
                Agregar
              </button>
            </div>
          </form>
        } @else {
          <div class="flex flex-wrap gap-2">
            <button
              type="button"
              class="btn-panel-secundario h-[42px] flex-1 text-sm"
              (click)="editar.emit()"
            >
              Editar clase
            </button>
            @if (c.serieId) {
              <button
                type="button"
                class="btn-panel-secundario h-[42px] flex-1 text-sm whitespace-nowrap"
                (click)="editarSerie.emit()"
              >
                Editar todas las semanas
              </button>
            }
            <button
              type="button"
              class="btn-panel h-[42px] flex-1 text-sm"
              [disabled]="c.libres === 0"
              (click)="abrirAgregar()"
            >
              Agregar alumno
            </button>
          </div>
        }
        <button
          type="button"
          class="h-10 text-sm text-peligro underline disabled:opacity-60"
          [disabled]="ocupado()"
          (click)="cancelarClase()"
        >
          Cancelar clase y avisar por correo
        </button>
      }
    </div>
  `,
})
export class DetalleClase {
  private readonly api = inject(AdminApi);

  readonly clase = input.required<ClaseDetalle>();
  /** Algo cambió: el calendario recarga la semana y el detalle. */
  readonly cambio = output<void>();
  readonly editar = output<void>();
  /** Cambiar la serie semanal a la que pertenece (todas sus clases que vienen). */
  readonly editarSerie = output<void>();

  protected readonly ocupado = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly aviso = signal<string | null>(null);
  protected readonly agregando = signal(false);

  protected readonly dia = computed(() => formatoFechaLarga(this.clase().fecha));
  /** Clases activas que todavía no empezaron. */
  protected readonly editable = computed(
    () => this.clase().estado === 'ACTIVA' && new Date(this.clase().inicio) > new Date(),
  );

  protected readonly alumno = inject(FormBuilder).nonNullable.group({
    nombre: ['', [Validators.required, Validators.maxLength(100)]],
    apellido: ['', [Validators.required, Validators.maxLength(100)]],
    email: ['', [Validators.required, Validators.email]],
    telefono: ['', [Validators.required, Validators.minLength(6)]],
  });

  protected abrirAgregar(): void {
    this.alumno.reset();
    this.aviso.set(null);
    this.agregando.set(true);
  }

  protected agregar(): void {
    if (this.alumno.invalid) {
      this.alumno.markAllAsTouched();
      return;
    }
    const v = this.alumno.getRawValue();
    this.ejecutar(
      this.api.agregarAlumno(this.clase().id, v),
      `${v.nombre} ${v.apellido} quedó anotado.`,
      () => this.agregando.set(false),
    );
  }

  protected confirmar(id: string): void {
    this.ejecutar(this.api.confirmarReserva(id), 'Reserva confirmada.');
  }

  protected quitar(id: string, nombre: string, fija = false): void {
    const msg = fija
      ? `¿Quitar a ${nombre} de esta clase? Se libera su lugar solo en esta fecha: sigue con su horario fijo.`
      : `¿Quitar a ${nombre} de esta clase? Se libera su lugar.`;
    if (!confirm(msg)) return;
    this.ejecutar(this.api.cancelarReserva(id), `Se quitó a ${nombre}.`);
  }

  protected cancelarClase(): void {
    const c = this.clase();
    const anotados = c.confirmados + c.pendientes;
    const msg = anotados
      ? `¿Cancelar la clase? Se cancelan ${anotados} reservas y se avisa por correo.`
      : '¿Cancelar la clase?';
    if (!confirm(msg)) return;
    this.ejecutar(this.api.cancelarClase(c.id), 'Clase cancelada.');
  }

  private ejecutar(op: Observable<unknown>, ok: string, despues?: () => void): void {
    this.ocupado.set(true);
    this.error.set(null);
    this.aviso.set(null);
    op.subscribe({
      next: () => {
        this.ocupado.set(false);
        this.aviso.set(ok);
        despues?.();
        this.cambio.emit();
      },
      error: (e) => {
        this.ocupado.set(false);
        this.error.set(mensajeError(e));
      },
    });
  }
}
