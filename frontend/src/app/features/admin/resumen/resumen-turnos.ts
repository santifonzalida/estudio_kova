import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { formatoFechaLarga } from '../../../core/formato';
import { mensajeError } from '../../reserva/errores';
import { AdminApi } from '../admin-api.service';
import { ReservaAdmin, ResumenTurnos as DatosResumen } from '../admin.models';
import { Pendientes } from './pendientes';

/** Inicio del área Turnos: números del día, turnos de hoy por profesional y sin confirmar. */
@Component({
  selector: 'app-resumen-turnos',
  // Las secciones de la página se separan entre sí (el host es el contenedor).
  host: { class: 'flex flex-col gap-8' },
  imports: [RouterLink, Pendientes],
  template: `
    <div class="flex flex-wrap items-end justify-between gap-4">
      <div class="flex flex-col gap-1">
        @if (datos(); as d) {
          <span class="text-sm text-texto-2">Turnos · {{ fechaLarga(d.fecha) }}</span>
        }
        <h1 class="titulo-panel">Resumen de Turnos</h1>
      </div>
      <div class="flex flex-wrap gap-2.5">
        <a routerLink="/admin/agenda" class="btn-panel-secundario">Ver agenda</a>
        <a routerLink="/admin/agenda" [queryParams]="{ nuevo: 1 }" class="btn-panel">
          + Nuevo turno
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
          <span class="text-sm text-texto-2">Turnos hoy</span>
          <span class="font-display text-[32px] font-semibold">{{ d.turnosHoy.length }}</span>
          <span class="text-[13px] text-texto-2">
            @if (d.profesionalesHoy) {
              con {{ d.profesionalesHoy }}
              {{ d.profesionalesHoy === 1 ? 'profesional' : 'profesionales' }}
            } @else {
              sin turnos reservados
            }
          </span>
        </div>
        <div
          class="flex flex-col gap-1.5 rounded-[14px] border border-borde bg-white px-5 py-[18px]"
        >
          <span class="text-sm text-texto-2">Sin confirmar</span>
          <span class="font-display text-[32px] font-semibold text-pendiente">{{
            sinConfirmar()
          }}</span>
          <span class="text-[13px] text-texto-2">turnos esperando correo</span>
        </div>
        <div
          class="flex flex-col gap-1.5 rounded-[14px] border border-borde bg-white px-5 py-[18px]"
        >
          <span class="text-sm text-texto-2">Horarios libres hoy</span>
          <span class="font-display text-[32px] font-semibold">{{ d.libresHoy }}</span>
          <span class="text-[13px] text-texto-2">
            {{ d.proximoLibre ? 'el próximo a las ' + d.proximoLibre : 'no quedan para hoy' }}
          </span>
        </div>
        <div
          class="flex flex-col gap-1.5 rounded-[14px] border border-borde bg-white px-5 py-[18px]"
        >
          <span class="text-sm text-texto-2">Esta semana</span>
          <span class="font-display text-[32px] font-semibold">{{ d.turnosSemana }}</span>
          <span class="text-[13px] text-texto-2">
            {{ d.turnosSemana === 1 ? 'turno reservado' : 'turnos reservados' }}
          </span>
        </div>
      </div>

      <div class="flex flex-wrap items-start gap-8">
        <section
          class="flex min-w-0 flex-[1_1_340px] flex-col gap-3.5 tarjeta"
          aria-labelledby="h-hoy"
        >
          <div class="flex items-baseline justify-between gap-3">
            <h2 id="h-hoy" class="m-0 font-display text-xl font-semibold">Turnos de hoy</h2>
            <a routerLink="/admin/agenda" class="text-sm">Agenda</a>
          </div>
          @for (g of porProfesional(); track g.nombre) {
            <div class="flex flex-col">
              <h3 class="m-0 pt-1 pb-1.5 text-sm font-semibold text-texto-3">{{ g.nombre }}</h3>
              <ul class="m-0 flex list-none flex-col p-0" [attr.aria-label]="g.nombre">
                @for (t of g.turnos; track t.id) {
                  <li class="flex items-center gap-3.5 border-t border-gris-2 py-2.5">
                    <span class="w-[96px] text-sm font-semibold"
                      >{{ t.clase.hora }} a {{ t.clase.horaFin }}</span
                    >
                    <span class="min-w-0 flex-1 text-sm"
                      >{{ t.clase.servicio }} · {{ t.cliente.nombre }}
                      {{ t.cliente.apellido }}</span
                    >
                    <span
                      class="etiqueta"
                      [class]="t.estado === 'CONFIRMADA' ? 'etiqueta-ok' : 'etiqueta-pendiente'"
                      >{{ t.estado === 'CONFIRMADA' ? 'Confirmado' : 'Sin confirmar' }}</span
                    >
                  </li>
                }
              </ul>
            </div>
          } @empty {
            <p class="m-0 py-6 text-center text-[15px] text-texto-2">Hoy no hay turnos.</p>
          }
        </section>

        <app-pendientes
          class="flex-[1.4_1_420px]"
          titulo="Sin confirmar"
          vacio="No hay turnos sin confirmar."
          [pendientes]="d.pendientes"
          (confirmada)="confirmado($event)"
        />
      </div>
    } @else if (!error()) {
      <p class="m-0 text-texto-2" role="status">Cargando…</p>
    }
  `,
})
export class ResumenTurnos {
  private readonly api = inject(AdminApi);

  protected readonly datos = signal<DatosResumen | null>(null);
  protected readonly error = signal<string | null>(null);
  /** Confirmados desde esta pantalla, para no volver a pedir todo. */
  private readonly confirmados = signal(new Set<string>());

  protected readonly sinConfirmar = computed(
    () => (this.datos()?.sinConfirmar ?? 0) - this.confirmados().size,
  );

  /** Turnos de hoy agrupados por profesional, en el orden en que llegan (por hora). */
  protected readonly porProfesional = computed(() => {
    const grupos = new Map<string, ReservaAdmin[]>();
    for (const t of this.datos()?.turnosHoy ?? []) {
      const estado = this.confirmados().has(t.id) ? 'CONFIRMADA' : t.estado;
      const lista = grupos.get(t.clase.profesional) ?? [];
      lista.push({ ...t, estado });
      grupos.set(t.clase.profesional, lista);
    }
    return [...grupos].map(([nombre, turnos]) => ({ nombre, turnos }));
  });

  protected readonly fechaLarga = (fecha: string) => formatoFechaLarga(fecha).toLowerCase();

  constructor() {
    this.cargar();
  }

  protected cargar(): void {
    this.error.set(null);
    this.api.resumenTurnos().subscribe({
      next: (d) => {
        this.confirmados.set(new Set());
        this.datos.set(d);
      },
      error: (e) => this.error.set(mensajeError(e)),
    });
  }

  protected confirmado(id: string): void {
    this.confirmados.update((s) => new Set(s).add(id));
  }
}
