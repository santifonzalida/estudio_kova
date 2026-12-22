import { Component, effect, inject, input, output, signal, untracked } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { formatoPrecio, hoyEnEstudio } from '../../../core/formato';
import { mensajeError } from '../../reserva/errores';
import { AdminApi } from '../admin-api.service';
import { AlumnoPilates, CuotaAdmin, MedioPago } from '../admin.models';

const MESES = [
  'Enero',
  'Febrero',
  'Marzo',
  'Abril',
  'Mayo',
  'Junio',
  'Julio',
  'Agosto',
  'Septiembre',
  'Octubre',
  'Noviembre',
  'Diciembre',
];

/** "2026-12-01" → "Diciembre 2026". */
export function nombreMes(periodo: string): string {
  const [y, m] = periodo.split('-').map(Number);
  return `${MESES[m - 1]} ${y}`;
}

/** "2026-12-20" → "20/12". */
export function diaMes(fecha: string): string {
  const [, m, d] = fecha.split('-').map(Number);
  return `${d}/${m}`;
}

/** Cuotas de un alumno: registrar el pago de cada mes o deshacerlo. */
@Component({
  selector: 'app-pagos-alumno',
  imports: [ReactiveFormsModule],
  host: { class: 'flex flex-col gap-4' },
  template: `
    @let a = alumno();
    <div class="flex items-start justify-between gap-3">
      <div class="flex flex-col gap-1">
        <h2 id="h-pagos" class="m-0 font-display text-xl font-semibold">Pagos</h2>
        <span class="text-sm text-texto-3">{{ a.cliente.nombre }} {{ a.cliente.apellido }}</span>
      </div>
      <button type="button" class="btn-chico" (click)="cerrar.emit()">Cerrar</button>
    </div>

    @if (error(); as e) {
      <p class="aviso-error text-sm" role="alert">{{ e }}</p>
    }
    @if (aviso(); as m) {
      <p class="aviso-ok" role="status">{{ m }}</p>
    }

    @if (cuotas(); as lista) {
      @if (!lista.length) {
        <p class="m-0 text-[15px] text-texto-2">
          Todavía no tiene cuotas: se crean el mes en que empieza.
        </p>
      }
      <ul class="m-0 flex list-none flex-col gap-3 p-0" aria-labelledby="h-pagos">
        @for (c of lista; track c.id) {
          <li class="flex flex-col gap-2 rounded-xl border border-borde p-3.5">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <strong class="text-[15px]">{{ nombreMes(c.periodo) }}</strong>
              <span class="etiqueta" [class]="claseEstado(c)">{{ textoEstado(c) }}</span>
            </div>
            <span class="text-[13px] text-texto-2">{{ detalle(c) }}</span>

            @if (c.pago; as p) {
              <p class="m-0 text-sm text-texto-3">
                Pagó {{ precio(p.monto) }}
                {{ p.medio === 'EFECTIVO' ? 'en efectivo' : 'por transferencia' }} el
                {{ diaMes(p.fecha) }}
                @if (p.registradoPor) {
                  · lo cargó {{ p.registradoPor }}
                }
              </p>
              @if (p.nota) {
                <p class="m-0 text-[13px] text-texto-2">{{ p.nota }}</p>
              }
              <button
                type="button"
                class="self-start text-[13px] text-texto-2 underline"
                [disabled]="guardando()"
                (click)="deshacer(c)"
              >
                Deshacer pago
              </button>
            } @else if (pagando() === c.id) {
              <form
                [formGroup]="form"
                (ngSubmit)="registrar(c)"
                novalidate
                class="flex flex-col gap-2.5 rounded-xl bg-fondo p-3"
                [attr.aria-label]="'Pago de ' + nombreMes(c.periodo)"
              >
                <fieldset class="m-0 flex gap-2 border-0 p-0">
                  <legend class="mb-1.5 p-0 text-[13px] font-medium">Forma de pago</legend>
                  @for (m of medios; track m.valor) {
                    <label
                      class="flex flex-1 cursor-pointer items-center gap-2 rounded-lg border bg-white px-3 py-2 text-sm"
                      [class]="
                        form.controls.medio.value === m.valor ? 'border-acento' : 'border-borde'
                      "
                    >
                      <input
                        type="radio"
                        formControlName="medio"
                        [value]="m.valor"
                        (change)="proponerMonto(c)"
                      />
                      {{ m.label }}
                    </label>
                  }
                </fieldset>
                <div class="grid grid-cols-2 gap-2">
                  <div class="flex flex-col gap-1">
                    <label for="p-monto" class="text-[13px] font-medium">Monto</label>
                    <input
                      id="p-monto"
                      class="campo h-10"
                      type="number"
                      min="0"
                      step="1"
                      formControlName="monto"
                      [attr.aria-invalid]="
                        form.controls.monto.invalid && form.controls.monto.touched
                      "
                    />
                  </div>
                  <div class="flex flex-col gap-1">
                    <label for="p-fecha" class="text-[13px] font-medium">Fecha</label>
                    <input
                      id="p-fecha"
                      class="campo h-10"
                      type="date"
                      [max]="hoy"
                      formControlName="fecha"
                      [attr.aria-invalid]="
                        form.controls.fecha.invalid && form.controls.fecha.touched
                      "
                    />
                  </div>
                </div>
                <div class="flex flex-col gap-1">
                  <label for="p-nota" class="text-[13px] font-medium"
                    >Nota <span class="font-normal text-texto-2">(opcional)</span></label
                  >
                  <input
                    id="p-nota"
                    class="campo h-10"
                    formControlName="nota"
                    maxlength="200"
                    placeholder="Ej.: descuento por hermana"
                  />
                </div>
                @if (form.invalid && form.touched) {
                  <p class="m-0 text-[13px] text-peligro">
                    Completá el monto (en pesos, sin centavos) y una fecha que no sea futura.
                  </p>
                }
                <div class="flex gap-2">
                  <button type="button" class="btn-chico flex-1" (click)="pagando.set(null)">
                    Cancelar
                  </button>
                  <button type="submit" class="btn-chico-primario flex-1" [disabled]="guardando()">
                    Guardar
                  </button>
                </div>
              </form>
            } @else {
              <button
                type="button"
                class="btn-chico-primario self-start"
                [attr.aria-label]="'Registrar pago de ' + nombreMes(c.periodo)"
                (click)="abrirPago(c)"
              >
                Registrar pago
              </button>
            }
          </li>
        }
      </ul>
    } @else if (!error()) {
      <p class="m-0 text-texto-2" role="status">Cargando…</p>
    }
  `,
})
export class PagosAlumno {
  private readonly api = inject(AdminApi);

