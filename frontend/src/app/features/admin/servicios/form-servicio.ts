import {
  Component,
  computed,
  effect,
  ElementRef,
  inject,
  input,
  output,
  signal,
  untracked,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { mensajeError } from '../../reserva/errores';
import { TipoServicio } from '../../reserva/reserva.models';
import { AdminApi } from '../admin-api.service';
import { CategoriaAdmin, ProfesionalAdmin, ServicioAdmin, ServicioForm } from '../admin.models';

/** Qué muestra el formulario: un servicio a editar, o un alta en una categoría. */
export interface Edicion {
  servicio: ServicioAdmin | null;
  categoriaId: number | null;
}

// Los precios se muestran sin centavos en el sitio: se cargan igual.
const PRECIO = [Validators.min(0), Validators.max(99_999_999), Validators.pattern(/^\d+$/)];

const entero = (min: number, max: number) => [
  Validators.required,
  Validators.min(min),
  Validators.max(max),
  Validators.pattern(/^\d+$/),
];

/** Alta y edición de un servicio. */
@Component({
  selector: 'app-form-servicio',
  imports: [ReactiveFormsModule],
  template: `
    @let s = edicion().servicio;
    <form [formGroup]="form" (ngSubmit)="guardar()" novalidate class="flex flex-col gap-3.5">
      <h2 class="m-0 font-display text-[22px] font-semibold">
        {{ s ? 'Editar servicio' : 'Nuevo servicio' }}
      </h2>

      <div class="flex flex-col gap-1.5">
        <label for="s-nombre" class="text-sm font-medium">Nombre</label>
        <input
          id="s-nombre"
          class="campo"
          type="text"
          formControlName="nombre"
          placeholder="Ej.: Yoga"
          [attr.aria-invalid]="invalido('nombre')"
        />
        @if (invalido('nombre')) {
          <span class="text-[13px] text-peligro">Ingresá el nombre.</span>
        }
      </div>

      <div class="flex flex-col gap-1.5">
        <label for="s-categoria" class="text-sm font-medium">Categoría</label>
        <select
          id="s-categoria"
          class="campo"
          formControlName="categoriaId"
          [attr.aria-invalid]="invalido('categoriaId')"
        >
          <option [ngValue]="null" disabled>Elegí una categoría</option>
          @for (c of categorias(); track c.id) {
            <option [ngValue]="c.id">{{ c.nombre }}{{ c.activa ? '' : ' (inactiva)' }}</option>
          }
        </select>
        @if (invalido('categoriaId')) {
          <span class="text-[13px] text-peligro">Elegí una categoría.</span>
        }
      </div>

      @if (permiteClases()) {
        <fieldset class="m-0 flex flex-col gap-2.5 border-0 p-0">
          <legend class="mb-2 text-sm font-medium">Tipo</legend>
          @for (t of tipos; track t.valor) {
            <label class="flex items-start gap-2.5 text-sm">
              <input
                type="radio"
                class="mt-0.5 size-[18px] flex-none accent-acento"
                formControlName="tipo"
                [value]="t.valor"
              />
              <span class="flex flex-col">
                <strong class="font-medium">{{ t.label }}</strong>
                <span class="text-[13px] text-texto-2">{{ t.ayuda }}</span>
              </span>
            </label>
          }
          @if (s) {
            <span class="text-[13px] text-texto-2"
              >Para cambiarlo, el servicio no puede tener clases ni turnos por venir.</span
            >
          }
        </fieldset>
      } @else if (categoriaId() !== null) {
        <p class="m-0 text-sm text-texto-2">
          Tipo: <strong class="text-texto">Turno</strong>. {{ tipos[1]!.ayuda }}
        </p>
      }

      <div class="flex flex-col gap-1.5">
        <label for="s-duracion" class="text-sm font-medium">Duración (minutos)</label>
        <input
          id="s-duracion"
          class="campo"
          type="number"
          min="5"
          max="600"
          formControlName="duracionMin"
          [attr.aria-invalid]="invalido('duracionMin')"
        />
        @if (invalido('duracionMin')) {
          <span class="text-[13px] text-peligro">Ingresá entre 5 y 600 minutos.</span>
        } @else if (s?.tipo === 'CLASE') {
          <span class="text-[13px] text-texto-2">Las clases ya creadas mantienen su duración.</span>
        }
      </div>

      @if (esTurno()) {
        <div class="grid grid-cols-2 gap-2">
          <div class="flex flex-col gap-1.5">
            <label for="s-margen" class="text-sm font-medium">Margen después (min)</label>
            <input
              id="s-margen"
              class="campo"
              type="number"
              min="0"
              max="240"
              step="5"
              formControlName="margenMin"
              [attr.aria-invalid]="invalido('margenMin')"
            />
            <span class="text-[13px] text-texto-2">Para limpiar o preparar.</span>
          </div>
          <div class="flex flex-col gap-1.5">
            <label for="s-anticipacion" class="text-sm font-medium">Anticipación (horas)</label>
            <input
              id="s-anticipacion"
              class="campo"
              type="number"
              min="0"
              max="720"
              formControlName="anticipacionMinHoras"
              [attr.aria-invalid]="invalido('anticipacionMinHoras')"
            />
            <span class="text-[13px] text-texto-2">Mínima para reservar en el sitio.</span>
          </div>
        </div>
        @if (invalido('margenMin') || invalido('anticipacionMinHoras')) {
          <span class="text-[13px] text-peligro">
            Ingresá un margen de 0 a 240 minutos y una anticipación de 0 a 720 horas.
          </span>
        }
      }

      <div class="flex flex-col gap-1.5">
        <div class="grid grid-cols-2 gap-2">
          <div class="flex flex-col gap-1.5">
            <label for="s-efectivo" class="text-sm font-medium">Precio efectivo</label>
            <input
              id="s-efectivo"
              class="campo"
              type="number"
              min="0"
              step="1"
              formControlName="precioEfectivo"
              aria-describedby="s-precio-ayuda"
              [attr.aria-invalid]="invalido('precioEfectivo')"
            />
          </div>
          <div class="flex flex-col gap-1.5">
            <label for="s-transferencia" class="text-sm font-medium">Transferencia</label>
            <input
              id="s-transferencia"
              class="campo"
              type="number"
              min="0"
              step="1"
              formControlName="precioTransferencia"
              aria-describedby="s-precio-ayuda"
              [attr.aria-invalid]="invalido('precioTransferencia')"
            />
          </div>
        </div>
        @if (invalido('precioEfectivo') || invalido('precioTransferencia')) {
          <span class="text-[13px] text-peligro">Ingresá el precio en pesos, sin centavos.</span>
        }
        <span id="s-precio-ayuda" class="text-[13px] text-texto-2"
          >Vacío se muestra como "A consultar".</span
        >
      </div>

      <div class="flex flex-col gap-1.5">
        <label for="s-desc" class="text-sm font-medium"
          >Descripción corta
          <span class="font-normal text-texto-2">(tarjeta del sitio)</span></label
        >
        <textarea
          id="s-desc"
          class="campo h-auto py-3"
          rows="2"
          maxlength="500"
          formControlName="descripcion"
        ></textarea>
      </div>
      <div class="flex flex-col gap-1.5">
        <label for="s-desc-larga" class="text-sm font-medium"
          >Descripción completa
          <span class="font-normal text-texto-2">(en "más información")</span></label
        >
        <textarea
          id="s-desc-larga"
          class="campo h-auto py-3"
          rows="4"
          maxlength="5000"
          formControlName="descripcionLarga"
        ></textarea>
      </div>
      <div class="flex flex-col gap-1.5">
        <label for="s-incluye" class="text-sm font-medium"
          >Qué incluye <span class="font-normal text-texto-2">(opcional)</span></label
        >
        <textarea
          id="s-incluye"
          class="campo h-auto py-3"
          rows="2"
          maxlength="500"
          formControlName="incluye"
        ></textarea>
      </div>
      <div class="flex flex-col gap-1.5">
        <label for="s-indicaciones" class="text-sm font-medium"
          >Indicaciones para quien reserva
          <span class="font-normal text-texto-2">(opcional)</span></label
        >
        <textarea
          id="s-indicaciones"
          class="campo h-auto py-3"
          rows="2"
          maxlength="500"
          formControlName="indicaciones"
          placeholder="Ej.: Llegá 10 minutos antes."
        ></textarea>
      </div>

      <fieldset class="m-0 flex flex-col gap-2 border-0 p-0">
        <legend class="mb-2 text-sm font-medium">Profesionales que lo realizan</legend>
        @for (p of opciones(); track p.id) {
          <label class="flex items-center gap-2.5 text-sm">
            <input
              type="checkbox"
              class="size-[18px] accent-acento"
              [checked]="elegidos().has(p.id)"
              (change)="alternarProfesional(p.id)"
            />
            {{ p.nombre }}{{ p.activo ? '' : ' (inactivo)' }}
          </label>
        } @empty {
          <span class="text-[13px] text-texto-2"
            >Todavía no hay profesionales. Podés asignarlos más adelante.</span
          >
        }
      </fieldset>

      @if (error(); as e) {
        <p class="aviso-error text-sm" role="alert">{{ e }}</p>
      }
      <div class="flex gap-2">
        @if (s) {
          <button type="button" class="btn-panel-secundario flex-1" (click)="cancelar.emit()">
            Cancelar
          </button>
        }
        <button type="submit" class="btn-panel flex-1" [disabled]="guardando()">
          {{ guardando() ? 'Guardando…' : 'Guardar' }}
        </button>
      </div>
    </form>
  `,
})
export class FormServicio {
  private readonly api = inject(AdminApi);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  readonly edicion = input.required<Edicion>();
  readonly categorias = input.required<CategoriaAdmin[]>();
  readonly profesionales = input.required<ProfesionalAdmin[]>();
  readonly guardado = output<ServicioAdmin>();
  readonly cancelar = output<void>();

  protected readonly elegidos = signal(new Set<number>());
  protected readonly guardando = signal(false);
  protected readonly error = signal<string | null>(null);

  protected readonly tipos: { valor: TipoServicio; label: string; ayuda: string }[] = [
    {
      valor: 'CLASE',
      label: 'Clase',
      ayuda: 'Horario fijo y cupo para varias personas. Se reserva desde el sitio.',
    },
    {
      valor: 'TURNO',
      label: 'Turno',
      ayuda: 'Una persona con una profesional. Se reserva online según sus horarios.',
    },
  ];

  private readonly fb = inject(FormBuilder);
  protected readonly form = this.fb.group({
    nombre: this.fb.nonNullable.control('', [
      Validators.required,
      Validators.pattern(/\S/),
      Validators.maxLength(150),
    ]),
    categoriaId: [null as number | null, Validators.required],
    tipo: this.fb.nonNullable.control<TipoServicio>('TURNO'),
    duracionMin: [
      60 as number | null,
      [Validators.required, Validators.min(5), Validators.max(600), Validators.pattern(/^\d+$/)],
    ],
    margenMin: [0 as number | null, entero(0, 240)],
    anticipacionMinHoras: [2 as number | null, entero(0, 720)],
    precioEfectivo: [null as number | null, PRECIO],
    precioTransferencia: [null as number | null, PRECIO],
    descripcion: this.fb.nonNullable.control(''),
    descripcionLarga: this.fb.nonNullable.control(''),
    incluye: this.fb.nonNullable.control(''),
    indicaciones: this.fb.nonNullable.control(''),
  });

  private readonly tipo = toSignal(this.form.controls.tipo.valueChanges, {
    initialValue: this.form.controls.tipo.value,
  });
  protected readonly categoriaId = toSignal(this.form.controls.categoriaId.valueChanges, {
    initialValue: null,
  });
  /** En las demás categorías el tipo no se elige: es siempre turno. */
  protected readonly permiteClases = computed(() => this.admiteClases(this.categoriaId()));
  protected readonly esTurno = computed(() => this.tipo() === 'TURNO');

  /** Activos, más los inactivos que ya estaban asignados. */
  protected readonly opciones = computed(() =>
    this.profesionales().filter((p) => p.activo || this.elegidos().has(p.id)),
  );

  constructor() {
    this.form.controls.categoriaId.valueChanges.subscribe((id) =>
      untracked(() =>
        this.form.controls.tipo.setValue(
          this.admiteClases(id) ? (this.edicion().servicio?.tipo ?? 'CLASE') : 'TURNO',
        ),
      ),
    );
    // Cada vez que la página pide otra edición, se vuelve a cargar el formulario.
    effect(() => {
      const { servicio: s, categoriaId } = this.edicion();
      this.error.set(null);
      this.form.reset({
        nombre: s?.nombre ?? '',
        categoriaId: s?.categoria.id ?? categoriaId,
        tipo: s?.tipo ?? (untracked(() => this.admiteClases(categoriaId)) ? 'CLASE' : 'TURNO'),
        duracionMin: s?.duracionMin ?? 60,
        margenMin: s?.margenMin ?? 0,
        anticipacionMinHoras: s?.anticipacionMinHoras ?? 2,
        precioEfectivo: s?.precioEfectivo ?? null,
        precioTransferencia: s?.precioTransferencia ?? null,
        descripcion: s?.descripcion ?? '',
        descripcionLarga: s?.descripcionLarga ?? '',
        incluye: s?.incluye ?? '',
        indicaciones: s?.indicaciones ?? '',
      });
      this.elegidos.set(new Set(s?.profesionales.map((p) => p.id)));
    });
  }

  private admiteClases(categoriaId: number | null): boolean {
    return this.categorias().some((c) => c.id === categoriaId && c.permiteClases);
  }

  protected invalido(campo: keyof typeof this.form.controls): boolean {
    const c = this.form.controls[campo];
    return c.invalid && c.touched;
  }

  protected alternarProfesional(id: number): void {
    this.elegidos.update((s) => {
      const n = new Set(s);
      if (!n.delete(id)) n.add(id);
      return n;
    });
  }

  protected guardar(): void {
    if (!this.esTurno()) {
      // Ocultos en las clases: lo que haya quedado escrito no puede frenar el guardado.
      this.form.patchValue({ margenMin: 0, anticipacionMinHoras: 2 });
    }
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      // El formulario es largo: el error puede haber quedado fuera de la vista.
      this.host.nativeElement.querySelector<HTMLElement>('form .ng-invalid')?.focus();
      return;
    }
    const actual = this.edicion().servicio;
    const v = this.form.getRawValue();
    const datos: ServicioForm = {
      categoriaId: v.categoriaId!,
      nombre: v.nombre.trim(),
      duracionMin: v.duracionMin!,
      precioEfectivo: v.precioEfectivo,
      precioTransferencia: v.precioTransferencia,
      descripcion: v.descripcion.trim(),
      descripcionLarga: v.descripcionLarga.trim(),
      incluye: v.incluye.trim() || null,
      indicaciones: v.indicaciones.trim() || null,
      profesionalIds: [...this.elegidos()],
      ...(this.esTurno() && {
        margenMin: v.margenMin!,
        anticipacionMinHoras: v.anticipacionMinHoras!,
      }),
    };
    this.guardando.set(true);
    this.error.set(null);
    const op = actual
      ? this.api.editarServicio(actual.id, {
          ...datos,
          ...(v.tipo !== actual.tipo && { tipo: v.tipo }),
        })
      : this.api.crearServicio({ ...datos, tipo: v.tipo });
    op.subscribe({
      next: (s) => {
        this.guardando.set(false);
        this.guardado.emit(s);
      },
      error: (e) => {
        this.guardando.set(false);
        this.error.set(mensajeError(e));
      },
    });
  }
}
