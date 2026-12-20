import { Component, computed, inject, signal } from '@angular/core';
import { forkJoin } from 'rxjs';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { iniciales } from '../../../core/formato';
import { mensajeError } from '../../reserva/errores';
import { AdminApi } from '../admin-api.service';
import { ProfesionalAdmin, ProfesionalForm, ServicioAdmin } from '../admin.models';
import { AgendaDialogo } from './agenda-dialogo';

@Component({
  selector: 'app-profesionales',
  // Las secciones de la página se separan entre sí (el host es el contenedor).
  host: { class: 'flex flex-col gap-6' },
  imports: [ReactiveFormsModule, AgendaDialogo],
  template: `
    <div class="flex flex-wrap items-end justify-between gap-4">
      <div class="flex flex-col gap-1">
        <h1 class="titulo-panel">Profesionales</h1>
        <p class="m-0 text-[15px] text-texto-2">Quienes dictan clases y atienden en el estudio.</p>
      </div>
      <button type="button" class="btn-panel-secundario" (click)="agenda.set({ de: null })">
        Feriados y cierres
      </button>
    </div>

    @if (error(); as e) {
      <p class="aviso-error" role="alert">{{ e }}</p>
    }

    <div class="flex flex-wrap items-start gap-5">
      <section
        aria-label="Listado de profesionales"
        class="grid min-w-0 flex-[999_1_460px] grid-cols-[repeat(auto-fill,minmax(240px,1fr))] gap-4"
      >
        @for (p of lista(); track p.id) {
          <article class="flex flex-col gap-3.5 tarjeta" [class.opacity-70]="!p.activo">
            <div class="flex items-center gap-3">
              <div
                class="flex size-12 flex-none items-center justify-center rounded-full bg-acento-suave font-semibold text-acento"
                aria-hidden="true"
              >
                {{ iniciales(p.nombre) }}
              </div>
              <div class="flex min-w-0 flex-col gap-0.5">
                <h2 class="m-0 text-base font-semibold">{{ p.nombre }}</h2>
                <span class="text-[13px] text-texto-2">{{ p.especialidad || serviciosDe(p) }}</span>
              </div>
            </div>
            <div class="flex gap-4 text-[13px] text-texto-3">
              <span
                ><strong>{{ p.clasesSemana }}</strong> clases/semana</span
              >
              <span
                ><strong>{{ p.alumnos }}</strong> alumnos</span
              >
            </div>
            @if (!p.mostrarEnSitio) {
              <span class="etiqueta etiqueta-neutra self-start">No se muestra en el sitio</span>
            }
            <div class="flex items-center justify-between border-t border-gris-2 pt-3">
              <button
                type="button"
                role="switch"
                [attr.aria-checked]="p.activo"
                [attr.aria-label]="'Activo: ' + p.nombre"
                [disabled]="cambiando().has(p.id)"
                (click)="alternarActivo(p)"
                class="flex min-h-11 items-center gap-2 text-[13px] text-texto-3"
              >
                <span
                  class="inline-flex h-6 w-10 rounded-xl p-0.5"
                  [class]="p.activo ? 'justify-end bg-acento' : 'justify-start bg-[#b9c0bb]'"
                  aria-hidden="true"
                >
                  <span class="size-5 rounded-full bg-white"></span>
                </span>
                {{ p.activo ? 'Activo' : 'Inactivo' }}
              </button>
              <span class="flex gap-3">
                <button
                  type="button"
                  class="min-h-11 text-sm text-acento underline"
                  [attr.aria-label]="'Horarios de ' + p.nombre"
                  (click)="agenda.set({ de: p })"
                >
                  Horarios
                </button>
                <button
                  type="button"
                  class="min-h-11 text-sm text-acento underline"
                  [attr.aria-label]="'Editar ' + p.nombre"
                  (click)="editar(p)"
                >
                  Editar
                </button>
              </span>
            </div>
          </article>
        } @empty {
          @if (cargado()) {
            <p class="m-0 text-texto-2">
              Todavía no hay profesionales. Dalos de alta desde el formulario.
            </p>
          }
        }
      </section>

      <aside class="flex min-w-0 flex-[1_1_320px] flex-col tarjeta">
        <form [formGroup]="form" (ngSubmit)="guardar()" novalidate class="flex flex-col gap-3.5">
          <h2 class="m-0 font-display text-[22px] font-semibold">
            {{ editando() ? 'Editar profesional' : 'Alta de profesional' }}
          </h2>
          <div class="flex flex-col gap-1.5">
            <label for="p-nombre" class="text-sm font-medium">Nombre y apellido</label>
            <input
              id="p-nombre"
              class="campo"
              type="text"
              formControlName="nombre"
              [attr.aria-invalid]="invalido('nombre')"
            />
            @if (invalido('nombre')) {
              <span class="text-[13px] text-peligro">Ingresá el nombre.</span>
            }
          </div>
          <div class="flex flex-col gap-1.5">
            <label for="p-esp" class="text-sm font-medium"
              >Especialidad
              <span class="font-normal text-texto-2">(se muestra en el sitio)</span></label
            >
            <input
              id="p-esp"
              class="campo"
              type="text"
              formControlName="especialidad"
              placeholder="Ej.: Instructora de pilates"
            />
          </div>
          <div class="flex flex-col gap-1.5">
            <label for="p-email" class="text-sm font-medium">Correo electrónico</label>
            <input
              id="p-email"
              class="campo"
              type="email"
              formControlName="email"
              [attr.aria-invalid]="invalido('email')"
            />
            @if (invalido('email')) {
              <span class="text-[13px] text-peligro">Ingresá un correo válido.</span>
            }
          </div>
          <div class="flex flex-col gap-1.5">
            <label for="p-tel" class="text-sm font-medium">Teléfono</label>
            <input id="p-tel" class="campo" type="tel" formControlName="telefono" />
          </div>
          <fieldset class="m-0 flex flex-col gap-2 border-0 p-0">
            <legend class="mb-2 text-sm font-medium">Servicios que realiza</legend>
            @if (clasesPilates().length) {
              <span class="text-xs font-semibold tracking-[0.05em] text-texto-2 uppercase"
                >Pilates</span
              >
              <label class="flex items-center gap-2.5 text-sm">
                <input
                  type="checkbox"
                  class="size-[18px] accent-acento"
                  [checked]="esInstructor()"
                  (change)="alternarInstructor()"
                />
                Instructor de pilates
              </label>
            }
            @for (g of serviciosPorCategoria(); track g.categoria) {
              <span class="text-xs font-semibold tracking-[0.05em] text-texto-2 uppercase">{{
                g.categoria
              }}</span>
              @for (s of g.servicios; track s.id) {
                <label class="flex items-center gap-2.5 text-sm">
                  <input
                    type="checkbox"
                    class="size-[18px] accent-acento"
                    [checked]="elegidos().has(s.id)"
                    (change)="alternarServicio(s.id)"
                  />
                  {{ s.nombre }}
                </label>
              }
            }
          </fieldset>
          <label class="flex items-center gap-2.5 text-sm text-texto-3">
            <input
              type="checkbox"
              formControlName="mostrarEnSitio"
              class="size-[18px] accent-acento"
            />
            Mostrar en el sitio de reservas
          </label>
          @if (errorForm(); as e) {
            <p class="aviso-error text-sm" role="alert">{{ e }}</p>
          }
          <div class="flex gap-2">
            @if (editando()) {
              <button type="button" class="btn-panel-secundario flex-1" (click)="nuevo()">
                Cancelar
              </button>
            }
            <button type="submit" class="btn-panel flex-1" [disabled]="guardando()">
              {{ guardando() ? 'Guardando…' : 'Guardar' }}
            </button>
          </div>
          @if (aviso(); as a) {
            <p class="aviso-ok" role="status">{{ a }}</p>
          }
        </form>
      </aside>
    </div>

    @if (agenda(); as a) {
      <app-agenda-dialogo [profesional]="a.de" (cerrar)="agenda.set(null)" />
    }
  `,
})
export class Profesionales {
  private readonly api = inject(AdminApi);

