import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AuthService } from '../../../core/auth/auth.service';
import { ESTUDIO } from '../../../core/estudio';
import { LogoEstudio } from '../../landing/logo-estudio';
import { authErrorMessage, safeReturnUrl } from '../auth-error';

@Component({
  selector: 'app-login',
  imports: [ReactiveFormsModule, RouterLink, LogoEstudio],
  templateUrl: './login.html',
})
export class Login {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  protected readonly loading = signal(false);
  protected readonly error = signal<string | null>(null);

  protected readonly form = inject(FormBuilder).nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', Validators.required],
    recordar: [true],
  });

  protected readonly nombreEstudio = `Estudio ${ESTUDIO.nombre}`;

  protected submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.loading.set(true);
    this.error.set(null);

    this.auth.login(this.form.getRawValue()).subscribe({
      next: () => {
        const returnUrl = this.route.snapshot.queryParamMap.get('returnUrl');
        void this.router.navigateByUrl(safeReturnUrl(returnUrl));
      },
      error: (err) => {
        this.error.set(authErrorMessage(err));
        this.loading.set(false);
      },
    });
  }
}
