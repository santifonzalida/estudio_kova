import { Component, inject, input, OnInit, output } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { DatosReservaForm } from '../reserva/reserva.models';

/** id del formulario: el botón "Reservar como invitado" está en el resumen. */
export const FORM_RESERVA_ID = 'form-reserva';

/** Paso 3: datos de la persona que reserva como invitada. */
@Component({
  selector: 'app-paso-datos',
  imports: [ReactiveFormsModule],
  template: `
    <form
      [id]="formId"
      [formGroup]="form"
      (ngSubmit)="submit()"
      novalidate
      class="flex flex-col gap-[18px] rounded-[18px] border border-borde bg-white p-7"
    >
      <button type="button" (click)="volver.emit()" class="link-volver py-0">
        ← Cambiar horario
      </button>
      <div class="flex flex-col gap-1.5">
        <h2 class="m-0 font-display text-[30px] font-semibold">Tus datos</h2>
        <p class="m-0 text-[15px] text-texto-2">
          Reservás como invitado. Te enviamos un correo para confirmar
          {{ esTurno() ? 'tu turno' : 'tu lugar' }}.
        </p>
      </div>

      <div class="grid grid-cols-[repeat(auto-fit,minmax(240px,1fr))] gap-4">
        <div class="flex flex-col gap-1.5">
          <label for="f-nombre" class="text-sm font-medium">Nombre</label>
          <input
            id="f-nombre"
            class="campo"
            type="text"
            autocomplete="given-name"
            formControlName="nombre"
            [attr.aria-invalid]="invalido('nombre')"
            aria-describedby="f-nombre-err"
          />
          @if (invalido('nombre')) {
            <span id="f-nombre-err" class="text-[13px] text-peligro">Ingresá tu nombre.</span>
          }
        </div>
        <div class="flex flex-col gap-1.5">
          <label for="f-apellido" class="text-sm font-medium">Apellido</label>
          <input
            id="f-apellido"
            class="campo"
            type="text"
            autocomplete="family-name"
            formControlName="apellido"
            [attr.aria-invalid]="invalido('apellido')"
            aria-describedby="f-apellido-err"
          />
          @if (invalido('apellido')) {
            <span id="f-apellido-err" class="text-[13px] text-peligro">Ingresá tu apellido.</span>
          }
        </div>
        <div class="flex flex-col gap-1.5">
          <label for="f-tel" class="text-sm font-medium">Teléfono</label>
          <input
            id="f-tel"
            class="campo"
            type="tel"
            autocomplete="tel"
            formControlName="telefono"
            [attr.aria-invalid]="invalido('telefono')"
            aria-describedby="f-tel-err"
          />
          @if (invalido('telefono')) {
            <span id="f-tel-err" class="text-[13px] text-peligro"
              >Ingresá un teléfono de contacto.</span
            >
          }
        </div>
        <div class="flex flex-col gap-1.5">
          <label for="f-email" class="text-sm font-medium">Correo electrónico</label>
          <input
            id="f-email"
            class="campo"
            type="email"
            autocomplete="email"
            formControlName="email"
            [attr.aria-invalid]="invalido('email')"
            aria-describedby="f-email-err"
          />
          @if (invalido('email')) {
            <span id="f-email-err" class="text-[13px] text-peligro">Ingresá un correo válido.</span>
          }
        </div>
      </div>

      <label class="flex items-center gap-2.5 text-sm text-texto-3">
        <input type="checkbox" formControlName="primeraVez" class="size-[18px] accent-acento" />
        {{ esTurno() ? 'Es mi primera vez en el estudio' : 'Es mi primera clase en el estudio' }}
      </label>

      @if (error(); as e) {
        <p role="alert" class="m-0 rounded-xl bg-[#fbe9e6] px-4 py-3 text-[15px] text-peligro">
          {{ e }}
        </p>
      }

      <p class="m-0 text-[13px] leading-normal text-texto-2">
        {{ esTurno() ? 'Tu turno' : 'Tu lugar' }} queda <strong>pendiente</strong> hasta que lo
        confirmes desde el correo. Si no lo confirmás a tiempo, se libera para otra persona.
      </p>
    </form>
  `,
})
export class PasoDatos implements OnInit {
  /** Lo que ya había escrito, si volvió a cambiar el horario. */
  readonly inicial = input<DatosReservaForm | null>(null);
  readonly esTurno = input(false);
  readonly error = input<string | null>(null);
  /** Cada cambio del formulario, para conservarlo al volver al paso 2. */
  readonly borrador = output<DatosReservaForm>();
  readonly enviar = output<DatosReservaForm>();
  readonly volver = output<void>();

  protected readonly formId = FORM_RESERVA_ID;
  protected readonly form = inject(FormBuilder).nonNullable.group({
    nombre: ['', [Validators.required, Validators.maxLength(80)]],
    apellido: ['', [Validators.required, Validators.maxLength(80)]],
    telefono: ['', [Validators.required, Validators.maxLength(30)]],
    email: ['', [Validators.required, Validators.email, Validators.maxLength(254)]],
    primeraVez: [false],
  });

  constructor() {
    this.form.valueChanges
      .pipe(takeUntilDestroyed())
      .subscribe(() => this.borrador.emit(this.form.getRawValue()));
  }

  ngOnInit(): void {
    const inicial = this.inicial();
    if (inicial) this.form.setValue(inicial, { emitEvent: false });
  }

  protected invalido(campo: keyof DatosReservaForm): boolean {
    const c = this.form.controls[campo];
    return c.invalid && c.touched;
  }

  protected submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    this.enviar.emit({
      nombre: v.nombre.trim(),
      apellido: v.apellido.trim(),
      telefono: v.telefono.trim(),
      email: v.email.trim(),
      primeraVez: v.primeraVez,
    });
  }
}
