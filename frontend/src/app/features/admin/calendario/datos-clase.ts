import { Component, ElementRef, inject, input, OnInit, output, signal } from '@angular/core';
import {
  FormBuilder,
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { forkJoin } from 'rxjs';
import { mensajeError } from '../../reserva/errores';
import { AdminApi } from '../admin-api.service';
import { PlanPilates, ServicioAdmin } from '../admin.models';

// Los precios se muestran sin centavos en el sitio: se cargan igual.
const PRECIO = [Validators.min(0), Validators.max(99_999_999), Validators.pattern(/^\d+$/)];

type GrupoPlan = FormGroup<{
  clasesSemanales: FormControl<number>;
  precioEfectivo: FormControl<number | null>;
  precioTransferencia: FormControl<number | null>;
}>;

/**
 * "Datos de la clase": nombre, duración, precios y textos de la clase de
 * Pilates, tal como se ven en el sitio, y la cuota de cada plan mensual. Son
 * los mismos para todas las clases.
 */
@Component({
  selector: 'app-datos-clase',
  imports: [ReactiveFormsModule],
  template: `
    <form [formGroup]="form" (ngSubmit)="guardar()" novalidate class="flex flex-col gap-3.5">
      <div class="flex flex-col gap-1">
        <h2 class="m-0 font-display text-[22px] font-semibold">Datos de la clase</h2>
        <p class="m-0 text-[13px] text-texto-2">
          Son los mismos para todas las clases y se muestran en el sitio de reservas.
        </p>
      </div>

      <div class="flex flex-col gap-1.5">
        <label for="d-nombre" class="text-sm font-medium">Nombre</label>
        <input
          id="d-nombre"
          class="campo"
          formControlName="nombre"
          maxlength="150"
          [attr.aria-invalid]="invalido('nombre')"
        />
      </div>
      <div class="flex flex-col gap-1.5">
        <label for="d-duracion" class="text-sm font-medium">Duración (min)</label>
        <input
          id="d-duracion"
          class="campo"
          type="number"
          min="5"
          max="600"
          formControlName="duracionMin"
          aria-describedby="d-duracion-ayuda"
          [attr.aria-invalid]="invalido('duracionMin')"
        />
        <span id="d-duracion-ayuda" class="text-[13px] text-texto-2"
          >Es la que propone "Nueva clase". Las clases ya creadas mantienen la suya.</span
        >
      </div>
      <fieldset class="m-0 flex flex-col gap-1.5 border-0 p-0">
        <legend class="mb-1.5 p-0 text-sm font-semibold">Clase suelta o de prueba</legend>
        <div class="grid grid-cols-2 gap-2">
          <div class="flex flex-col gap-1.5">
            <label for="d-efectivo" class="text-sm font-medium">Efectivo</label>
            <input
              id="d-efectivo"
              class="campo"
              type="number"
              min="0"
              step="1"
              formControlName="precioEfectivo"
              aria-describedby="d-precio-ayuda"
              [attr.aria-invalid]="invalido('precioEfectivo')"
            />
          </div>
          <div class="flex flex-col gap-1.5">
            <label for="d-transferencia" class="text-sm font-medium">Transferencia</label>
            <input
              id="d-transferencia"
              class="campo"
              type="number"
              min="0"
              step="1"
              formControlName="precioTransferencia"
              aria-describedby="d-precio-ayuda"
              [attr.aria-invalid]="invalido('precioTransferencia')"
            />
          </div>
        </div>
        <span id="d-precio-ayuda" class="text-[13px] text-texto-2"
          >En pesos, sin centavos. Vacío se muestra como "A consultar".</span
        >
      </fieldset>

      <fieldset class="m-0 flex flex-col gap-2.5 border-0 p-0" formArrayName="planes">
        <legend class="mb-1 p-0 text-sm font-semibold">Planes mensuales</legend>
        <p id="d-planes-ayuda" class="m-0 text-[13px] text-texto-2">
          Cuota por mes según las clases por semana. En pesos, sin centavos. Los planes sin precio
          no se muestran en el sitio.
        </p>
        @for (plan of planes(); track plan.id; let i = $index) {
          <div [formGroupName]="i" class="flex flex-col gap-1.5">
            <span class="text-sm font-medium">{{ nombrePlan(plan.clasesSemanales) }}</span>
            <div class="grid grid-cols-2 gap-2">
              <div class="flex flex-col gap-1">
                <label
                  [for]="'p-' + plan.clasesSemanales + '-efectivo'"
                  class="text-[13px] text-texto-2"
                  >Efectivo</label
                >
                <input
                  [id]="'p-' + plan.clasesSemanales + '-efectivo'"
                  class="campo"
                  type="number"
                  min="0"
                  step="1"
                  formControlName="precioEfectivo"
                  aria-describedby="d-planes-ayuda"
                  [attr.aria-invalid]="planInvalido(i, 'precioEfectivo')"
                />
              </div>
              <div class="flex flex-col gap-1">
                <label
                  [for]="'p-' + plan.clasesSemanales + '-transferencia'"
                  class="text-[13px] text-texto-2"
                  >Transferencia</label
                >
                <input
                  [id]="'p-' + plan.clasesSemanales + '-transferencia'"
                  class="campo"
                  type="number"
                  min="0"
                  step="1"
                  formControlName="precioTransferencia"
                  aria-describedby="d-planes-ayuda"
                  [attr.aria-invalid]="planInvalido(i, 'precioTransferencia')"
                />
              </div>
            </div>
          </div>
        }
      </fieldset>
      <div class="flex flex-col gap-1.5">
        <label for="d-desc" class="text-sm font-medium"
          >Descripción corta
          <span class="font-normal text-texto-2">(tarjeta del sitio)</span></label
        >
        <textarea
          id="d-desc"
          class="campo h-auto py-3"
          rows="2"
          maxlength="500"
          formControlName="descripcion"
        ></textarea>
      </div>
      <div class="flex flex-col gap-1.5">
        <label for="d-desc-larga" class="text-sm font-medium"
          >Descripción completa
          <span class="font-normal text-texto-2">(en "más información")</span></label
        >
        <textarea
          id="d-desc-larga"
          class="campo h-auto py-3"
          rows="4"
          maxlength="5000"
          formControlName="descripcionLarga"
        ></textarea>
      </div>
      <div class="flex flex-col gap-1.5">
        <label for="d-incluye" class="text-sm font-medium"
          >Qué incluye <span class="font-normal text-texto-2">(opcional)</span></label
        >
        <textarea
          id="d-incluye"
          class="campo h-auto py-3"
          rows="2"
          maxlength="500"
          formControlName="incluye"
        ></textarea>
      </div>
      <div class="flex flex-col gap-1.5">
        <label for="d-indicaciones" class="text-sm font-medium"
          >Indicaciones para quien reserva
          <span class="font-normal text-texto-2">(opcional)</span></label
        >
        <textarea
          id="d-indicaciones"
          class="campo h-auto py-3"
          rows="2"
          maxlength="500"
          formControlName="indicaciones"
          placeholder="Ej.: Llegá 10 minutos antes."
        ></textarea>
      </div>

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
export class DatosClase implements OnInit {
  private readonly api = inject(AdminApi);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  readonly clase = input.required<ServicioAdmin>();
  readonly planes = input.required<PlanPilates[]>();
  readonly guardada = output<ServicioAdmin>();
  readonly cancelar = output<void>();

  protected readonly guardando = signal(false);
  protected readonly error = signal<string | null>(null);

  private readonly fb = inject(FormBuilder).nonNullable;

  protected readonly form = this.fb.group({
    nombre: ['', [Validators.required, Validators.pattern(/\S/), Validators.maxLength(150)]],
    duracionMin: [
      50 as number | null,
      [Validators.required, Validators.min(5), Validators.max(600), Validators.pattern(/^\d+$/)],
    ],
    precioEfectivo: [null as number | null, PRECIO],
    precioTransferencia: [null as number | null, PRECIO],
    descripcion: [''],
    descripcionLarga: [''],
    incluye: [''],
    indicaciones: [''],
    planes: this.fb.array<GrupoPlan>([]),
  });

  ngOnInit(): void {
    const c = this.clase();
    this.form.reset({
      nombre: c.nombre,
      duracionMin: c.duracionMin,
      precioEfectivo: c.precioEfectivo,
      precioTransferencia: c.precioTransferencia,
      descripcion: c.descripcion,
      descripcionLarga: c.descripcionLarga,
      incluye: c.incluye ?? '',
      indicaciones: c.indicaciones ?? '',
    });
    for (const p of this.planes()) this.form.controls.planes.push(this.grupoPlan(p));
  }

  private grupoPlan(p: PlanPilates): GrupoPlan {
    return this.fb.group({
      clasesSemanales: [p.clasesSemanales],
      precioEfectivo: [p.precioEfectivo, PRECIO],
      precioTransferencia: [p.precioTransferencia, PRECIO],
    });
  }

  protected nombrePlan(n: number): string {
    return n === 1 ? '1 clase por semana' : `${n} clases por semana`;
  }

  protected planInvalido(i: number, campo: 'precioEfectivo' | 'precioTransferencia'): boolean {
    const c = this.form.controls.planes.at(i).controls[campo];
    return c.invalid && c.touched;
  }

  protected invalido(campo: keyof typeof this.form.controls): boolean {
    const c = this.form.controls[campo];
    return c.invalid && c.touched;
  }

  protected guardar(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.host.nativeElement.querySelector<HTMLElement>('form .ng-invalid')?.focus();
      this.error.set('Revisá los datos marcados.');
      return;
    }
    const v = this.form.getRawValue();
    this.guardando.set(true);
    this.error.set(null);
    // Las dos llamadas se pueden repetir sin problema si una falla.
    forkJoin([
      this.api.editarClasePilates({
        nombre: v.nombre.trim(),
        duracionMin: v.duracionMin!,
        precioEfectivo: v.precioEfectivo,
        precioTransferencia: v.precioTransferencia,
        descripcion: v.descripcion.trim(),
        descripcionLarga: v.descripcionLarga.trim(),
        incluye: v.incluye.trim() || null,
        indicaciones: v.indicaciones.trim() || null,
      }),
      this.api.editarPreciosPlanes(v.planes),
    ]).subscribe({
      next: ([s]) => {
        this.guardando.set(false);
        this.guardada.emit(s);
      },
      error: (e) => {
        this.guardando.set(false);
        this.error.set(mensajeError(e));
      },
    });
  }
}
