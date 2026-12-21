import { Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { AuthService } from '../../../core/auth/auth.service';
import { mensajeError } from '../../reserva/errores';
import { AdminApi } from '../admin-api.service';
import { Area, UsuarioAdmin, UsuarioForm } from '../admin.models';

const AREAS: { valor: Area; label: string; ayuda: string; menu: string[] }[] = [
  {
    valor: 'ADMIN',
    label: 'Administración',
    ayuda: 'Todo el panel, con servicios, profesionales y usuarios.',
    menu: [
      'Pilates',
      'Turnos',
      'Clientes',
      'Servicios',
      'Profesionales',
      'Usuarios',
      'Configuración',
    ],
  },
  {
    valor: 'PILATES',
    label: 'Pilates',
    ayuda: 'Resumen, calendario de clases y alumnos de Pilates, y clientes.',
    menu: ['Pilates', 'Clientes', 'Configuración'],
  },
  {
    valor: 'TURNOS',
    label: 'Turnos',
    ayuda: 'Resumen y agenda de turnos, y clientes.',
    menu: ['Turnos', 'Clientes', 'Configuración'],
  },
];

const ETIQUETA_AREA: Record<Area, string> = {
  ADMIN: 'Administración',
  PILATES: 'Pilates',
  TURNOS: 'Turnos',
};

/** Quiénes entran al panel y a qué área. */
@Component({
  selector: 'app-usuarios',
  // Las secciones de la página se separan entre sí (el host es el contenedor).
  host: { class: 'flex flex-col gap-6' },
  imports: [ReactiveFormsModule],
  template: `
    <div class="flex flex-wrap items-end justify-between gap-4">
      <div class="flex flex-col gap-1">
        <h1 class="titulo-panel">Usuarios</h1>
        <p class="m-0 text-[15px] text-texto-2">Quiénes entran al panel y a qué área.</p>
      </div>
      @if (editando()) {
        <button type="button" class="btn-panel" (click)="nuevo()">+ Nuevo usuario</button>
      }
    </div>

    @if (error(); as e) {
      <p class="aviso-error" role="alert">{{ e }}</p>
    }
    @if (aviso(); as a) {
      <p class="aviso-ok" role="status">{{ a }}</p>
    }

    <div class="flex flex-wrap items-start gap-6">
      <section
        class="flex min-w-0 flex-[999_1_420px] flex-col tarjeta"
        aria-label="Usuarios del panel"
      >
        @if (usuarios(); as lista) {
          <ul class="m-0 flex list-none flex-col p-0">
            @for (u of lista; track u.id) {
              <li
                class="flex flex-wrap items-center gap-3 border-t border-gris-2 py-3 first:border-t-0"
                [class.opacity-60]="!u.activo"
              >
                <div class="flex min-w-0 flex-[1_1_220px] flex-col gap-0.5">
                  <span class="text-[15px] font-semibold"
                    >{{ u.nombre }} {{ u.apellido }}
                    @if (u.id === miId()) {
                      <span class="font-normal text-texto-2">(vos)</span>
                    }
                  </span>
                  <span class="text-[13px] break-all text-texto-2">{{ u.email }}</span>
                </div>
                @if (!u.activo) {
                  <span class="etiqueta etiqueta-neutra">Desactivado</span>
                } @else if (u.debeCambiarPassword) {
                  <span class="etiqueta etiqueta-pendiente">Todavía no entró</span>
                }
                <span class="etiqueta" [class]="u.area ? 'etiqueta-ok' : 'etiqueta-neutra'">{{
                  etiquetaArea(u.area)
                }}</span>
                <button
                  type="button"
                  class="btn-chico"
                  [attr.aria-pressed]="editando()?.id === u.id"
                  [attr.aria-label]="'Editar a ' + u.nombre + ' ' + u.apellido"
                  (click)="editar(u)"
                >
                  Editar
                </button>
              </li>
            }
          </ul>
        } @else if (!error()) {
          <p class="m-0 text-texto-2" role="status">Cargando…</p>
        }
      </section>

      <form
        class="flex min-w-0 flex-[1_1_320px] flex-col gap-4 tarjeta"
        [attr.aria-labelledby]="'h-form-usuario'"
        [formGroup]="form"
        (ngSubmit)="guardar()"
        novalidate
      >
        <h2 id="h-form-usuario" class="m-0 font-display text-xl font-semibold">
          {{ editando() ? 'Editar usuario' : 'Nuevo usuario' }}
        </h2>
        @if (errorForm(); as e) {
          <p class="aviso-error text-sm" role="alert">{{ e }}</p>
        }
        <div class="flex flex-wrap gap-3">
          <div class="flex min-w-0 flex-[1_1_140px] flex-col gap-1.5">
            <label for="u-nombre" class="text-sm font-medium">Nombre</label>
            <input
              id="u-nombre"
              class="campo"
              formControlName="nombre"
              autocomplete="off"
              [attr.aria-invalid]="invalido('nombre')"
            />
          </div>
          <div class="flex min-w-0 flex-[1_1_140px] flex-col gap-1.5">
            <label for="u-apellido" class="text-sm font-medium">Apellido</label>
            <input
              id="u-apellido"
              class="campo"
              formControlName="apellido"
              autocomplete="off"
              [attr.aria-invalid]="invalido('apellido')"
            />
          </div>
        </div>
        <div class="flex flex-col gap-1.5">
          <label for="u-email" class="text-sm font-medium">Correo</label>
          <input
            id="u-email"
            type="email"
            class="campo"
            formControlName="email"
            autocomplete="off"
            [attr.aria-invalid]="invalido('email')"
          />
        </div>
        <div class="flex flex-col gap-1.5">
          <label for="u-password" class="text-sm font-medium">{{
            editando() ? 'Contraseña nueva (opcional)' : 'Contraseña inicial'
          }}</label>
          <input
            id="u-password"
            type="password"
            class="campo"
            formControlName="password"
            autocomplete="new-password"
            aria-describedby="u-password-ayuda"
            [attr.aria-invalid]="invalido('password')"
          />
          <span id="u-password-ayuda" class="text-[13px] text-texto-2">
            {{
              editando()
                ? 'Dejala vacía para no cambiarla. Si ponés una, la persona la cambia al entrar.'
                : 'Al menos 8 caracteres. La persona la cambia al entrar por primera vez.'
            }}
          </span>
        </div>
        <fieldset class="m-0 flex flex-col gap-2 border-0 p-0" [disabled]="esUnoMismo()">
          <legend class="mb-1.5 p-0 text-sm font-medium">Área</legend>
          @for (a of areas; track a.valor) {
            <label
              class="flex cursor-pointer items-start gap-3 rounded-[10px] border p-3"
              [class]="
                valores().area === a.valor ? 'border-acento bg-acento-tenue' : 'border-borde'
              "
            >
              <input type="radio" formControlName="area" [value]="a.valor" class="mt-1" />
              <span class="flex flex-col gap-0.5">
                <strong class="text-[15px]">{{ a.label }}</strong>
                <span class="text-[13px] text-texto-2">{{ a.ayuda }}</span>
              </span>
            </label>
          }
          @if (esUnoMismo()) {
            <span class="text-[13px] text-texto-2">No podés cambiar tu propia área.</span>
          }
        </fieldset>
        @if (editando() && !esUnoMismo()) {
          <label class="flex items-center gap-2.5 text-[15px]">
            <input type="checkbox" formControlName="activo" class="size-4" />
            Puede entrar al panel
          </label>
        }
        <p class="m-0 rounded-[10px] bg-fondo px-4 py-3 text-[13px] text-texto-3">
          En el menú ve: {{ menuDelArea() }}.
        </p>
        <div class="flex flex-wrap gap-2.5">
          <button type="submit" class="btn-panel" [disabled]="guardando()">Guardar</button>
          @if (editando()) {
            <button type="button" class="btn-panel-secundario" (click)="nuevo()">Cancelar</button>
          }
        </div>
      </form>
    </div>
  `,
})
export class Usuarios {
  private readonly api = inject(AdminApi);
  private readonly auth = inject(AuthService);

  protected readonly areas = AREAS;
  protected readonly usuarios = signal<UsuarioAdmin[] | null>(null);
  protected readonly editando = signal<UsuarioAdmin | null>(null);
  protected readonly guardando = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly errorForm = signal<string | null>(null);
  protected readonly aviso = signal<string | null>(null);
  private readonly enviado = signal(false);

  protected readonly miId = computed(() => this.auth.user()?.id ?? null);
  protected readonly esUnoMismo = computed(() => this.editando()?.id === this.miId());

  protected readonly form = inject(FormBuilder).nonNullable.group({
    nombre: ['', [Validators.required, Validators.maxLength(100)]],
    apellido: ['', [Validators.required, Validators.maxLength(100)]],
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(8), Validators.maxLength(72)]],
    area: ['TURNOS' as Area, Validators.required],
    activo: [true],
  });
  protected readonly valores = toSignal(this.form.valueChanges, {
    initialValue: this.form.getRawValue(),
  });
  protected readonly menuDelArea = computed(() => {
    const area = AREAS.find((a) => a.valor === this.valores().area) ?? AREAS[0];
    return area.menu.join(', ');
  });

  protected readonly etiquetaArea = (area: Area | null) =>
    area ? ETIQUETA_AREA[area] : 'Sin área';

  constructor() {
    this.cargar();
  }

  protected invalido(campo: 'nombre' | 'apellido' | 'email' | 'password'): boolean {
    return this.enviado() && this.form.controls[campo].invalid;
  }

  protected nuevo(): void {
    this.editando.set(null);
    this.errorForm.set(null);
    this.enviado.set(false);
    this.form.controls.password.setValidators([
      Validators.required,
      Validators.minLength(8),
      Validators.maxLength(72),
    ]);
    this.form.reset();
  }

  protected editar(u: UsuarioAdmin): void {
    this.aviso.set(null);
    this.errorForm.set(null);
    this.enviado.set(false);
    this.editando.set(u);
    this.form.controls.password.setValidators([Validators.minLength(8), Validators.maxLength(72)]);
    this.form.reset({
      nombre: u.nombre,
      apellido: u.apellido,
      email: u.email,
      password: '',
      area: u.area ?? 'TURNOS',
      activo: u.activo,
    });
  }

  protected guardar(): void {
    this.enviado.set(true);
    this.errorForm.set(null);
    this.aviso.set(null);
    if (this.form.invalid) {
      const p = this.form.controls.password;
      this.errorForm.set(
        p.invalid && p.value
          ? 'La contraseña tiene que tener al menos 8 caracteres.'
          : 'Revisá los datos marcados.',
      );
      return;
    }
    const v = this.form.getRawValue();
    const datos: UsuarioForm = {
      nombre: v.nombre.trim(),
      apellido: v.apellido.trim(),
      email: v.email.trim(),
      password: v.password,
      area: v.area,
    };
    const u = this.editando();
    const op = u
      ? this.api.editarUsuario(u.id, {
          nombre: datos.nombre,
          apellido: datos.apellido,
          email: datos.email,
          ...(datos.password ? { password: datos.password } : {}),
          // La propia área y el propio acceso no se tocan (el backend lo rechaza).
          ...(this.esUnoMismo() ? {} : { area: datos.area, activo: v.activo }),
        })
      : this.api.crearUsuario(datos);
    this.guardando.set(true);
    op.subscribe({
      next: (guardado) => {
        this.guardando.set(false);
        this.aviso.set(
          u
            ? `Guardamos los cambios de ${guardado.nombre} ${guardado.apellido}.`
            : `${guardado.nombre} ya puede entrar con su correo y la contraseña inicial.`,
        );
        this.nuevo();
        this.cargar();
      },
      error: (e) => {
        this.guardando.set(false);
        this.errorForm.set(mensajeError(e));
      },
    });
  }

  private cargar(): void {
    this.error.set(null);
    this.api.usuarios().subscribe({
      next: (l) => this.usuarios.set(l),
      error: (e) => this.error.set(mensajeError(e)),
    });
  }
}