  protected readonly lista = signal<ProfesionalAdmin[]>([]);
  protected readonly servicios = signal<ServicioAdmin[]>([]);
  protected readonly cargado = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly cambiando = signal(new Set<number>());

  protected readonly editando = signal<ProfesionalAdmin | null>(null);
  protected readonly elegidos = signal(new Set<number>());
  protected readonly guardando = signal(false);
  protected readonly errorForm = signal<string | null>(null);
  protected readonly aviso = signal<string | null>(null);

  /** Diálogo de horarios: de una profesional, o de todo el estudio (null). */
  protected readonly agenda = signal<{ de: ProfesionalAdmin | null } | null>(null);

  protected readonly iniciales = iniciales;

  protected readonly form = inject(FormBuilder).nonNullable.group({
    nombre: ['', [Validators.required, Validators.maxLength(150)]],
    especialidad: ['', Validators.maxLength(150)],
    email: ['', [Validators.email, Validators.maxLength(255)]],
    telefono: ['', Validators.maxLength(50)],
    mostrarEnSitio: [true],
  });

  /** Las clases de Pilates: se eligen todas juntas con "Instructor de pilates". */
  protected readonly clasesPilates = computed(() =>
    this.servicios().filter((s) => s.tipo === 'CLASE'),
  );
  protected readonly esInstructor = computed(() =>
    this.clasesPilates().some((s) => this.elegidos().has(s.id)),
  );

