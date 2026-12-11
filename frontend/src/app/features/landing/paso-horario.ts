import { Component, computed, inject, input, OnInit, output, signal } from '@angular/core';
import { urlWhatsapp } from '../../core/estudio';
import {
  diasHabiles,
  formatoDiaCorto,
  formatoDuracion,
  formatoFechaLarga,
  hoyEnEstudio,
} from '../../core/formato';
import { mensajeError } from '../reserva/errores';
import { ReservaApi } from '../reserva/reserva-api.service';
import { ClaseDisponible, Servicio } from '../reserva/reserva.models';
import { etiquetaCupo } from './cupo';

/** Días que se muestran en la tira (lunes a sábado). */
const DIAS_VISIBLES = 6;

/** Paso 2: día y horario de la clase. Para turnos de estética, pantalla pendiente. */
@Component({
  selector: 'app-paso-horario',
  template: `
    <div class="flex flex-col gap-5">
      <button type="button" (click)="volver.emit()" class="link-volver">← Cambiar servicio</button>

      @if (servicio().tipo === 'CLASE') {
        <div class="flex flex-col gap-1.5">
          <h2 class="m-0 font-display text-[30px] font-semibold">Elegí día y horario</h2>
          <p class="m-0 text-base text-texto-2">
            Elegí la clase que mejor te quede. Todas son para cualquier nivel.
          </p>
        </div>

        <div role="tablist" aria-label="Días" class="flex gap-2.5 overflow-x-auto pb-1">
          @for (d of tiraDias(); track d.fecha) {
            <button
              type="button"
              role="tab"
              [attr.aria-selected]="d.fecha === dia()"
              [attr.aria-label]="d.largo"
              (click)="elegirDia(d.fecha)"
              class="flex min-w-18 flex-col items-center gap-0.5 rounded-[14px] border px-3.5 py-2.5"
              [class]="
                d.fecha === dia()
                  ? 'border-acento bg-acento text-white'
                  : 'border-borde bg-white text-texto'
              "
            >
              <span class="text-[13px] tracking-[0.06em] uppercase">{{ d.dow }}</span>
              <span class="font-display text-2xl font-semibold">{{ d.num }}</span>
            </button>
          }
        </div>

        <div class="flex items-baseline justify-between gap-3">
          <h3 class="m-0 font-display text-xl font-semibold">{{ diaLargo() }}</h3>
          @if (!cargando() && !error()) {
            <span class="text-sm text-texto-2">
              {{ clasesDelDia().length }} {{ clasesDelDia().length === 1 ? 'clase' : 'clases' }}
            </span>
          }
        </div>

        @if (cargando()) {
          <p class="m-0 p-6 text-center text-texto-2" role="status">Buscando horarios…</p>
        } @else if (error(); as e) {
          <div
            class="flex flex-col items-center gap-3 rounded-[14px] border border-borde bg-white p-6 text-center"
            role="alert"
          >
            <p class="m-0 text-texto-2">{{ e }}</p>
            <button type="button" (click)="cargar()" class="btn-secundario">Reintentar</button>
          </div>
        } @else if (clasesDelDia().length === 0) {
          <p
            class="m-0 rounded-[14px] border border-dashed border-borde-input bg-white p-6 text-center text-texto-2"
          >
            No hay clases de este tipo este día. Probá con otro día.
          </p>
        } @else {
          <ul class="m-0 flex list-none flex-col gap-3 p-0">
            @for (c of clasesDelDia(); track c.id) {
              <li>
                <button
                  type="button"
                  (click)="elegirClase.emit(c.clase)"
                  [disabled]="c.cupo.tono === 'completa'"
                  [attr.aria-pressed]="c.id === claseElegida()?.id"
                  class="flex min-h-19 w-full items-center gap-5 rounded-[14px] px-[18px] py-3.5 text-texto disabled:opacity-60"
                  [class]="
                    c.id === claseElegida()?.id
                      ? 'border-2 border-acento bg-acento-tenue'
                      : 'border border-borde bg-white'
                  "
                >
                  <span class="flex min-w-18 flex-col items-start">
                    <span class="font-display text-[22px] font-semibold">{{ c.hora }}</span>
                    <span class="text-[13px] text-texto-2">{{ c.duracion }}</span>
                  </span>
                  <span class="flex flex-1 flex-col items-start gap-1 text-left">
                    <span class="text-base font-semibold">{{ servicio().nombre }}</span>
                    <span class="text-sm text-texto-2">con {{ c.profesional }}</span>
                  </span>
                  <span
                    class="rounded-full px-3 py-1.5 text-[13px] font-semibold whitespace-nowrap"
                    [class]="tonos[c.cupo.tono]"
                  >
                    {{ c.cupo.texto }}
                  </span>
                </button>
              </li>
            }
          </ul>
        }
      } @else {
        <h2 class="m-0 font-display text-[30px] font-semibold">Elegí profesional, día y hora</h2>
        <!-- PENDIENTE (docs/ESPECIFICACION.md): paso 2 para turnos de estética, a diseñar. -->
        <div
          class="flex flex-col gap-3 rounded-2xl border border-dashed border-borde-input bg-white p-8 text-[15px] leading-[1.55] text-texto-2"
        >
          <p class="m-0">Todavía no se pueden reservar turnos de estética desde la web.</p>
          <p class="m-0">
            Para agendar <strong class="text-texto">{{ servicio().nombre }}</strong>, comunicate con
            el estudio.
          </p>
          @if (whatsapp(); as wa) {
            <a
              [href]="wa"
              target="_blank"
              rel="noopener"
              class="btn-primario self-start no-underline hover:text-white"
            >
              Consultar por WhatsApp
            </a>
          }
        </div>
      }
    </div>
  `,
})
export class PasoHorario implements OnInit {
  private readonly api = inject(ReservaApi);

