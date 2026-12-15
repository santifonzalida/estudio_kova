import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../../core/auth/auth.service';
import { formatoCuando, formatoFechaLarga, haceCuanto, iniciales } from '../../../core/formato';
import { mensajeError } from '../../reserva/errores';
import { AdminApi } from '../admin-api.service';
import { Dashboard as DatosDashboard, ReservaAdmin } from '../admin.models';

@Component({
  selector: 'app-dashboard',
  // Las secciones de la página se separan entre sí (el host es el contenedor).
  host: { class: 'flex flex-col gap-8' },
  imports: [RouterLink],
  template: `
    <div class="flex flex-wrap items-end justify-between gap-4">
      <div class="flex flex-col gap-1">
        @if (datos(); as d) {
          <span class="text-sm text-texto-2">{{ fechaLarga(d.fecha) }}</span>
        }
        <h1 class="titulo-panel">Hola, {{ auth.user()?.nombre }}</h1>
      </div>
      <div class="flex flex-wrap gap-2.5">
        <a routerLink="/admin/alumnos" [queryParams]="{ nuevo: 1 }" class="btn-panel-secundario">
          Nuevo alumno
        </a>
        <a routerLink="/admin/calendario" [queryParams]="{ nueva: 1 }" class="btn-panel">
          + Nueva clase
        </a>
      </div>
    </div>

    @if (error(); as e) {
      <div class="aviso-error flex flex-wrap items-center justify-between gap-3" role="alert">
        {{ e }}
        <button type="button" class="btn-chico" (click)="cargar()">Reintentar</button>
      </div>
    }

    @if (datos(); as d) {
      <div class="grid grid-cols-[repeat(auto-fit,minmax(200px,1fr))] gap-6">
        <div
          class="flex flex-col gap-1.5 rounded-[14px] border border-borde bg-white px-5 py-[18px]"
        >
          <span class="text-sm text-texto-2">Reservas de hoy</span>
          <span class="font-display text-[32px] font-semibold">{{ d.reservasHoy }}</span>
          <span class="text-[13px] text-texto-2">
            en {{ d.clasesHoy.length }} {{ d.clasesHoy.length === 1 ? 'clase' : 'clases' }}
            @if (d.turnosHoy.length; as n) {
              y {{ n }} {{ n === 1 ? 'turno' : 'turnos' }}
            }
          </span>
        </div>
        <div
          class="flex flex-col gap-1.5 rounded-[14px] border border-borde bg-white px-5 py-[18px]"
        >
          <span class="text-sm text-texto-2">Sin confirmar</span>
          <span class="font-display text-[32px] font-semibold text-pendiente">{{
            pendientes().length
          }}</span>
          <span class="text-[13px] text-texto-2">invitados esperando correo</span>
        </div>
        <div
          class="flex flex-col gap-1.5 rounded-[14px] border border-borde bg-white px-5 py-[18px]"
        >
          <span class="text-sm text-texto-2">Alumnos activos</span>
          <span class="font-display text-[32px] font-semibold">{{ d.alumnosActivos }}</span>
          <span class="text-[13px] text-texto-2">
            {{ d.alumnosNuevosMes }} {{ d.alumnosNuevosMes === 1 ? 'nuevo' : 'nuevos' }} este mes
          </span>
        </div>
        <div
          class="flex flex-col gap-1.5 rounded-[14px] border border-borde bg-white px-5 py-[18px]"
        >
          <span class="text-sm text-texto-2">Ocupación semanal</span>
          <span class="font-display text-[32px] font-semibold">
            {{ d.ocupacionSemanal === null ? '—' : d.ocupacionSemanal + '%' }}
          </span>
          <div
            class="h-1.5 rounded-[3px] bg-acento-suave"
            role="progressbar"
            aria-label="Ocupación semanal"
            [attr.aria-valuenow]="d.ocupacionSemanal ?? 0"
            aria-valuemin="0"
            aria-valuemax="100"
          >
            <div
              class="h-1.5 rounded-[3px] bg-acento"
              [style.width.%]="d.ocupacionSemanal ?? 0"
            ></div>
          </div>
        </div>
      </div>

      <div class="flex flex-wrap items-start gap-8">
        <section
          class="flex min-w-0 flex-[1_1_340px] flex-col gap-3.5 tarjeta"
          aria-labelledby="h-hoy"
        >
          <div class="flex items-baseline justify-between">
            <h2 id="h-hoy" class="m-0 font-display text-xl font-semibold">Clases de hoy</h2>
            <a routerLink="/admin/calendario" class="text-sm">Ver calendario</a>
          </div>
          @if (d.clasesHoy.length === 0) {
            <p class="m-0 py-6 text-center text-[15px] text-texto-2">Hoy no hay clases.</p>
          }
          <ul class="m-0 flex list-none flex-col p-0">
            @for (c of d.clasesHoy; track c.id) {
              <li class="flex items-center gap-3.5 border-t border-gris-2 py-2.5">
                <span class="w-[52px] font-display text-[17px] font-semibold">{{ c.hora }}</span>
                <div class="flex min-w-0 flex-1 flex-col gap-1.5">
                  <div class="flex justify-between gap-2">
                    <span class="text-[15px] font-semibold">{{ c.servicio }}</span>
                    <span class="text-[13px] whitespace-nowrap text-texto-2">
                      {{ c.ocupados }}/{{ c.cupo }}
                      <span class="sr-only">lugares ocupados</span>
                    </span>
                  </div>
                  <div class="h-1.5 rounded-[3px] bg-gris-2" aria-hidden="true">
                    <div
                      class="h-1.5 rounded-[3px]"
                      [class]="c.ocupados >= c.cupo ? 'bg-pendiente' : 'bg-acento'"
                      [style.width.%]="(c.ocupados / c.cupo) * 100"
                    ></div>
                  </div>
                  <span class="text-[13px] text-texto-2">{{ c.profesional.nombre }}</span>
                </div>
              </li>
            }
          </ul>
          @if (d.turnosHoy.length) {
            <h3 class="m-0 text-[15px] font-semibold">Turnos de hoy</h3>
            <ul class="m-0 flex list-none flex-col p-0" aria-label="Turnos de hoy">
              @for (t of d.turnosHoy; track t.id) {
                <li class="flex items-center gap-3.5 border-t border-gris-2 py-2.5">
                  <span class="w-[52px] font-display text-[17px] font-semibold">{{
                    t.clase.hora
                  }}</span>
                  <div class="flex min-w-0 flex-1 flex-col gap-0.5">
                    <span class="text-[15px] font-semibold">{{ t.clase.servicio }}</span>
                    <span class="text-[13px] text-texto-2"
                      >{{ t.cliente.nombre }} {{ t.cliente.apellido }} con
                      {{ t.clase.profesional }}</span
                    >
                  </div>
                </li>
              }
            </ul>
          }
        </section>

        <section
          class="flex min-w-0 flex-[1.4_1_420px] flex-col gap-3.5 tarjeta"
          aria-labelledby="h-pend"
        >
          <h2 id="h-pend" class="m-0 font-display text-xl font-semibold">
            Reservas pendientes de confirmación
          </h2>
          @if (aviso(); as a) {
            <p class="aviso-ok" role="status">{{ a }}</p>
          }
          @if (pendientes().length === 0) {
            <p class="m-0 py-6 text-center text-[15px] text-texto-2">No hay reservas pendientes.</p>
          }
          <ul class="m-0 flex list-none flex-col p-0">
            @for (p of pendientes(); track p.id) {
              <li class="flex flex-wrap items-center gap-3 border-t border-gris-2 py-3">
                <div
                  class="flex size-10 items-center justify-center rounded-full bg-gris-3 text-sm font-semibold text-texto-3"
                  aria-hidden="true"
                >
                  {{ iniciales(p.cliente.nombre + ' ' + p.cliente.apellido) }}
                </div>
                <div class="flex min-w-0 flex-[1_1_200px] flex-col gap-0.5">
                  <span class="text-[15px] font-semibold"
                    >{{ p.cliente.nombre }} {{ p.cliente.apellido }}</span
                  >
                  <span class="text-[13px] text-texto-2">
                    {{ p.clase.servicio }} · {{ cuando(p) }}
                  </span>
                </div>
                <span class="etiqueta etiqueta-pendiente"
                  >Invitado · hace {{ hace(p.createdAt) }}</span
                >
                <div class="flex gap-2">
                  <button
                    type="button"
                    class="btn-chico"
                    [disabled]="ocupada().has(p.id) || reenviadas().has(p.id)"
                    (click)="reenviar(p)"
                  >
                    {{ reenviadas().has(p.id) ? 'Enviado ✓' : 'Reenviar correo' }}
                  </button>
                  <button
                    type="button"
                    class="btn-chico-primario"
                    [disabled]="ocupada().has(p.id)"
                    (click)="confirmar(p)"
                    [attr.aria-label]="
                      'Confirmar la reserva de ' + p.cliente.nombre + ' ' + p.cliente.apellido
                    "
                  >
                    Confirmar
                  </button>
                </div>
              </li>
            }
          </ul>
        </section>
      </div>
    } @else if (!error()) {
      <p class="m-0 text-texto-2" role="status">Cargando…</p>
    }
  `,
})
export class Dashboard {
  private readonly api = inject(AdminApi);
  protected readonly auth = inject(AuthService);

