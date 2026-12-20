import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { formatoFechaLarga } from '../../../core/formato';
import { mensajeError } from '../../reserva/errores';
import { AdminApi } from '../admin-api.service';
import { ResumenPilates as DatosResumen } from '../admin.models';
import { Pendientes } from './pendientes';

/** Inicio del área Pilates: números del día, clases de hoy y reservas sin confirmar. */
@Component({
  selector: 'app-resumen-pilates',
  // Las secciones de la página se separan entre sí (el host es el contenedor).
  host: { class: 'flex flex-col gap-8' },
  imports: [RouterLink, Pendientes],
  template: `
    <div class="flex flex-wrap items-end justify-between gap-4">
      <div class="flex flex-col gap-1">
        @if (datos(); as d) {
          <span class="text-sm text-texto-2">Pilates · {{ fechaLarga(d.fecha) }}</span>
        }
        <h1 class="titulo-panel">Resumen de Pilates</h1>
      </div>
      <a routerLink="/admin/clases" [queryParams]="{ nueva: 1 }" class="btn-panel">
        + Nueva clase
      </a>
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
          <span class="text-sm text-texto-2">Alumnos hoy</span>
          <span class="font-display text-[32px] font-semibold">{{ d.alumnosHoy }}</span>
          <span class="text-[13px] text-texto-2">
            en {{ d.clasesHoy.length }} {{ d.clasesHoy.length === 1 ? 'clase' : 'clases' }}
          </span>
        </div>
        <div
          class="flex flex-col gap-1.5 rounded-[14px] border border-borde bg-white px-5 py-[18px]"
        >
          <span class="text-sm text-texto-2">Sin confirmar</span>
          <span class="font-display text-[32px] font-semibold text-pendiente">{{
            sinConfirmar()
          }}</span>
          <span class="text-[13px] text-texto-2">reservas de clases</span>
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
          <div class="flex items-baseline justify-between gap-3">
            <h2 id="h-hoy" class="m-0 font-display text-xl font-semibold">Clases de hoy</h2>
            <a routerLink="/admin/clases" class="text-sm">Calendario de clases</a>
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
        </section>

        <app-pendientes
          class="flex-[1.4_1_420px]"
          [pendientes]="d.pendientes"
          (confirmada)="confirmadas.set(confirmadas() + 1)"
        />
      </div>
    } @else if (!error()) {
      <p class="m-0 text-texto-2" role="status">Cargando…</p>
    }
  `,
})
export class ResumenPilates {
  private readonly api = inject(AdminApi);

  protected readonly datos = signal<DatosResumen | null>(null);
  protected readonly error = signal<string | null>(null);
  protected readonly confirmadas = signal(0);
  protected readonly sinConfirmar = computed(
    () => (this.datos()?.sinConfirmar ?? 0) - this.confirmadas(),
  );

  protected readonly fechaLarga = (fecha: string) => formatoFechaLarga(fecha).toLowerCase();

  constructor() {
    this.cargar();
  }

  protected cargar(): void {
    this.error.set(null);
    this.api.resumenPilates().subscribe({
      next: (d) => {
        this.confirmadas.set(0);
        this.datos.set(d);
      },
      error: (e) => this.error.set(mensajeError(e)),
    });
  }
}