  readonly servicio = input.required<Servicio>();
  readonly claseElegida = input<ClaseDisponible | null>(null);
  readonly elegirClase = output<ClaseDisponible>();
  readonly volver = output<void>();

  protected readonly tonos = {
    completa: 'bg-gris-2 text-texto-2',
    pocos: 'bg-pendiente-bg text-pendiente',
    libre: 'bg-acento-suave text-acento',
  };

  private readonly dias = diasHabiles(hoyEnEstudio(), DIAS_VISIBLES);
  protected readonly dia = signal(this.dias[0]!);
  private readonly clases = signal<ClaseDisponible[]>([]);
  protected readonly cargando = signal(false);
  protected readonly error = signal<string | null>(null);

  protected readonly tiraDias = computed(() =>
    this.dias.map((fecha) => ({
      fecha,
      largo: formatoFechaLarga(fecha),
      ...formatoDiaCorto(fecha),
    })),
  );
  protected readonly diaLargo = computed(() => formatoFechaLarga(this.dia()));
  protected readonly clasesDelDia = computed(() =>
    this.clases()
      .filter((c) => c.fecha === this.dia())
      .map((c) => ({
        id: c.id,
        hora: c.hora,
        duracion: formatoDuracion(c.duracionMin),
        profesional: c.profesional.nombre,
        cupo: etiquetaCupo(c.libres),
        clase: c,
      })),
  );
  protected readonly whatsapp = computed(() =>
    urlWhatsapp(`Hola, quiero agendar un turno de ${this.servicio().nombre}.`),
  );

  ngOnInit(): void {
    if (this.servicio().tipo === 'CLASE') this.cargar();
  }

  protected cargar(): void {
    this.cargando.set(true);
    this.error.set(null);
    const desde = this.dias[0]!;
    const hasta = this.dias[this.dias.length - 1]!;
    this.api.clases(this.servicio().id, desde, hasta).subscribe({
      next: (clases) => {
        this.clases.set(clases);
        this.cargando.set(false);
        // Si vuelve del paso 3 se queda en el día de la clase elegida;
        // si no, abre el primer día con lugar.
        const elegida = this.claseElegida();
        const conLugar = clases.find((c) => c.libres > 0);
        const inicial = elegida?.fecha ?? conLugar?.fecha;
        if (inicial && this.dias.includes(inicial)) this.dia.set(inicial);
      },
      error: (e) => {
        this.error.set(mensajeError(e));
        this.cargando.set(false);
      },
    });
  }

  protected elegirDia(fecha: string): void {
    this.dia.set(fecha);
  }
}
