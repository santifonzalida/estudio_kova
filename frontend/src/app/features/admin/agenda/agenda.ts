import { Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { forkJoin } from 'rxjs';
import { formatoFechaLarga, hoyEnEstudio, sumarDias } from '../../../core/formato';
import { mensajeError } from '../../reserva/errores';
import { AdminApi } from '../admin-api.service';
import {
  AgendaDia,
  AgendaProfesional,
  ProfesionalAdmin,
  ReservaAdmin,
  ServicioAdmin,
} from '../admin.models';
import { DetalleTurno } from './detalle-turno';
import { FormTurno } from './form-turno';

/** Cada fila de la grilla es un cuarto de hora. */
const MIN_FILA = 15;
const ALTO_FILA = 18;
/** Sin horarios ni turnos ese día, se muestra este rango. */
const RANGO_VACIO = { desde: 9 * 60, hasta: 20 * 60 };

const minutos = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
};
const hhmm = (min: number) =>
  `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;
const esDomingo = (fecha: string) => new Date(`${fecha}T12:00:00Z`).getUTCDay() === 0;

/** El estudio no abre los domingos: se los saltea. */
function diaHabil(fecha: string, paso: 1 | -1): string {
  return esDomingo(fecha) ? sumarDias(fecha, paso) : fecha;
}

type Panel = 'vacio' | 'turno' | 'nuevo';

/** Lo que ocupa un lugar en la columna de un profesional. */
interface Bloque {
  clave: string;
  tipo: 'turno' | 'clase' | 'bloqueo' | 'fuera';
  fila: string;
  horario: string;
  titulo: string;
  turno?: ReservaAdmin;
}

interface Columna {
  id: number;
  nombre: string;
  horario: string;
  bloques: Bloque[];
}

/** Día del área Turnos: una columna por profesional con sus turnos, clases y bloqueos. */
@Component({
  selector: 'app-agenda',
  // Las secciones de la página se separan entre sí (el host es el contenedor).
  host: { class: 'flex flex-col gap-5' },
  imports: [DetalleTurno, FormTurno],
  template: `
    <div class="flex flex-wrap items-center justify-between gap-4">
      <h1 class="titulo-panel">Agenda</h1>
      <div class="flex flex-wrap items-center gap-2.5">
        <div
          class="flex items-center gap-1 rounded-[10px] border border-borde-input bg-white p-0.5"
        >
          <button
            type="button"
            aria-label="Día anterior"
            class="flex size-10 items-center justify-center rounded-lg hover:bg-gris"
            (click)="moverDia(-1)"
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
            class="min-w-[190px] px-1.5 text-center text-[15px] font-medium"
            aria-live="polite"
            >{{ rotuloDia() }}</span
          >
          <button
            type="button"
            aria-label="Día siguiente"
            class="flex size-10 items-center justify-center rounded-lg hover:bg-gris"
            (click)="moverDia(1)"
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
        @if (fecha() !== inicial) {
          <button type="button" class="btn-chico h-11" (click)="irA(inicial)">Hoy</button>
        }
        <label for="ag-prof" class="sr-only">Profesional</label>
        <select
          id="ag-prof"
          class="campo h-11 w-[220px]"
          [value]="filtroProf() ?? ''"
          (change)="filtroProf.set($any($event.target).value ? +$any($event.target).value : null)"
        >
          <option value="">Todos los profesionales</option>
          @for (p of datos()?.profesionales ?? []; track p.id) {
            <option [value]="p.id">{{ p.nombre }}</option>
          }
        </select>
        <button type="button" class="btn-panel" (click)="nuevo()">+ Nuevo turno</button>
      </div>
    </div>

    <ul class="m-0 flex list-none flex-wrap gap-x-5 gap-y-2 p-0 text-[13px] text-texto-3">
      <li class="flex items-center gap-1.5">
        <span class="size-3.5 rounded border border-acento bg-acento-suave"></span>Confirmado
      </li>
      <li class="flex items-center gap-1.5">
        <span class="size-3.5 rounded border border-pendiente bg-pendiente-bg"></span>Sin confirmar
      </li>
      <li class="flex items-center gap-1.5">
        <span class="rayado size-3.5 rounded"></span>Clase de Pilates que da
      </li>
      <li class="flex items-center gap-1.5">
        <span class="size-3.5 rounded bg-borde"></span>Bloqueado o fuera de horario
      </li>
    </ul>

    @if (error(); as e) {
      <div class="aviso-error flex flex-wrap items-center justify-between gap-3" role="alert">
        {{ e }}
        <button type="button" class="btn-chico" (click)="cargar()">Reintentar</button>
      </div>
    }
    @if (aviso(); as a) {
      <p class="aviso-ok" role="status">{{ a }}</p>
    }

    <div class="flex flex-wrap items-start gap-5">
      <div
        class="min-w-0 flex-[999_1_520px] overflow-x-auto rounded-2xl border border-borde bg-white"
        [attr.aria-busy]="cargando()"
      >
        @if (datos() && columnas().length === 0) {
          <p class="m-0 p-8 text-center text-[15px] text-texto-2">
            Ningún profesional atiende turnos este día.
          </p>
        } @else {
          <div
            class="grid"
            [style.grid-template-columns]="
              '56px repeat(' + columnas().length + ', minmax(150px, 1fr))'
            "
            [style.min-width.px]="56 + columnas().length * 150"
          >
            <div class="border-b border-borde"></div>
            @for (c of columnas(); track c.id) {
              <h2
                class="m-0 flex flex-col gap-0.5 border-b border-l border-b-borde border-l-gris-2 p-3 font-normal"
              >
                <span class="text-sm font-semibold">{{ c.nombre }}</span>
                <span class="text-xs text-texto-2">{{ c.horario }}</span>
              </h2>
            }

            <div class="grid" [style.grid-template-rows]="filas()" aria-hidden="true">
              @for (h of horas(); track h.label) {
                <span class="px-2 text-right text-xs text-texto-2" [style.grid-row]="h.fila">{{
                  h.label
                }}</span>
              }
            </div>
            @for (c of columnas(); track c.id) {
              <ul
                class="lineas-hora m-0 grid list-none border-l border-gris-2 px-1.5 py-0"
                [style.grid-template-rows]="filas()"
                [attr.aria-label]="'Agenda de ' + c.nombre"
              >
                @for (b of c.bloques; track b.clave) {
                  <li class="col-start-1 my-0.5 flex min-h-0 min-w-0" [style.grid-row]="b.fila">
                    @if (b.turno; as t) {
                      <button
                        type="button"
                        (click)="elegir(t)"
                        [attr.aria-pressed]="t.id === turnoId()"
                        [attr.aria-label]="
                          b.horario +
                          ', ' +
                          t.clase.servicio +
                          ', ' +
                          t.cliente.nombre +
                          ' ' +
                          t.cliente.apellido +
                          (t.estado === 'CONFIRMADA' ? ', confirmado' : ', sin confirmar')
                        "
                        class="flex w-full min-w-0 flex-col items-start gap-px overflow-hidden rounded-lg border px-2 py-1 text-left text-texto"
                        [class]="
                          t.estado === 'CONFIRMADA'
                            ? 'border-acento bg-acento-suave'
                            : 'border-pendiente bg-pendiente-bg'
                        "
                        [class.elegido]="t.id === turnoId()"
                      >
                        <span class="text-xs font-semibold">{{ b.horario }}</span>
                        <span class="max-w-full truncate text-xs">{{ b.titulo }}</span>
                      </button>
                    } @else {
                      <div
                        class="flex w-full min-w-0 flex-col items-start gap-px overflow-hidden rounded-lg px-2 py-1 text-texto-3"
                        [class]="b.tipo === 'clase' ? 'rayado' : 'bg-borde'"
                      >
                        <span class="text-xs font-semibold">{{ b.horario }}</span>
                        <span class="max-w-full truncate text-xs">{{ b.titulo }}</span>
                      </div>
                    }
                  </li>
                }
              </ul>
            }
          </div>
        }
      </div>

      <aside class="flex min-w-0 flex-[1_1_260px] flex-col gap-4 tarjeta" aria-label="Detalle">
        @switch (panel()) {
          @case ('nuevo') {
            <app-form-turno
              [servicios]="servicios()"
              [profesionales]="profesionales()"
              [fechaInicial]="fecha()"
              [profesionalInicial]="filtroProf()"
              (guardado)="cambio($event)"
              (cancelar)="panel.set(turno() ? 'turno' : 'vacio')"
            />
          }
          @case ('turno') {
            @if (turno(); as t) {
              <app-detalle-turno [turno]="t" (cambio)="cambio($event)" />
            }
          }
          @default {
            <p class="m-0 text-[15px] text-texto-2">
              Elegí un turno para ver el detalle, o creá uno nuevo.
            </p>
            @if (resumen(); as r) {
              <p class="m-0 text-sm text-texto-3">
                {{ r.turnos }} {{ r.turnos === 1 ? 'turno' : 'turnos' }} · {{ r.libres }}
                {{ r.libres === 1 ? 'horario libre' : 'horarios libres' }}
                @if (r.proximo) {
                  · el próximo a las {{ r.proximo }}
                }
              </p>
            }
          }
        }
      </aside>
    </div>
  `,
  styles: `
    .rayado {
      background: repeating-linear-gradient(
        135deg,
        var(--color-gris-2) 0 6px,
        var(--color-borde) 6px 12px
      );
    }
    .lineas-hora {
      background: repeating-linear-gradient(
        to bottom,
        var(--color-gris-2) 0 1px,
        transparent 1px 72px /* una hora: 4 filas de 18px */
      );
    }
    .elegido {
      outline: 2px solid var(--color-acento);
      outline-offset: 1px;
    }
  `,
})
export class Agenda {
  private readonly api = inject(AdminApi);

  /** Hoy; el domingo (cerrado), el lunes. */
  protected readonly inicial = diaHabil(hoyEnEstudio(), 1);
  protected readonly fecha = signal(this.inicial);
  protected readonly datos = signal<AgendaDia | null>(null);
  protected readonly cargando = signal(false);
  protected readonly filtroProf = signal<number | null>(null);
  protected readonly profesionales = signal<ProfesionalAdmin[]>([]);
  protected readonly servicios = signal<ServicioAdmin[]>([]);
  protected readonly turnoId = signal<string | null>(null);
  protected readonly panel = signal<Panel>('vacio');
  protected readonly error = signal<string | null>(null);
  protected readonly aviso = signal<string | null>(null);

  protected readonly rotuloDia = computed(() => formatoFechaLarga(this.fecha()));

  private readonly visibles = computed(() =>
    (this.datos()?.profesionales ?? []).filter(
      (p) => this.filtroProf() === null || p.id === this.filtroProf(),
    ),
  );

  protected readonly turno = computed(
    () =>
      this.visibles()
        .flatMap((p) => p.turnos)
        .find((t) => t.id === this.turnoId()) ?? null,
  );

  /** Primera y última hora de la grilla: lo que haya ese día, en horas enteras. */
  private readonly rango = computed(() => {
    const marcas = this.visibles().flatMap((p) => [
      ...p.franjas.flatMap((f) => [f.desde, f.hasta]),
      ...p.turnos.flatMap((t) => [t.clase.hora, t.clase.horaFin]),
      ...p.clases.flatMap((c) => [c.hora, c.horaFin]),
    ]);
    if (marcas.length === 0) return RANGO_VACIO;
    const min = marcas.map(minutos);
    return {
      desde: Math.floor(Math.min(...min) / 60) * 60,
      hasta: Math.ceil(Math.max(...min) / 60) * 60,
    };
  });

  protected readonly filas = computed(() => {
    const { desde, hasta } = this.rango();
    return `repeat(${(hasta - desde) / MIN_FILA}, ${ALTO_FILA}px)`;
  });

  protected readonly horas = computed(() => {
    const { desde, hasta } = this.rango();
    const porHora = 60 / MIN_FILA;
    return Array.from({ length: (hasta - desde) / 60 }, (_, i) => ({
      label: hhmm(desde + i * 60),
      fila: `${i * porHora + 1} / span ${porHora}`,
    }));
  });

  protected readonly columnas = computed(() =>
    this.visibles().map((p) => this.columna(p, this.rango())),
  );

  /** Lo que queda del día para los profesionales que se ven. */
  protected readonly resumen = computed(() => {
    const ps = this.visibles();
    if (!this.datos()) return null;
    const proximos = ps.map((p) => p.proximoLibre).filter((h): h is string => !!h);
    return {
      turnos: ps.reduce((n, p) => n + p.turnos.length, 0),
      libres: ps.reduce((n, p) => n + p.libres, 0),
      proximo: proximos.sort()[0] ?? null,
    };
  });

  constructor() {
    forkJoin({ p: this.api.profesionales(), s: this.api.servicios() }).subscribe({
      next: ({ p, s }) => {
        this.profesionales.set(p);
        this.servicios.set(s);
      },
      error: (e) => this.error.set(mensajeError(e)),
    });
    this.cargar();
    if (inject(ActivatedRoute).snapshot.queryParamMap.has('nuevo')) this.nuevo();
  }

  protected moverDia(paso: 1 | -1): void {
    this.irA(diaHabil(sumarDias(this.fecha(), paso), paso));
  }

  protected irA(fecha: string): void {
    this.fecha.set(diaHabil(fecha, 1));
    this.aviso.set(null);
    this.turnoId.set(null);
    if (this.panel() === 'turno') this.panel.set('vacio');
    this.cargar();
  }

  protected elegir(t: ReservaAdmin): void {
    this.aviso.set(null);
    this.turnoId.set(t.id);
    this.panel.set('turno');
  }

  protected nuevo(): void {
    this.aviso.set(null);
    this.panel.set('nuevo');
  }

  /** Se creó, confirmó o canceló un turno: se recarga el día. */
  protected cambio(mensaje: string): void {
    this.aviso.set(mensaje);
    if (this.panel() === 'nuevo') this.panel.set(this.turno() ? 'turno' : 'vacio');
    this.cargar();
  }

  protected cargar(): void {
    const fecha = this.fecha();
    this.cargando.set(true);
    this.error.set(null);
    this.api.agenda(fecha).subscribe({
      next: (d) => {
        // Si mientras tanto se cambió de día, se descarta.
        if (fecha !== this.fecha()) return;
        this.datos.set(d);
        this.cargando.set(false);
        // Un turno cancelado ya no está en la agenda.
        if (this.panel() === 'turno' && !this.turno()) this.panel.set('vacio');
      },
      error: (e) => {
        this.cargando.set(false);
        this.error.set(mensajeError(e));
      },
    });
  }

  private columna(p: AgendaProfesional, rango: { desde: number; hasta: number }): Columna {
    const fila = (desde: number, hasta: number) => {
      const a = Math.max(desde, rango.desde);
      const b = Math.min(hasta, rango.hasta);
      if (b <= a) return null;
      const inicio = Math.floor((a - rango.desde) / MIN_FILA) + 1;
      const fin = Math.max(Math.ceil((b - rango.desde) / MIN_FILA) + 1, inicio + 1);
      return `${inicio} / ${fin}`;
    };
    const bloques: Bloque[] = [];
    const agregar = (b: Omit<Bloque, 'fila'>, desde: string, hasta: string) => {
      const f = fila(minutos(desde), minutos(hasta));
      if (f) bloques.push({ ...b, fila: f });
    };

    // Fuera de horario: lo que no cubren las franjas.
    const franjas = [...p.franjas].sort((a, b) => a.desde.localeCompare(b.desde));
    let libreDesde = hhmm(rango.desde);
    for (const f of [...franjas, { desde: hhmm(rango.hasta), hasta: hhmm(rango.hasta) }]) {
      if (f.desde > libreDesde) {
        agregar(
          {
            clave: `f${libreDesde}`,
            tipo: 'fuera',
            horario: `${libreDesde} a ${f.desde}`,
            titulo: franjas.length ? 'Fuera de horario' : 'No atiende turnos',
          },
          libreDesde,
          f.desde,
        );
      }
      if (f.hasta > libreDesde) libreDesde = f.hasta;
    }
    for (const [i, b] of p.bloqueos.entries()) {
      agregar(
        {
          clave: `b${i}`,
          tipo: 'bloqueo',
          horario: `${b.desde} a ${b.hasta}`,
          titulo: b.motivo || 'Bloqueado',
        },
        b.desde,
        b.hasta === '24:00' ? hhmm(rango.hasta) : b.hasta,
      );
    }
    for (const c of p.clases) {
      agregar(
        {
          clave: `c${c.id}`,
          tipo: 'clase',
          horario: `${c.hora} a ${c.horaFin}`,
          titulo: `${c.servicio} · ${c.ocupados}/${c.cupo}`,
        },
        c.hora,
        c.horaFin,
      );
    }
    for (const t of p.turnos) {
      agregar(
        {
          clave: `t${t.id}`,
          tipo: 'turno',
          horario: `${t.clase.hora} a ${t.clase.horaFin}`,
          titulo: `${t.clase.servicio} · ${t.cliente.nombre} ${t.cliente.apellido.charAt(0)}.`,
          turno: t,
        },
        t.clase.hora,
        t.clase.horaFin,
      );
    }

    return {
      id: p.id,
      nombre: p.nombre,
      horario: franjas.length
        ? 'Atiende ' + franjas.map((f) => `${f.desde} a ${f.hasta}`).join(' y ')
        : 'No atiende turnos este día',
      bloques,
    };
  }
}
