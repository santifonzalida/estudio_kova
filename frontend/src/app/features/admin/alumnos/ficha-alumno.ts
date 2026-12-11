import {
  afterNextRender,
  Component,
  computed,
  ElementRef,
  inject,
  input,
  OnInit,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { formatoCuando } from '../../../core/formato';
import { mensajeError } from '../../reserva/errores';
import { AdminApi } from '../admin-api.service';
import { DatosAlumno, FichaCliente } from '../admin.models';
import { ETIQUETA_ESTADO_ALUMNO } from './estado-alumno';

const ESTADO_RESERVA: Record<string, { texto: string; clase: string }> = {
  CONFIRMADA: { texto: 'Confirmada', clase: 'etiqueta-ok' },
  PENDIENTE: { texto: 'Pendiente', clase: 'etiqueta-pendiente' },
  VENCIDA: { texto: 'Vencida', clase: 'etiqueta-neutra' },
  CANCELADA: { texto: 'Cancelada', clase: 'etiqueta-neutra' },
};

/** Diálogo "Nuevo alumno" (sin id) o ficha de un alumno (con id). */
@Component({
  selector: 'app-ficha-alumno',
  imports: [ReactiveFormsModule],
  host: { '(document:keydown.escape)': 'cerrar.emit()' },
  template: `
    <div
      class="fixed inset-0 z-10 flex items-center justify-center bg-[rgba(23,32,27,0.45)] p-6"
      (click)="cerrar.emit()"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="ficha-titulo"
        (click)="$event.stopPropagation()"
        class="flex max-h-full w-full max-w-[560px] flex-col gap-4 overflow-y-auto rounded-[20px] bg-white p-7"
      >
        <div class="flex items-start justify-between gap-3">
          <div class="flex flex-col gap-1">
            <h2 id="ficha-titulo" class="m-0 font-display text-2xl font-semibold">
              @if (ficha(); as f) {
                {{ f.nombre }} {{ f.apellido }}
              } @else {
                {{ id() ? 'Alumno' : 'Nuevo alumno' }}
              }
            </h2>
            @if (ficha(); as f) {
              <span class="etiqueta self-start" [class]="estado()!.clase">{{
                estado()!.texto
              }}</span>
            }
          </div>
          <button
            #cerrarBtn
            type="button"
            (click)="cerrar.emit()"
            aria-label="Cerrar"
            class="flex size-11 flex-none items-center justify-center rounded-full bg-gris text-texto"
          >
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              aria-hidden="true"
            >
              <path d="M6 6l12 12M18 6 6 18"></path>
            </svg>
          </button>
        </div>

        @if (aviso(); as a) {
          <p class="aviso-ok" role="status">{{ a }}</p>
        }
        @if (error(); as e) {
          <p class="aviso-error text-sm" role="alert">{{ e }}</p>
        }

        @if (id() && !ficha() && !error()) {
          <p class="m-0 text-texto-2" role="status">Cargando…</p>
        } @else {
          <form [formGroup]="form" (ngSubmit)="guardar()" novalidate class="flex flex-col gap-3">
            <div class="grid grid-cols-2 gap-3 max-sm:grid-cols-1">
              <div class="flex flex-col gap-1.5">
                <label for="al-nombre" class="text-sm font-medium">Nombre</label>
                <input
                  id="al-nombre"
                  class="campo"
                  formControlName="nombre"
                  [attr.aria-invalid]="invalido('nombre')"
                />
              </div>
              <div class="flex flex-col gap-1.5">
                <label for="al-apellido" class="text-sm font-medium">Apellido</label>
                <input
                  id="al-apellido"
                  class="campo"
                  formControlName="apellido"
                  [attr.aria-invalid]="invalido('apellido')"
                />
              </div>
              <div class="flex flex-col gap-1.5">
                <label for="al-email" class="text-sm font-medium">Correo</label>
                <input
                  id="al-email"
                  class="campo"
                  type="email"
                  formControlName="email"
                  [attr.aria-invalid]="invalido('email')"
                />
              </div>
              <div class="flex flex-col gap-1.5">
                <label for="al-tel" class="text-sm font-medium">Teléfono</label>
                <input
                  id="al-tel"
                  class="campo"
                  type="tel"
                  formControlName="telefono"
                  [attr.aria-invalid]="invalido('telefono')"
                />
              </div>
            </div>
            @if (form.invalid && form.touched) {
              <p class="m-0 text-[13px] text-peligro">
                Completá nombre, apellido, un correo válido y un teléfono (mínimo 6 dígitos).
              </p>
            }
            <div class="flex flex-wrap items-center justify-between gap-2">
              @if (ficha(); as f) {
                <button
                  type="button"
                  class="text-sm underline"
                  [class]="f.activo ? 'text-peligro' : 'text-acento'"
                  [disabled]="guardando()"
                  (click)="alternarActivo()"
                >
                  {{ f.activo ? 'Dar de baja' : 'Reactivar' }}
                </button>
              } @else {
                <span></span>
              }
              <button
                type="submit"
                class="btn-panel"
                [disabled]="guardando() || (!!ficha() && form.pristine)"
              >
                {{ guardando() ? 'Guardando…' : ficha() ? 'Guardar cambios' : 'Dar de alta' }}
              </button>
            </div>
          </form>

          @if (ficha(); as f) {
            <section class="flex flex-col gap-2" aria-labelledby="h-hist">
              <h3 id="h-hist" class="m-0 text-[15px] font-semibold">Reservas</h3>
              @if (f.reservas.length === 0) {
                <p class="m-0 text-sm text-texto-2">Todavía no tiene reservas.</p>
              }
              <ul class="m-0 flex list-none flex-col p-0">
                @for (r of f.reservas; track r.id) {
                  <li
                    class="flex flex-wrap items-center justify-between gap-2 border-t border-gris-2 py-2.5 text-sm"
                  >
                    <span class="flex flex-col">
                      <span class="font-medium"
                        >{{ r.servicio }} · {{ cuando(r.fecha, r.hora) }}</span
                      >
                      <span class="text-[13px] text-texto-2">con {{ r.profesional }}</span>
                    </span>
                    <span class="etiqueta" [class]="estadoReserva(r.estado).clase">{{
                      estadoReserva(r.estado).texto
                    }}</span>
                  </li>
                }
              </ul>
            </section>
          } @else {
            <p class="m-0 text-[13px] text-texto-2">
              Figura como invitado hasta que confirme su primera reserva. Para anotarlo en una
              clase, usá "Agregar alumno" desde el calendario.
            </p>
          }
        }
      </div>
    </div>
  `,
})
export class FichaAlumno implements OnInit {
  private readonly api = inject(AdminApi);

  /** null = alta de alumno. */
  readonly id = input<string | null>(null);
  readonly cerrar = output<void>();
  /** Se creó o modificó: el listado se recarga. */
  readonly cambio = output<void>();

  protected readonly ficha = signal<FichaCliente | null>(null);
  protected readonly error = signal<string | null>(null);
  protected readonly aviso = signal<string | null>(null);
  protected readonly guardando = signal(false);

  private readonly cerrarBtn = viewChild<ElementRef<HTMLButtonElement>>('cerrarBtn');

  protected readonly estado = computed(() => {
    const f = this.ficha();
    return f ? ETIQUETA_ESTADO_ALUMNO[f.estado] : null;
  });
  protected readonly estadoReserva = (e: string) => ESTADO_RESERVA[e] ?? ESTADO_RESERVA['VENCIDA']!;
  protected readonly cuando = (fecha: string, hora: string) => formatoCuando(fecha, hora);

  protected readonly form = inject(FormBuilder).nonNullable.group({
    nombre: ['', [Validators.required, Validators.maxLength(100)]],
    apellido: ['', [Validators.required, Validators.maxLength(100)]],
    email: ['', [Validators.required, Validators.email, Validators.maxLength(255)]],
    telefono: ['', [Validators.required, Validators.minLength(6), Validators.maxLength(50)]],
  });

  constructor() {
    afterNextRender(() => this.cerrarBtn()?.nativeElement.focus());
  }

  ngOnInit(): void {
    const id = this.id();
    if (id) this.cargar(id);
  }

  protected invalido(campo: keyof DatosAlumno): boolean {
    const c = this.form.controls[campo];
    return c.invalid && c.touched;
  }

  private cargar(id: string): void {
    this.api.alumno(id).subscribe({
      next: (f) => this.mostrar(f),
      error: (e) => this.error.set(mensajeError(e)),
    });
  }

  private mostrar(f: FichaCliente): void {
    this.ficha.set(f);
    this.form.reset({
      nombre: f.nombre,
      apellido: f.apellido,
      email: f.email,
      telefono: f.telefono,
    });
  }

  protected guardar(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    const datos: DatosAlumno = {
      nombre: v.nombre.trim(),
      apellido: v.apellido.trim(),
      email: v.email.trim(),
      telefono: v.telefono.trim(),
    };
    const actual = this.ficha();
    this.guardando.set(true);
    this.error.set(null);
    this.aviso.set(null);
    const op = actual ? this.api.editarAlumno(actual.id, datos) : this.api.crearAlumno(datos);
    op.subscribe({
      next: (r) => {
        this.guardando.set(false);
        this.aviso.set(actual ? 'Cambios guardados.' : 'Alumno dado de alta.');
        this.cambio.emit();
        this.cargar(r.id);
      },
      error: (e) => {
        this.guardando.set(false);
        this.error.set(mensajeError(e));
      },
    });
  }

  protected alternarActivo(): void {
    const f = this.ficha();
    if (!f) return;
    if (
      f.activo &&
      !confirm(`¿Dar de baja a ${f.nombre} ${f.apellido}? Sus reservas no se cancelan.`)
    )
      return;
    this.guardando.set(true);
    this.error.set(null);
    this.api.editarAlumno(f.id, { activo: !f.activo }).subscribe({
      next: () => {
        this.guardando.set(false);
        this.aviso.set(f.activo ? 'Alumno dado de baja.' : 'Alumno reactivado.');
        this.cambio.emit();
        this.cargar(f.id);
      },
      error: (e) => {
        this.guardando.set(false);
        this.error.set(mensajeError(e));
      },
    });
  }
}
