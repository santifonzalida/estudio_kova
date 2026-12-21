import { Component, computed, inject, input, OnInit, output, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { mensajeError } from '../../reserva/errores';
import { AdminApi } from '../admin-api.service';
import { CambiosSerie, ProfesionalAdmin, SerieEditada, SeriePilates } from '../admin.models';

const DIAS = [
  { valor: 1, label: 'Lunes' },
  { valor: 2, label: 'Martes' },
  { valor: 3, label: 'Miércoles' },
  { valor: 4, label: 'Jueves' },
  { valor: 5, label: 'Viernes' },
  { valor: 6, label: 'Sábado' },
  { valor: 7, label: 'Domingo' },
];

/** "2026-12-21" → "21/12". */
function diaMes(fecha: string): string {
  const [, m, d] = fecha.split('-').map(Number);
  return `${d}/${m}`;
}

/**
 * "Editar todas las semanas": cambia una serie semanal y todas sus clases que
 * vienen. Los alumnos fijos se mueven con ella; si cambia el día o la hora, las
 * reservas sueltas se cancelan y se les avisa por correo.
 */
@Component({
  selector: 'app-form-serie',
  imports: [ReactiveFormsModule],
  template: `
    <div class="flex flex-col gap-1">
      <h2 class="m-0 font-display text-[22px] font-semibold">Editar todas las semanas</h2>
      <p class="m-0 text-[13px] text-texto-2">
        Cambia todas las clases que vienen de este horario. Para cambiar una sola fecha, usá "Editar
        clase".
      </p>
    </div>

    @if (serie(); as s) {
      <form [formGroup]="form" (ngSubmit)="guardar()" novalidate class="flex flex-col gap-3.5">
        <p class="m-0 rounded-[10px] bg-fondo px-4 py-3 text-[13px] text-texto-3">
          {{ alumnosTexto(s) }}
        </p>
        <div class="flex flex-col gap-1.5">
          <label for="s-prof" class="text-sm font-medium">Instructor</label>
          <select id="s-prof" class="campo" formControlName="profesionalId">
            @for (p of instructores(); track p.id) {
              <option [ngValue]="p.id">{{ p.nombre }}</option>
            }
          </select>
        </div>
        <div class="grid grid-cols-2 gap-2.5">
          <div class="flex flex-col gap-1.5">
            <label for="s-dia" class="text-sm font-medium">Día</label>
            <select id="s-dia" class="campo" formControlName="diaSemana">
              @for (d of dias; track d.valor) {
                <option [ngValue]="d.valor">{{ d.label }}</option>
              }
            </select>
          </div>
          <div class="flex flex-col gap-1.5">
            <label for="s-hora" class="text-sm font-medium">Hora</label>
            <input
              id="s-hora"
              class="campo"
              type="time"
              formControlName="hora"
              [attr.aria-invalid]="invalido('hora')"
            />
          </div>
        </div>
        @if (mueve()) {
          <p class="m-0 rounded-[10px] bg-pendiente-bg px-4 py-3 text-[13px] text-pendiente">
            Los alumnos fijos se mueven con la clase. Las reservas sueltas o de prueba de las
            próximas clases se cancelan y se les avisa por correo.
          </p>
        }
        <div class="grid grid-cols-2 gap-2.5">
          <div class="flex flex-col gap-1.5">
            <label for="s-dur" class="text-sm font-medium">Duración (min)</label>
            <input
              id="s-dur"
              class="campo"
              type="number"
              min="10"
              max="300"
              formControlName="duracionMin"
              [attr.aria-invalid]="invalido('duracionMin')"
            />
          </div>
          <div class="flex flex-col gap-1.5">
            <label for="s-cupo" class="text-sm font-medium">Cupo</label>
            <input
              id="s-cupo"
              class="campo"
              type="number"
              [min]="minimoCupo()"
              max="100"
              formControlName="cupo"
              [attr.aria-describedby]="s.inscriptos ? 's-cupo-ayuda' : null"
              [attr.aria-invalid]="invalido('cupo')"
            />
          </div>
        </div>
        @if (s.inscriptos) {
          <span id="s-cupo-ayuda" class="-mt-2 text-[13px] text-texto-2"
            >No puede ser menor a {{ s.inscriptos }} (los alumnos fijos).</span
          >
        }
        <div class="flex flex-col gap-1.5">
          <label for="s-sala" class="text-sm font-medium"
            >Sala <span class="font-normal text-texto-2">(opcional)</span></label
          >
          <input id="s-sala" class="campo" type="text" formControlName="sala" maxlength="100" />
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
    } @else if (error(); as e) {
      <p class="aviso-error text-sm" role="alert">{{ e }}</p>
    } @else {
      <p class="m-0 text-texto-2" role="status">Cargando…</p>
    }
  `,
  host: { class: 'flex flex-col gap-4' },
})
export class FormSerie implements OnInit {
  private readonly api = inject(AdminApi);

  readonly serieId = input.required<number>();
  /** Para el selector de instructor (los que dan la clase). */
  readonly profesionales = input<ProfesionalAdmin[]>([]);
  readonly servicioId = input.required<number>();
  readonly guardada = output<string>();
  readonly cancelar = output<void>();

  protected readonly dias = DIAS;
  protected readonly serie = signal<SeriePilates | null>(null);
  protected readonly guardando = signal(false);
  protected readonly error = signal<string | null>(null);
  private readonly valores = signal<{ diaSemana: number; hora: string } | null>(null);

  protected readonly form = inject(FormBuilder).group({
    profesionalId: [0, Validators.required],
    diaSemana: [1, Validators.required],
    hora: ['', Validators.required],
    duracionMin: [50, [Validators.required, Validators.min(10), Validators.max(300)]],
    cupo: [6, [Validators.required, Validators.min(1), Validators.max(100)]],
    sala: [''],
  });

  protected readonly instructores = computed(() => {
    const actual = this.serie()?.profesional.id;
    return this.profesionales().filter(
      (p) => p.id === actual || (p.activo && p.servicios.some((s) => s.id === this.servicioId())),
    );
  });
  protected readonly minimoCupo = computed(() => Math.max(1, this.serie()?.inscriptos ?? 1));
  protected readonly mueve = computed(() => {
    const s = this.serie();
    const v = this.valores();
    return !!s && !!v && (v.diaSemana !== s.diaSemana || v.hora !== s.hora);
  });

  ngOnInit(): void {
    this.form.valueChanges.subscribe((v) =>
      this.valores.set({ diaSemana: v.diaSemana ?? 0, hora: v.hora ?? '' }),
    );
    this.api.seriePilates(this.serieId()).subscribe({
      next: (s) => {
        this.form.controls.cupo.addValidators(Validators.min(Math.max(1, s.inscriptos)));
        this.form.reset({
          profesionalId: s.profesional.id,
          diaSemana: s.diaSemana,
          hora: s.hora,
          duracionMin: s.duracionMin,
          cupo: s.cupo,
          sala: s.sala ?? '',
        });
        this.serie.set(s);
      },
      error: (e) => this.error.set(mensajeError(e)),
    });
  }

  protected alumnosTexto(s: SeriePilates): string {
    if (!s.inscriptos) return 'Este horario todavía no tiene alumnos fijos.';
    return s.inscriptos === 1
      ? 'Este horario tiene 1 alumno fijo.'
      : `Este horario tiene ${s.inscriptos} alumnos fijos.`;
  }

  protected invalido(campo: keyof typeof this.form.controls): boolean {
    const c = this.form.controls[campo];
    return c.invalid && c.touched;
  }

  protected guardar(): void {
    const s = this.serie();
    if (!s) return;
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    const sala = v.sala?.trim() || null;
    const cambios: CambiosSerie = {};
    if (v.profesionalId !== s.profesional.id) cambios.profesionalId = v.profesionalId!;
    if (v.diaSemana !== s.diaSemana) cambios.diaSemana = v.diaSemana!;
    if (v.hora !== s.hora) cambios.hora = v.hora!;
    if (v.duracionMin !== s.duracionMin) cambios.duracionMin = v.duracionMin!;
    if (v.cupo !== s.cupo) cambios.cupo = v.cupo!;
    if (sala !== s.sala) cambios.sala = sala;
    if (!Object.keys(cambios).length) {
      this.cancelar.emit();
      return;
    }
    if (
      this.mueve() &&
      !confirm(
        '¿Cambiar el día u horario de todas las clases que vienen? Las reservas sueltas o de prueba se cancelan y se les avisa por correo.',
      )
    ) {
      return;
    }
    this.guardando.set(true);
    this.error.set(null);
    this.api.editarSeriePilates(s.serieId, cambios).subscribe({
      next: (r) => {
        this.guardando.set(false);
        this.guardada.emit(this.mensaje(r));
      },
      error: (e) => {
        this.guardando.set(false);
        this.error.set(mensajeError(e));
      },
    });
  }

  private mensaje(r: SerieEditada): string {
    const partes = [
      r.clasesActualizadas === 1
        ? 'Guardamos el cambio en 1 clase.'
        : `Guardamos el cambio en ${r.clasesActualizadas} clases.`,
    ];
    if (r.reservasCanceladas) {
      partes.push(
        r.reservasCanceladas === 1
          ? 'Se canceló 1 reserva suelta y se le avisó por correo.'
          : `Se cancelaron ${r.reservasCanceladas} reservas sueltas y se les avisó por correo.`,
      );
    }
    if (r.sinMover.length) {
      const fechas = r.sinMover.map((x) => `${diaMes(x.fecha)} ${x.hora}`).join(', ');
      partes.push(`La clase del ${fechas} quedó como estaba: el horario nuevo ya pasó.`);
    }
    return partes.join(' ');
  }
}
