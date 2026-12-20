import { Component, computed, effect, inject, input, OnInit, output, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, ValidatorFn, Validators } from '@angular/forms';
import { formatoCuando, formatoDuracion, hoyEnEstudio } from '../../../core/formato';
import { mensajeError } from '../../reserva/errores';
import { AdminApi } from '../admin-api.service';
import { ProfesionalAdmin, ServicioAdmin } from '../admin.models';

/** El calendario va de lunes a sábado: un turno en domingo no se vería. */
const noDomingo: ValidatorFn = ({ value }) =>
  value && new Date(`${value}T00:00:00Z`).getUTCDay() === 0 ? { domingo: true } : null;

/** Alta de un turno desde el panel: queda confirmado. */
@Component({
  selector: 'app-form-turno',
  imports: [ReactiveFormsModule],
  template: `
    <form [formGroup]="form" (ngSubmit)="guardar()" novalidate class="flex flex-col gap-3.5">
      <div class="flex flex-col gap-1">
        <h2 class="m-0 font-display text-[22px] font-semibold">Nuevo turno</h2>
        <p class="m-0 text-[13px] text-texto-2">Queda confirmado.</p>
      </div>

      <div class="flex flex-col gap-1.5">
        <label for="t-servicio" class="text-sm font-medium">Servicio</label>
        <select id="t-servicio" class="campo" formControlName="servicioId">
          @for (s of serviciosTurno(); track s.id) {
            <option [ngValue]="s.id">{{ s.nombre }} ({{ duracion(s.duracionMin) }})</option>
          }
        </select>
      </div>
      <div class="flex flex-col gap-1.5">
        <label for="t-prof" class="text-sm font-medium">Profesional</label>
        <select
          id="t-prof"
          class="campo"
          formControlName="profesionalId"
          [attr.aria-invalid]="invalido('profesionalId')"
        >
          <option [ngValue]="null" disabled>Elegí un profesional</option>
          @for (p of profesionalesDelServicio(); track p.id) {
            <option [ngValue]="p.id">{{ p.nombre }}</option>
          }
        </select>
        @if (profesionalesDelServicio().length === 0) {
          <span class="text-[13px] text-texto-2">
            Ningún profesional activo hace este servicio. Asignáselo en Servicios.
          </span>
        }
      </div>

      <div class="grid grid-cols-2 gap-2.5">
        <div class="flex flex-col gap-1.5">
          <label for="t-dia" class="text-sm font-medium">Día</label>
          <input
            id="t-dia"
            class="campo px-2"
            type="date"
            formControlName="fecha"
            [min]="hoy"
            [attr.aria-invalid]="invalido('fecha')"
          />
        </div>
        <div class="flex flex-col gap-1.5">
          <label for="t-hora" class="text-sm font-medium">Hora</label>
          <input
            id="t-hora"
            class="campo px-2"
            type="time"
            formControlName="hora"
            [attr.aria-invalid]="invalido('hora')"
          />
        </div>
      </div>
      @if (form.controls.fecha.hasError('domingo')) {
        <span class="text-[13px] text-peligro">El estudio no abre los domingos.</span>
      } @else if (libres(); as l) {
        <div class="flex flex-col gap-2">
          <span class="text-[13px] text-texto-2">
            {{
              l.length
                ? 'Horarios libres:'
                : 'No quedan horarios libres dentro de su horario de atención. Podés escribir otra hora.'
            }}
          </span>
          @if (l.length) {
            <div class="flex flex-wrap gap-1.5">
              @for (h of l; track h) {
                <button
                  type="button"
                  [class]="h === valores().hora ? 'btn-chico-primario' : 'btn-chico'"
                  [attr.aria-pressed]="h === valores().hora"
                  (click)="form.controls.hora.setValue(h)"
                >
                  {{ h }}
                </button>
              }
            </div>
          }
        </div>
      }

      <div class="grid grid-cols-2 gap-2.5 border-t border-gris-2 pt-3.5">
        <div class="flex flex-col gap-1.5">
          <label for="t-nombre" class="text-sm font-medium">Nombre</label>
          <input
            id="t-nombre"
            class="campo"
            formControlName="nombre"
            autocomplete="off"
            [attr.aria-invalid]="invalido('nombre')"
          />
        </div>
        <div class="flex flex-col gap-1.5">
          <label for="t-apellido" class="text-sm font-medium">Apellido</label>
          <input
            id="t-apellido"
            class="campo"
            formControlName="apellido"
            autocomplete="off"
            [attr.aria-invalid]="invalido('apellido')"
          />
        </div>
      </div>
      <div class="flex flex-col gap-1.5">
        <label for="t-email" class="text-sm font-medium">Correo</label>
        <input
          id="t-email"
          class="campo"
          type="email"
          formControlName="email"
          autocomplete="off"
          [attr.aria-invalid]="invalido('email')"
        />
        <span class="text-[13px] text-texto-2">Si ya existe, se usa su ficha.</span>
      </div>
      <div class="flex flex-col gap-1.5">
        <label for="t-tel" class="text-sm font-medium">Teléfono</label>
        <input
          id="t-tel"
          class="campo"
          type="tel"
          formControlName="telefono"
          autocomplete="off"
          [attr.aria-invalid]="invalido('telefono')"
        />
      </div>

      @if (form.invalid && form.touched) {
        <p class="m-0 text-[13px] text-peligro">Completá todos los campos con valores válidos.</p>
      }
      @if (error(); as e) {
        <p class="aviso-error text-sm" role="alert">{{ e }}</p>
      }
      <div class="flex gap-2">
        <button type="button" class="btn-panel-secundario flex-1" (click)="cancelar.emit()">
          Cancelar
        </button>
        <button type="submit" class="btn-panel flex-1" [disabled]="guardando()">
          {{ guardando() ? 'Guardando…' : 'Guardar' }}
        </button>
      </div>
    </form>
  `,
})
export class FormTurno implements OnInit {
  private readonly api = inject(AdminApi);

