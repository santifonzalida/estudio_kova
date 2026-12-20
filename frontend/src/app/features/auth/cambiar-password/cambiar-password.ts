import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../../../core/auth/auth.service';
import { mensajeError } from '../../reserva/errores';

/**
 * Cambio de la contraseña propia, dentro de Configuración. Es obligatorio la
 * primera vez que entra alguien con la contraseña inicial que le puso un administrador.
 */
@Component({
  selector: 'app-cambiar-password',
  host: { class: 'flex max-w-[640px] flex-col tarjeta' },
  imports: [ReactiveFormsModule],
  template: `
    <form
      class="flex max-w-[440px] flex-col gap-4"
      aria-labelledby="h-cambiar-password"
      [formGroup]="form"
      (ngSubmit)="guardar()"
      novalidate
    >
      <div class="flex flex-col gap-1">
        <h2 id="h-cambiar-password" class="m-0 font-display text-xl font-semibold">
          Cambiar contraseña
        </h2>
        @if (obligatorio()) {
          <p class="m-0 text-[15px] text-texto-2">
            Es tu primera vez en el panel: elegí una contraseña propia para seguir.
          </p>
        }
      </div>
      @if (error(); as e) {
        <p class="aviso-error" role="alert">{{ e }}</p>
      }
      @if (listo()) {
        <p class="aviso-ok" role="status">Listo, cambiamos tu contraseña.</p>
      }
      <div class="flex flex-col gap-1.5">
        <label for="cp-actual" class="text-sm font-medium">{{
          obligatorio() ? 'Contraseña que te dieron' : 'Contraseña actual'
        }}</label>
        <input
          id="cp-actual"
          type="password"
          class="campo"
          formControlName="actual"
          autocomplete="current-password"
          [attr.aria-invalid]="invalido('actual')"
        />
      </div>
      <div class="flex flex-col gap-1.5">
        <label for="cp-nueva" class="text-sm font-medium">Contraseña nueva</label>
        <input
          id="cp-nueva"
          type="password"
          class="campo"
          formControlName="nueva"
          autocomplete="new-password"
          aria-describedby="cp-nueva-ayuda"
          [attr.aria-invalid]="invalido('nueva')"
        />
        <span id="cp-nueva-ayuda" class="text-[13px] text-texto-2">Al menos 8 caracteres.</span>
      </div>
      <div class="flex flex-col gap-1.5">
        <label for="cp-repetir" class="text-sm font-medium">Repetí la contraseña nueva</label>
        <input
          id="cp-repetir"
          type="password"
          class="campo"
          formControlName="repetir"
          autocomplete="new-password"
          [attr.aria-invalid]="invalido('repetir')"
        />
      </div>
      <button type="submit" class="btn-panel self-start" [disabled]="guardando()">Guardar</button>
    </form>
  `,
})
export class CambiarPassword {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  protected readonly form = inject(FormBuilder).nonNullable.group({
    actual: ['', Validators.required],
    nueva: ['', [Validators.required, Validators.minLength(8), Validators.maxLength(72)]],
    repetir: ['', Validators.required],
  });

  /** Se fija al entrar: después de guardar el perfil ya no tiene la marca. */
  protected readonly obligatorio = signal(this.auth.user()?.debeCambiarPassword ?? false);
  protected readonly guardando = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly listo = signal(false);
  private readonly enviado = signal(false);

  protected invalido(campo: 'actual' | 'nueva' | 'repetir'): boolean {
    return this.enviado() && this.form.controls[campo].invalid;
  }

  protected guardar(): void {
    this.enviado.set(true);
    this.error.set(null);
    this.listo.set(false);
    const { actual, nueva, repetir } = this.form.getRawValue();
    if (this.form.invalid) {
      this.error.set(
        this.form.controls.nueva.invalid && nueva
          ? 'La contraseña nueva tiene que tener al menos 8 caracteres.'
          : 'Completá los tres campos.',
      );
      return;
    }
    if (nueva !== repetir) {
      this.error.set('Las dos contraseñas nuevas no coinciden.');
      return;
    }
    this.guardando.set(true);
    this.auth.cambiarPassword(actual, nueva).subscribe({
      next: () => {
        this.guardando.set(false);
        this.form.reset();
        this.enviado.set(false);
        if (this.obligatorio()) {
          void this.router.navigateByUrl(this.auth.inicio());
        } else {
          this.listo.set(true);
        }
      },
      error: (e) => {
        this.guardando.set(false);
        this.error.set(mensajeError(e));
      },
    });
  }
}