  readonly alumno = input.required<AlumnoPilates>();
  /** Se registró o se deshizo un pago: la lista de alumnos se recarga. */
  readonly cambio = output<void>();
  readonly cerrar = output<void>();

  protected readonly hoy = hoyEnEstudio();
  protected readonly medios: { valor: MedioPago; label: string }[] = [
    { valor: 'EFECTIVO', label: 'Efectivo' },
    { valor: 'TRANSFERENCIA', label: 'Transferencia' },
  ];
  protected readonly cuotas = signal<CuotaAdmin[] | null>(null);
  protected readonly pagando = signal<string | null>(null);
  protected readonly guardando = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly aviso = signal<string | null>(null);

  protected readonly form = inject(FormBuilder).nonNullable.group({
    medio: ['EFECTIVO' as MedioPago, Validators.required],
    monto: [
      null as number | null,
      [
        Validators.required,
        Validators.min(0),
        Validators.max(99_999_999),
        Validators.pattern(/^\d+$/),
      ],
    ],
    fecha: [this.hoy, Validators.required],
    nota: [''],
  });

  protected readonly nombreMes = nombreMes;
  protected readonly diaMes = diaMes;
  protected readonly precio = (n: number) => formatoPrecio(n)!;

  constructor() {
    // Al cambiar de alumno se cargan sus cuotas y se cierra el pago a medio cargar.
    effect(() => {
      const id = this.alumno().id;
      untracked(() => {
        this.cuotas.set(null);
        this.pagando.set(null);
        this.aviso.set(null);
        this.cargar(id);
      });
    });
  }

