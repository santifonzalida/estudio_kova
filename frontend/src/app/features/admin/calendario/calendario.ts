import { Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { forkJoin } from 'rxjs';
import {
  formatoDiaCorto,
  formatoFechaLarga,
  formatoSemana,
  hoyEnEstudio,
  lunesDe,
  nombreCorto,
  sumarDias,
} from '../../../core/formato';
import { mensajeError } from '../../reserva/errores';
import { AdminApi } from '../admin-api.service';
import {
  ClaseDetalle,
  ClaseResumen,
  PlanPilates,
  ProfesionalAdmin,
  ServicioAdmin,
} from '../admin.models';
import { DatosClase } from './datos-clase';
import { DetalleClase } from './detalle-clase';
import { FormClase } from './form-clase';
import { FormSerie } from './form-serie';

function semanaInicial(hoy: string): string {
  const lunes = lunesDe(hoy);
  return sumarDias(lunes, 6) === hoy ? sumarDias(hoy, 1) : lunes;
}

type Panel = { modo: 'vacio' | 'detalle' | 'nueva' | 'editar' | 'serie' | 'datos' };

@Component({
  selector: 'app-calendario',
  // Las secciones de la página se separan entre sí (el host es el contenedor).
  host: { class: 'flex flex-col gap-6' },
  imports: [DatosClase, DetalleClase, FormClase, FormSerie],
  template: `
    <div class="flex flex-wrap items-center justify-between gap-4">
      <h1 class="titulo-panel">Calendario de clases</h1>
      <div class="flex flex-wrap items-center gap-2.5">
        <div
          class="flex items-center gap-1 rounded-[10px] border border-borde-input bg-white p-0.5"
        >
          <button
            type="button"
            aria-label="Semana anterior"
            class="flex size-10 items-center justify-center rounded-lg hover:bg-gris"
            (click)="moverSemana(-7)"
          >
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              aria-hidden="true"
            >
              <path d="m15 18-6-6 6-6"></path>
            </svg>
          </button>
          <span
            class="min-w-[120px] px-1.5 text-center text-[15px] font-medium"
            aria-live="polite"
            >{{ rotuloSemana() }}</span
          >
          <button
            type="button"
            aria-label="Semana siguiente"
            class="flex size-10 items-center justify-center rounded-lg hover:bg-gris"
            (click)="moverSemana(7)"
          >
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              aria-hidden="true"
            >
              <path d="m9 18 6-6-6-6"></path>
            </svg>
          </button>
        </div>
        @if (lunes() !== lunesActual) {
          <button type="button" class="btn-chico h-11" (click)="irAHoy()">Hoy</button>
        }
        <label for="f-prof" class="sr-only">Filtrar por profesional</label>
        <select
          id="f-prof"
          class="campo h-11 w-[220px]"
          [value]="filtroProf() ?? ''"
          (change)="filtrar($any($event.target).value)"
        >
          <option value="">Todos los profesionales</option>
          @for (p of instructores(); track p.id) {
            <option [value]="p.id">{{ p.nombre }}</option>
          }
        </select>
        <button type="button" class="btn-panel-secundario" (click)="abrirDatos()">
          Datos de la clase
        </button>
        <button type="button" class="btn-panel" (click)="nueva()">+ Nueva clase</button>
      </div>
    </div>

    @if (error(); as e) {
      <p class="aviso-error" role="alert">{{ e }}</p>
    }
    @if (aviso(); as a) {
      <p class="aviso-ok" role="status">{{ a }}</p>
    }

    <div class="flex flex-wrap items-start gap-5">
      <div
        class="min-w-0 flex-[999_1_560px] overflow-x-auto rounded-2xl border border-borde bg-white"
        [attr.aria-busy]="cargando()"
      >
        <div class="grid min-w-[720px] grid-cols-6">
          @for (d of dias(); track d.fecha) {
            <div class="border-r border-gris-2 last:border-r-0" [class.bg-[#fbfcfa]]="d.esHoy">
              <h2
                class="m-0 flex flex-col items-center gap-0.5 border-b border-borde p-3 font-normal"
              >
                <span class="text-xs tracking-[0.06em] text-texto-2 uppercase">{{ d.dow }}</span>
                <span
                  class="flex size-9 items-center justify-center rounded-full font-display text-xl font-semibold"
                  [class]="d.esHoy ? 'bg-acento text-white' : 'text-texto'"
                >
                  <span class="sr-only">{{ d.largo }}</span><span aria-hidden="true">{{
                    d.num
                  }}</span>
                </span>
              </h2>
              <ul class="m-0 flex list-none flex-col gap-2 p-2">
                @for (c of d.clases; track c.id) {
                  <li>
                    <button
                      type="button"
                      (click)="elegir(c.id)"
                      [attr.aria-pressed]="c.id === seleccionId()"
                      class="flex w-full flex-col items-start gap-[3px] rounded-[10px] p-2.5 text-left text-texto"
                      [class]="
                        c.id === seleccionId()
                          ? 'border-2 border-acento bg-acento-suave'
                          : 'border border-borde bg-[#f7f8f6] hover:border-acento'
                      "
                      [class.opacity-60]="c.estado === 'CANCELADA'"
                    >
                      <span class="text-xs font-semibold text-texto-3">{{ c.hora }}</span>
                      <span
                        class="text-[13px] font-semibold"
                        [class.line-through]="c.estado === 'CANCELADA'"
                        >{{ c.servicio }}</span
                      >
                      <span class="text-xs text-texto-2">{{ corto(c.profesional.nombre) }}</span>
                      @if (c.estado === 'CANCELADA') {
                        <span
                          class="mt-0.5 rounded-full bg-gris-2 px-2 py-0.5 text-[11px] font-semibold text-texto-3"
                          >Cancelada</span
                        >
                      } @else {
                        <span
                          class="mt-0.5 rounded-full px-2 py-0.5 text-[11px] font-semibold"
                          [class]="
                            c.ocupados >= c.cupo
                              ? 'bg-pendiente-bg text-pendiente'
                              : 'border border-borde bg-white text-acento'
                          "
                        >
                          {{ c.ocupados }}/{{ c.cupo }}
                        </span>
                      }
                    </button>
                  </li>
                } @empty {
                  <li class="px-1 py-3 text-center text-xs text-texto-2">Sin clases</li>
                }
              </ul>
            </div>
          }
        </div>
      </div>

      <aside class="flex min-w-0 flex-[1_1_300px] flex-col gap-4 tarjeta" aria-label="Detalle">
        @switch (panel().modo) {
          @case ('nueva') {
            <app-form-clase
              [servicios]="servicios()"
              [profesionales]="profesionales()"
              [fechaInicial]="fechaParaNueva()"
              (guardada)="guardada($event)"
              (cancelar)="cerrarForm()"
            />
          }
          @case ('datos') {
            @if (datosClase(); as c) {
              <app-datos-clase
                [clase]="c.clase"
                [planes]="c.planes"
                (guardada)="datosGuardados($event)"
                (cancelar)="cerrarForm()"
              />
            } @else {
              <p class="m-0 text-texto-2" role="status">Cargando…</p>
            }
          }
          @case ('editar') {
            @if (detalle(); as d) {
              <app-form-clase
                [servicios]="servicios()"
                [profesionales]="profesionales()"
                [clase]="d"
                (guardada)="guardada($event)"
                (cancelar)="cerrarForm()"
              />
            }
          }
          @case ('serie') {
            @if (detalle(); as d) {
              <app-form-serie
                [serieId]="d.serieId!"
                [servicioId]="d.servicioId"
                [profesionales]="profesionales()"
                (guardada)="guardada($event)"
                (cancelar)="cerrarForm()"
              />
            }
          }
          @case ('detalle') {
            @if (detalle(); as d) {
              <app-detalle-clase
                [clase]="d"
                (cambio)="recargar()"
                (editar)="panel.set({ modo: 'editar' })"
                (editarSerie)="panel.set({ modo: 'serie' })"
              />
            } @else {
              <p class="m-0 text-texto-2" role="status">Cargando clase…</p>
            }
          }
          @default {
            <p class="m-0 text-[15px] text-texto-2">
              Elegí una clase para ver quiénes están anotados, o creá una nueva.
            </p>
          }
        }
      </aside>
    </div>
  `,
})
export class Calendario {
  private readonly api = inject(AdminApi);

  /** Semana actual; el domingo (sin clases) ya muestra la que empieza. */
  protected readonly lunesActual = semanaInicial(hoyEnEstudio());
  protected readonly lunes = signal(this.lunesActual);
  protected readonly filtroProf = signal<number | null>(null);
  protected readonly clases = signal<ClaseResumen[]>([]);
  protected readonly cargando = signal(false);
  protected readonly profesionales = signal<ProfesionalAdmin[]>([]);
  protected readonly servicios = signal<ServicioAdmin[]>([]);
  protected readonly seleccionId = signal<number | null>(null);
  protected readonly detalle = signal<ClaseDetalle | null>(null);
  /** Para el filtro: quienes dan alguna clase. */
  protected readonly instructores = computed(() => {
    const ids = new Set(
      this.servicios()
        .filter((s) => s.tipo === 'CLASE')
        .flatMap((s) => s.profesionales.map((p) => p.id)),
    );
    return this.profesionales().filter((p) => ids.has(p.id));
  });
  protected readonly panel = signal<Panel>({ modo: 'vacio' });
  protected readonly error = signal<string | null>(null);
  protected readonly aviso = signal<string | null>(null);

  protected readonly corto = nombreCorto;
  protected readonly rotuloSemana = computed(() => formatoSemana(this.lunes()));

  protected readonly dias = computed(() => {
    const hoy = hoyEnEstudio();
    return Array.from({ length: 6 }, (_, i) => {
      const fecha = sumarDias(this.lunes(), i);
      return {
        fecha,
        ...formatoDiaCorto(fecha),
        largo: formatoFechaLarga(fecha),
        esHoy: fecha === hoy,
        clases: this.clases()
          .filter((c) => c.fecha === fecha)
          .sort((a, b) => a.hora.localeCompare(b.hora)),
      };
    });
  });

  /** Para lo que se crea: el día de lo elegido, o hoy. */
  protected readonly fechaParaNueva = computed(() => this.detalle()?.fecha ?? null);

  constructor() {
    forkJoin({ p: this.api.profesionales(), s: this.api.servicios() }).subscribe({
      next: ({ p, s }) => {
        this.profesionales.set(p);
        this.servicios.set(s);
      },
      error: (e) => this.error.set(mensajeError(e)),
    });
    this.cargarSemana();
    if (inject(ActivatedRoute).snapshot.queryParamMap.has('nueva')) this.nueva();
  }

  protected moverSemana(dias: number): void {
    this.lunes.update((l) => sumarDias(l, dias));
    this.cargarSemana();
  }

  protected irAHoy(): void {
    this.lunes.set(this.lunesActual);
    this.cargarSemana();
  }

  protected filtrar(valor: string): void {
    this.filtroProf.set(valor ? Number(valor) : null);
    this.cargarSemana();
  }

  protected elegir(id: number): void {
    this.aviso.set(null);
    this.seleccionId.set(id);
    this.detalle.set(null);
    this.panel.set({ modo: 'detalle' });
    this.cargarDetalle(id);
  }

  /** La clase de Pilates y sus planes mensuales, para "Datos de la clase". */
  protected readonly datosClase = signal<{ clase: ServicioAdmin; planes: PlanPilates[] } | null>(
    null,
  );

  protected abrirDatos(): void {
    this.aviso.set(null);
    this.datosClase.set(null);
    this.panel.set({ modo: 'datos' });
    forkJoin({ clase: this.api.clasePilates(), planes: this.api.planesPilates() }).subscribe({
      next: (d) => this.datosClase.set(d),
      error: (e) => {
        this.cerrarForm();
        this.error.set(mensajeError(e));
      },
    });
  }

  protected datosGuardados(c: ServicioAdmin): void {
    // "Nueva clase" propone la duración nueva.
    this.servicios.update((l) => l.map((s) => (s.id === c.id ? c : s)));
    this.aviso.set('Datos de la clase guardados. Ya se ven así en el sitio.');
    this.cerrarForm();
  }

  protected nueva(): void {
    this.aviso.set(null);
    this.panel.set({ modo: 'nueva' });
  }

  protected cerrarForm(): void {
    this.panel.set({ modo: this.detalle() ? 'detalle' : 'vacio' });
  }

  protected guardada(mensaje: string): void {
    this.aviso.set(mensaje);
    this.cerrarForm();
    this.recargar();
  }

  /** Después de un cambio: semana y detalle actualizados. */
  protected recargar(): void {
    this.cargarSemana();
    const id = this.seleccionId();
    if (id !== null && this.panel().modo !== 'nueva') this.cargarDetalle(id);
  }

  private cargarSemana(): void {
    this.cargando.set(true);
    this.error.set(null);
    const desde = this.lunes();
    const hasta = sumarDias(desde, 5);
    const profesional = this.filtroProf() ?? undefined;
    this.api.clases(desde, hasta, profesional).subscribe({
      next: (clases) => {
        // Si mientras tanto se cambió de semana, se descarta.
        if (desde !== this.lunes()) return;
        this.clases.set(clases);
        this.cargando.set(false);
      },
      error: (e) => {
        this.cargando.set(false);
        this.error.set(mensajeError(e));
      },
    });
  }

  private cargarDetalle(id: number): void {
    this.api.clase(id).subscribe({
      next: (d) => {
        if (this.seleccionId() === id) this.detalle.set(d);
      },
      error: (e) => this.error.set(mensajeError(e)),
    });
  }
}
