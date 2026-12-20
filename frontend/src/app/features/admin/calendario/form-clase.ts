import { Component, computed, inject, input, OnInit, output, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { hoyEnEstudio } from '../../../core/formato';
import { mensajeError } from '../../reserva/errores';
import { AdminApi } from '../admin-api.service';
import {
  CambiosClase,
  ClaseDetalle,
  NuevaClase,
  ProfesionalAdmin,
  ServicioAdmin,
} from '../admin.models';

/** Alta ("Nueva clase") o edición de una clase. */
@Component({
  selector: 'app-form-clase',
  imports: [ReactiveFormsModule],
  template: `
    <form [formGroup]="form" (ngSubmit)="guardar()" novalidate class="flex flex-col gap-3.5">
      <h2 class="m-0 font-display text-[22px] font-semibold">
        {{ clase() ? 'Editar clase' : 'Nueva clase' }}
      </h2>

      @if (!clase() && serviciosClase().length > 1) {
        <div class="flex flex-col gap-1.5">
          <label for="n-tipo" class="text-sm font-medium">Tipo de clase</label>
          <select id="n-tipo" class="campo" formControlName="servicioId">
            @for (s of serviciosClase(); track s.id) {
              <option [ngValue]="s.id">{{ s.nombre }}</option>
            }
          </select>
        </div>
      } @else if (clase()) {
        <p class="m-0 text-[15px] font-semibold">{{ clase()!.servicio }}</p>
      }

      <div class="flex flex-col gap-1.5">
        <label for="n-prof" class="text-sm font-medium">Instructor</label>
        <select
          id="n-prof"
          class="campo"
          formControlName="profesionalId"
          [attr.aria-invalid]="invalido('profesionalId')"
        >
          <option [ngValue]="null" disabled>Elegí un instructor</option>
          @for (p of profesionalesDelServicio(); track p.id) {
            <option [ngValue]="p.id">{{ p.nombre }}</option>
          }
        </select>
        @if (profesionalesDelServicio().length === 0) {
          <span class="text-[13px] text-texto-2">
            No hay instructores activos. Marcá "Instructor de pilates" en Profesionales.
          </span>
        }
      </div>

      @if (horarioBloqueado()) {
        <p class="m-0 rounded-[10px] bg-pendiente-bg px-3 py-2.5 text-[13px] text-pendiente">
          La clase tiene reservas: para cambiar día u horario, cancelala y creá otra.
        </p>
      }
      <div class="grid grid-cols-2 gap-2.5">
        <div class="flex flex-col gap-1.5">
          <label for="n-dia" class="text-sm font-medium">Día</label>
          <input
            id="n-dia"
            class="campo"
            type="date"
            formControlName="fecha"
            [min]="hoy"
            [attr.aria-invalid]="invalido('fecha')"
          />
        </div>
        <div class="flex flex-col gap-1.5">
          <label for="n-hora" class="text-sm font-medium">Hora</label>
          <input
            id="n-hora"
            class="campo"
            type="time"
            formControlName="hora"
            [attr.aria-invalid]="invalido('hora')"
          />
        </div>
      </div>
      <div class="grid grid-cols-2 gap-2.5">
        <div class="flex flex-col gap-1.5">
          <label for="n-dur" class="text-sm font-medium">Duración (min)</label>
          <input
            id="n-dur"
            class="campo"
            type="number"
            min="10"
            max="300"
            formControlName="duracionMin"
            [attr.aria-invalid]="invalido('duracionMin')"
          />
        </div>
        <div class="flex flex-col gap-1.5">
          <label for="n-cupo" class="text-sm font-medium">Cupo</label>
          <input
            id="n-cupo"
            class="campo"
            type="number"
            [min]="minimoCupo()"
            max="100"
            formControlName="cupo"
            [attr.aria-invalid]="invalido('cupo')"
          />
        </div>
      </div>
      <div class="flex flex-col gap-1.5">
        <label for="n-sala" class="text-sm font-medium"
          >Sala <span class="font-normal text-texto-2">(opcional)</span></label
        >
        <input id="n-sala" class="campo" type="text" formControlName="sala" maxlength="100" />
      </div>
      @if (!clase()) {
        <label class="flex items-center gap-2.5 text-sm text-texto-3">
          <input
            type="checkbox"
            formControlName="repetirSemanal"
            class="size-[18px] accent-acento"
          />
          Repetir todas las semanas
        </label>
      }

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
export class FormClase implements OnInit {
  private readonly api = inject(AdminApi);

  readonly servicios = input<ServicioAdmin[]>([]);
  readonly profesionales = input<ProfesionalAdmin[]>([]);
  /** Si viene, se edita esta clase. */
  readonly clase = input<ClaseDetalle | null>(null);
  readonly fechaInicial = input<string | null>(null);
  readonly guardada = output<string>();
  readonly cancelar = output<void>();

  protected readonly hoy = hoyEnEstudio();
  protected readonly guardando = signal(false);
  protected readonly error = signal<string | null>(null);

  protected readonly form = inject(FormBuilder).group({
    servicioId: [null as number | null, Validators.required],
    profesionalId: [null as number | null, Validators.required],
    fecha: ['', Validators.required],
    hora: ['', Validators.required],
    duracionMin: [50, [Validators.required, Validators.min(10), Validators.max(300)]],
    cupo: [6, [Validators.required, Validators.min(1), Validators.max(100)]],
    sala: [''],
    repetirSemanal: [true],
  });

  private readonly servicioElegido = toSignal(this.form.controls.servicioId.valueChanges, {
    initialValue: null,
  });

  protected readonly serviciosClase = computed(() =>
    this.servicios().filter((s) => s.tipo === 'CLASE' && s.activo),
  );

  protected readonly profesionalesDelServicio = computed(() => {
    const servicioId = this.clase()?.servicioId ?? this.servicioElegido();
    const actual = this.clase()?.profesional.id;
    return this.profesionales().filter(
      (p) => p.id === actual || (p.activo && p.servicios.some((s) => s.id === servicioId)),
    );
  });

  protected readonly horarioBloqueado = computed(() => (this.clase()?.ocupados ?? 0) > 0);
  protected readonly minimoCupo = computed(() => Math.max(1, this.clase()?.ocupados ?? 1));

  ngOnInit(): void {
    const c = this.clase();
    if (c) {
      this.form.patchValue({
        servicioId: c.servicioId,
        profesionalId: c.profesional.id,
        fecha: c.fecha,
        hora: c.hora,
        duracionMin: c.duracionMin,
        cupo: c.cupo,
        sala: c.sala ?? '',
      });
      this.form.controls.cupo.addValidators(Validators.min(c.ocupados));
      if (c.ocupados > 0) {
        this.form.controls.fecha.disable();
        this.form.controls.hora.disable();
        this.form.controls.duracionMin.disable();
      }
    } else {
      const { servicioId, profesionalId, duracionMin } = this.form.controls;
      servicioId.valueChanges.subscribe((id) => {
        const servicio = this.serviciosClase().find((s) => s.id === id);
        if (servicio) duracionMin.setValue(servicio.duracionMin);
        // Quien estaba elegido puede no dictar el servicio nuevo.
        if (!this.profesionalesDelServicio().some((p) => p.id === profesionalId.value)) {
          profesionalId.setValue(null);
        }
      });
      const primero = this.serviciosClase()[0];
      this.form.patchValue({
        servicioId: primero?.id ?? null,
        fecha:
          this.fechaInicial() && this.fechaInicial()! >= this.hoy ? this.fechaInicial() : this.hoy,
      });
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
    const sala = v.sala?.trim() || null;
    this.guardando.set(true);
    this.error.set(null);

    const c = this.clase();
    if (c) {
      const cambios: CambiosClase = {};
      if (v.profesionalId !== c.profesional.id) cambios.profesionalId = v.profesionalId!;
      if (!this.horarioBloqueado()) {
        if (v.fecha !== c.fecha) cambios.fecha = v.fecha!;
        if (v.hora !== c.hora) cambios.hora = v.hora!;
        if (v.duracionMin !== c.duracionMin) cambios.duracionMin = v.duracionMin!;
      }
      if (v.cupo !== c.cupo) cambios.cupo = v.cupo!;
      if (sala !== c.sala) cambios.sala = sala;
      if (Object.keys(cambios).length === 0) {
        this.guardando.set(false);
        this.guardada.emit('No había cambios para guardar.');
        return;
      }
      this.api.editarClase(c.id, cambios).subscribe({
        next: () => this.guardada.emit('Clase actualizada.'),
        error: (e) => this.fallo(e),
      });
      return;
    }

    const nueva: NuevaClase = {
      servicioId: v.servicioId!,
      profesionalId: v.profesionalId!,
      fecha: v.fecha!,
      hora: v.hora!,
      duracionMin: v.duracionMin!,
      cupo: v.cupo!,
      sala,
      repetirSemanal: !!v.repetirSemanal,
    };
    this.api.crearClase(nueva).subscribe({
      next: (creadas) =>
        this.guardada.emit(
          creadas.length === 1
            ? 'Clase creada.'
            : `Se crearon ${creadas.length} clases (una por semana, se siguen generando solas).`,
        ),
      error: (e) => this.fallo(e),
    });
  }

  private fallo(e: unknown): void {
    this.guardando.set(false);
    this.error.set(mensajeError(e));
  }
}