  protected textoEstado(c: CuotaAdmin): string {
    if (c.estado === 'PAGADA') return 'Pagada';
    if (c.estado === 'VENCIDA') return 'Vencida';
    return `Vence el ${diaMes(c.vence)}`;
  }

  protected claseEstado(c: CuotaAdmin): string {
    return c.estado === 'PAGADA'
      ? 'etiqueta-ok'
      : c.estado === 'VENCIDA'
        ? 'etiqueta-peligro'
        : 'etiqueta-pendiente';
  }

  protected detalle(c: CuotaAdmin): string {
    const plan =
      c.clasesSemanales === 1 ? '1 clase por semana' : `${c.clasesSemanales} clases por semana`;
    const clases =
      c.clasesCobradas < c.clasesMes
        ? ` · proporcional: ${c.clasesCobradas} de ${c.clasesMes} clases`
        : '';
    const efectivo = formatoPrecio(c.precioEfectivo);
    const transferencia = formatoPrecio(c.precioTransferencia);
    const precios =
      [efectivo && `${efectivo} efectivo`, transferencia && `${transferencia} transferencia`]
        .filter(Boolean)
        .join(' · ') || 'sin precio cargado';
    return `${plan}${clases} · ${precios}`;
  }

  protected abrirPago(c: CuotaAdmin): void {
    this.aviso.set(null);
    this.error.set(null);
    this.form.reset({ medio: 'EFECTIVO', monto: null, fecha: this.hoy, nota: '' });
    this.proponerMonto(c);
    this.pagando.set(c.id);
  }

  /** El monto sugerido es el precio de la forma de pago elegida. */
  protected proponerMonto(c: CuotaAdmin): void {
    const medio = this.form.controls.medio.value;
    const sugerido = medio === 'EFECTIVO' ? c.precioEfectivo : c.precioTransferencia;
    this.form.controls.monto.setValue(sugerido);
  }

  protected registrar(c: CuotaAdmin): void {
    const v = this.form.getRawValue();
    if (this.form.invalid || v.fecha > this.hoy) {
      this.form.markAllAsTouched();
      if (v.fecha > this.hoy) this.form.controls.fecha.setErrors({ futura: true });
      return;
    }
    this.guardando.set(true);
    this.error.set(null);
    this.api
      .registrarPago(c.id, {
        medio: v.medio,
        monto: v.monto!,
        fecha: v.fecha,
        ...(v.nota.trim() ? { nota: v.nota.trim() } : {}),
      })
      .subscribe({
        next: () => {
          this.guardando.set(false);
          this.pagando.set(null);
          this.aviso.set(`Pago de ${nombreMes(c.periodo)} registrado.`);
          this.cargar(this.alumno().id);
          this.cambio.emit();
        },
        error: (e) => {
          this.guardando.set(false);
          this.error.set(mensajeError(e));
        },
      });
  }

  protected deshacer(c: CuotaAdmin): void {
    if (
      !confirm(`¿Deshacer el pago de ${nombreMes(c.periodo)}? La cuota vuelve a quedar sin pagar.`)
    ) {
      return;
    }
    this.guardando.set(true);
    this.error.set(null);
    this.api.deshacerPago(c.id).subscribe({
      next: () => {
        this.guardando.set(false);
        this.aviso.set(`Se deshizo el pago de ${nombreMes(c.periodo)}.`);
        this.cargar(this.alumno().id);
        this.cambio.emit();
      },
      error: (e) => {
        this.guardando.set(false);
        this.error.set(mensajeError(e));
      },
    });
  }

  private cargar(id: string): void {
    this.error.set(null);
    this.api.cuotasDeAlumno(id).subscribe({
      next: (l) => this.cuotas.set(l),
      error: (e) => this.error.set(mensajeError(e)),
    });
  }
}