  readonly servicios = input.required<ServicioAdmin[]>();
  readonly profesionales = input.required<ProfesionalAdmin[]>();
  readonly fechaInicial = input<string | null>(null);
  /** El que está filtrado en la agenda, si hay uno. */
  readonly profesionalInicial = input<number | null>(null);
  readonly guardado = output<string>();
  readonly cancelar = output<void>();

  protected readonly hoy = hoyEnEstudio();
  protected readonly duracion = formatoDuracion;
  protected readonly guardando = signal(false);
  protected readonly error = signal<string | null>(null);
  /** null = falta elegir profesional o día. */
  protected readonly libres = signal<string[] | null>(null);

  protected readonly form = inject(FormBuilder).group({
    servicioId: [null as number | null, Validators.required],
    profesionalId: [null as number | null, Validators.required],
    fecha: ['', [Validators.required, noDomingo]],
    hora: ['', Validators.required],
    nombre: ['', [Validators.required, Validators.maxLength(100)]],
    apellido: ['', [Validators.required, Validators.maxLength(100)]],
    email: ['', [Validators.required, Validators.email]],
    telefono: ['', [Validators.required, Validators.minLength(6)]],
  });
  protected readonly valores = toSignal(this.form.valueChanges, { initialValue: this.form.value });
  private readonly servicioId = computed(() => this.valores().servicioId ?? null);
  private readonly profesionalId = computed(() => this.valores().profesionalId ?? null);
  private readonly fecha = computed(() => this.valores().fecha || null);

  protected readonly serviciosTurno = computed(() =>
    this.servicios().filter((s) => s.tipo === 'TURNO' && s.activo),
  );
  protected readonly profesionalesDelServicio = computed(() =>
    this.profesionales().filter(
      (p) => p.activo && p.servicios.some((s) => s.id === this.servicioId()),
    ),
  );

  constructor() {
    effect((alLimpiar) => {
      const [servicio, profesional, fecha] = [
        this.servicioId(),
        this.profesionalId(),
        this.fecha(),
      ];
      this.libres.set(null);
      if (!servicio || !profesional || !fecha) return;
      const s = this.api.horasLibres(servicio, profesional, fecha).subscribe({
        next: (l) => this.libres.set(l),
        // Es solo una ayuda: sin ella se puede escribir la hora igual.
        error: () => this.libres.set(null),
      });
      alLimpiar(() => s.unsubscribe());
    });
  }

  ngOnInit(): void {
    const { servicioId, profesionalId } = this.form.controls;
    servicioId.valueChanges.subscribe((id) => {
      const p = this.profesionales().find((x) => x.id === profesionalId.value);
      if (p && !p.servicios.some((s) => s.id === id)) profesionalId.setValue(null);
    });
    const inicial = this.fechaInicial();
    const prof = this.profesionales().find((p) => p.id === this.profesionalInicial());
    // Con un profesional elegido, el primer servicio que él atiende.
    const servicio =
      this.serviciosTurno().find((s) => prof?.servicios.some((x) => x.id === s.id)) ??
      this.serviciosTurno()[0];
    this.form.patchValue({
      servicioId: servicio?.id ?? null,
      fecha: inicial && inicial >= this.hoy ? inicial : this.hoy,
    });
    if (prof && prof.servicios.some((s) => s.id === servicio?.id)) {
      profesionalId.setValue(prof.id);
    }
  }

  protected invalido(campo: keyof typeof this.form.controls): boolean {
    const c = this.form.controls[campo];
    return c.invalid && c.touched;
  }

  protected guardar(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    this.guardando.set(true);
    this.error.set(null);
    this.api
      .crearTurno({
        servicioId: v.servicioId!,
        profesionalId: v.profesionalId!,
        fecha: v.fecha!,
        hora: v.hora!,
        nombre: v.nombre!.trim(),
        apellido: v.apellido!.trim(),
        email: v.email!.trim(),
        telefono: v.telefono!.trim(),
      })
      .subscribe({
        next: (t) =>
          this.guardado.emit(
            `Turno de ${t.cliente.nombre} ${t.cliente.apellido} guardado: ${formatoCuando(t.clase.fecha, t.clase.hora)} hs.`,
          ),
        error: (e) => {
          this.guardando.set(false);
          this.error.set(mensajeError(e));
        },
      });
  }
}