  protected readonly datos = signal<DatosDashboard | null>(null);
  protected readonly error = signal<string | null>(null);
  protected readonly aviso = signal<string | null>(null);
  /** Reservas con una acción en curso. */
  protected readonly ocupada = signal(new Set<string>());
  protected readonly reenviadas = signal(new Set<string>());
  private readonly confirmadas = signal(new Set<string>());

  protected readonly pendientes = computed(() =>
    (this.datos()?.pendientes ?? []).filter((p) => !this.confirmadas().has(p.id)),
  );

  protected readonly iniciales = iniciales;
  protected readonly fechaLarga = formatoFechaLarga;
  protected readonly hace = (iso: string) => haceCuanto(iso);
  protected readonly cuando = (p: ReservaAdmin) => formatoCuando(p.clase.fecha, p.clase.hora);

  constructor() {
    this.cargar();
  }

  protected cargar(): void {
    this.error.set(null);
    this.api.dashboard().subscribe({
      next: (d) => this.datos.set(d),
      error: (e) => this.error.set(mensajeError(e)),
    });
  }

  protected confirmar(p: ReservaAdmin): void {
    this.accion(p, this.api.confirmarReserva(p.id), () => {
      this.confirmadas.update((s) => new Set(s).add(p.id));
      this.aviso.set(`Reserva de ${p.cliente.nombre} ${p.cliente.apellido} confirmada.`);
    });
  }

  protected reenviar(p: ReservaAdmin): void {
    this.accion(p, this.api.reenviarCorreo(p.id), () => {
      this.reenviadas.update((s) => new Set(s).add(p.id));
      this.aviso.set(`Le reenviamos el correo a ${p.cliente.email}.`);
    });
  }

  private accion(
    p: ReservaAdmin,
    op: ReturnType<AdminApi['confirmarReserva']>,
    ok: () => void,
  ): void {
    this.error.set(null);
    this.aviso.set(null);
    this.ocupada.update((s) => new Set(s).add(p.id));
    const liberar = () =>
      this.ocupada.update((s) => {
        const n = new Set(s);
        n.delete(p.id);
        return n;
      });
    op.subscribe({
      next: () => {
        liberar();
        ok();
      },
      error: (e) => {
        liberar();
        this.error.set(mensajeError(e));
      },
    });
  }
}