  /** Los turnos, por categoría. */
  protected readonly serviciosPorCategoria = computed(() => {
    const grupos = new Map<string, ServicioAdmin[]>();
    for (const s of this.servicios()) {
      if (s.tipo === 'CLASE') continue;
      if (!s.activo && !this.elegidos().has(s.id)) continue;
      const lista = grupos.get(s.categoria.nombre) ?? [];
      lista.push(s);
      grupos.set(s.categoria.nombre, lista);
    }
    return [...grupos].map(([categoria, servicios]) => ({ categoria, servicios }));
  });

  constructor() {
    forkJoin({ p: this.api.profesionales(), s: this.api.servicios() }).subscribe({
      next: ({ p, s }) => {
        this.lista.set(p);
        this.servicios.set(s);
        this.cargado.set(true);
      },
      error: (e) => this.error.set(mensajeError(e)),
    });
  }

  protected serviciosDe(p: ProfesionalAdmin): string {
    const clases = new Set(this.clasesPilates().map((s) => s.id));
    const turnos = p.servicios.filter((s) => !clases.has(s.id)).map((s) => s.nombre);
    return [
      ...(p.servicios.some((s) => clases.has(s.id)) ? ['Instructor de pilates'] : []),
      ...turnos,
    ].join(' · ');
  }

  protected alternarInstructor(): void {
    const ids = this.clasesPilates().map((s) => s.id);
    const marcar = !this.esInstructor();
    this.elegidos.update((s) => {
      const n = new Set(s);
      for (const id of ids) {
        if (marcar) n.add(id);
        else n.delete(id);
      }
      return n;
    });
  }

  protected invalido(campo: 'nombre' | 'email'): boolean {
    const c = this.form.controls[campo];
    return c.invalid && c.touched;
  }

  protected alternarServicio(id: number): void {
    this.elegidos.update((s) => {
      const n = new Set(s);
      if (!n.delete(id)) n.add(id);
      return n;
    });
  }

  protected editar(p: ProfesionalAdmin): void {
    this.editando.set(p);
    this.aviso.set(null);
    this.errorForm.set(null);
    this.form.reset({
      nombre: p.nombre,
      especialidad: p.especialidad ?? '',
      email: p.email ?? '',
      telefono: p.telefono ?? '',
      mostrarEnSitio: p.mostrarEnSitio,
    });
    this.elegidos.set(new Set(p.servicios.map((s) => s.id)));
    document.getElementById('p-nombre')?.focus();
  }

  protected nuevo(): void {
    this.editando.set(null);
    this.errorForm.set(null);
    this.form.reset();
    this.elegidos.set(new Set());
  }

  protected guardar(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    const datos: ProfesionalForm = {
      nombre: v.nombre.trim(),
      especialidad: v.especialidad.trim(),
      email: v.email.trim() || null,
      telefono: v.telefono.trim() || null,
      mostrarEnSitio: v.mostrarEnSitio,
      servicioIds: [...this.elegidos()],
    };
    const actual = this.editando();
    this.guardando.set(true);
    this.errorForm.set(null);
    this.aviso.set(null);
    const op = actual
      ? this.api.editarProfesional(actual.id, datos)
      : this.api.crearProfesional(datos);
    op.subscribe({
      next: (p) => {
        this.guardando.set(false);
        this.lista.update((l) => (actual ? l.map((x) => (x.id === p.id ? p : x)) : [...l, p]));
        this.nuevo();
        this.aviso.set(
          actual
            ? 'Cambios guardados.'
            : 'Profesional guardado. Ya podés asignarle clases en el calendario.',
        );
      },
      error: (e) => {
        this.guardando.set(false);
        this.errorForm.set(mensajeError(e));
      },
    });
  }

  protected alternarActivo(p: ProfesionalAdmin): void {
    this.cambiando.update((s) => new Set(s).add(p.id));
    this.error.set(null);
    const fin = () =>
      this.cambiando.update((s) => {
        const n = new Set(s);
        n.delete(p.id);
        return n;
      });
    this.api.editarProfesional(p.id, { activo: !p.activo }).subscribe({
      next: (act) => {
        fin();
        this.lista.update((l) => l.map((x) => (x.id === act.id ? act : x)));
      },
      error: (e) => {
        fin();
        this.error.set(mensajeError(e));
      },
    });
  }
}
