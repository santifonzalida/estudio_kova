import {
  afterRenderEffect,
  Component,
  computed,
  ElementRef,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { formatoDuracion, formatoPrecio, normalizar } from '../../core/formato';
import { Categoria, PlanMensual, Servicio } from '../reserva/reserva.models';

type Pestania = 'todos' | number;

/** Paso 1: catálogo con buscador, categorías, acordeón y detalle del servicio. */
@Component({
  selector: 'app-paso-servicio',
  host: { '(document:keydown.escape)': 'cerrarDetalle()' },
  template: `
    <section
      id="servicios"
      class="mx-auto flex max-w-[1200px] flex-wrap items-start gap-8 px-6 pt-8 pb-16"
    >
      <nav aria-label="Categorías" class="flex min-w-0 flex-[1_1_260px] flex-col gap-3">
        <div class="relative">
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="#56605A"
            stroke-width="2"
            aria-hidden="true"
            class="absolute top-[17px] left-[18px]"
          >
            <circle cx="11" cy="11" r="7"></circle>
            <path d="m20 20-3.5-3.5"></path>
          </svg>
          <label for="s-buscar" class="sr-only">Buscar servicio</label>
          <input
            id="s-buscar"
            type="search"
            placeholder="¿Qué servicio buscás?"
            [value]="busqueda()"
            (input)="busqueda.set($any($event.target).value)"
            class="h-13 w-full rounded-full border border-borde-input bg-white pr-[18px] pl-[46px] text-[15px] text-texto focus:border-acento focus:outline-2 focus:outline-offset-1 focus:outline-acento"
          />
        </div>
        <div class="flex flex-col">
          @for (c of lateral(); track c.id) {
            <button
              type="button"
              (click)="elegirPestania(c.id)"
              [attr.aria-current]="pestania() === c.id ? 'true' : null"
              class="min-h-13 px-5 text-left text-[15px] tracking-[0.03em]"
              [class]="
                pestania() === c.id
                  ? 'rounded-xl bg-gris-3 font-bold text-texto'
                  : 'border-b border-[#e6e9e5] font-semibold text-texto-3'
              "
            >
              {{ c.label }}
            </button>
          }
        </div>
      </nav>

      <div class="flex min-w-0 flex-[999_1_600px] flex-col gap-3.5">
        @if (sinResultados()) {
          <p class="m-0 rounded-2xl border border-borde bg-white p-8 text-center text-texto-2">
            No encontramos servicios con esa búsqueda.
          </p>
        }
        @for (g of grupos(); track g.id) {
          <div class="flex flex-col gap-3.5">
            <button
              type="button"
              (click)="alternar(g.id)"
              [attr.aria-expanded]="g.abierta"
              [attr.aria-controls]="'cat-' + g.id"
              class="flex min-h-18 w-full items-center justify-between rounded-[18px] px-7 text-left text-[17px] font-bold tracking-[0.03em] uppercase"
              [class]="g.abierta ? 'bg-acento text-white' : 'bg-gris-3 text-texto'"
            >
              <span>{{ g.nombre }}</span>
              @if (g.abierta) {
                <svg
                  width="24"
                  height="24"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2.2"
                  aria-hidden="true"
                >
                  <path d="M6 6l12 12M18 6 6 18"></path>
                </svg>
              } @else {
                <svg
                  width="24"
                  height="24"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2.2"
                  aria-hidden="true"
                >
                  <path d="M12 5v14M5 12h14"></path>
                </svg>
              }
            </button>
            @if (g.abierta) {
              <div
                [id]="'cat-' + g.id"
                class="grid grid-cols-[repeat(auto-fill,minmax(300px,1fr))] gap-4"
              >
                @for (s of g.servicios; track s.id) {
                  <article
                    class="flex flex-col gap-2.5 rounded-[18px] border border-borde bg-white p-6"
                  >
                    <h3 class="m-0 text-lg font-semibold">{{ s.nombre }}</h3>
                    <span class="text-sm text-texto-2">{{ duracion(s.duracionMin) }}</span>
                    @if (precio(s.precioEfectivo); as efectivo) {
                      <div class="flex items-center gap-2.5">
                        <span class="font-display text-[26px] font-semibold">{{ efectivo }}</span>
                        <span
                          class="rounded-full bg-gris px-2.5 py-1 text-xs font-semibold text-texto-3"
                          >Efectivo</span
                        >
                      </div>
                    }
                    @if (precio(s.precioTransferencia); as transf) {
                      <span class="text-sm text-texto-2">{{ transf }} Transferencia</span>
                    }
                    @if (s.precioEfectivo === null && s.precioTransferencia === null) {
                      <span class="text-[15px] font-medium text-texto-3">Precio a consultar</span>
                    }
                    <p class="m-0 mt-1 line-clamp-2 text-[15px] leading-[1.55] text-texto-2">
                      {{ s.descripcion }}
                    </p>
                    <button
                      type="button"
                      (click)="abrirDetalle(s)"
                      class="self-start py-1 text-[15px] text-acento underline"
                      [attr.aria-label]="'Más información sobre ' + s.nombre"
                    >
                      más información
                    </button>
                    @if (s.incluye) {
                      <div class="flex flex-col gap-2 rounded-xl bg-fondo px-4 py-3.5">
                        <span class="text-[13px] font-semibold">Este servicio incluye:</span>
                        <span class="text-sm text-texto-3">{{ s.incluye }}</span>
                      </div>
                    }
                    <button type="button" (click)="elegir.emit(s)" class="btn-primario mt-auto">
                      {{ cta(s) }}
                    </button>
                  </article>
                }
              </div>
            }
          </div>
        }
      </div>
    </section>

    @if (detalle(); as d) {
      <div
        class="fixed inset-0 z-10 flex items-center justify-center bg-[rgba(23,32,27,0.45)] p-6"
        (click)="cerrarDetalle()"
      >
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="detalle-titulo"
          (click)="$event.stopPropagation()"
          class="flex max-h-full w-full max-w-[560px] flex-col gap-4 overflow-y-auto rounded-[20px] bg-white p-7"
        >
          <div class="flex items-start justify-between gap-3">
            <div class="flex flex-col gap-1">
              <span class="text-[13px] font-semibold tracking-[0.05em] text-acento uppercase">{{
                d.categoria
              }}</span>
              <h2 id="detalle-titulo" class="m-0 font-display text-[28px] font-semibold">
                {{ d.nombre }}
              </h2>
            </div>
            <button
              #cerrar
              type="button"
              (click)="cerrarDetalle()"
              aria-label="Cerrar"
              class="flex size-11 flex-none items-center justify-center rounded-full bg-gris text-texto"
            >
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                aria-hidden="true"
              >
                <path d="M6 6l12 12M18 6 6 18"></path>
              </svg>
            </button>
          </div>
          <dl class="m-0 flex flex-wrap gap-5 text-[15px]">
            <div class="flex flex-col gap-0.5">
              <dt class="text-xs tracking-[0.05em] text-texto-2 uppercase">Duración</dt>
              <dd class="m-0 font-bold">{{ duracion(d.duracionMin) }}</dd>
            </div>
            <div class="flex flex-col gap-0.5">
              <dt class="text-xs tracking-[0.05em] text-texto-2 uppercase">
                {{ d.planes.length ? 'Clase suelta · efectivo' : 'Efectivo' }}
              </dt>
              <dd class="m-0 font-bold">{{ precio(d.precioEfectivo) ?? 'A consultar' }}</dd>
            </div>
            <div class="flex flex-col gap-0.5">
              <dt class="text-xs tracking-[0.05em] text-texto-2 uppercase">
                {{ d.planes.length ? 'Clase suelta · transferencia' : 'Transferencia' }}
              </dt>
              <dd class="m-0 font-bold">{{ precio(d.precioTransferencia) ?? 'A consultar' }}</dd>
            </div>
          </dl>
          @if (d.planes.length) {
            <div class="flex flex-col gap-2">
              <span class="text-sm font-semibold">Planes mensuales</span>
              <ul aria-label="Planes mensuales" class="m-0 flex list-none flex-col gap-2 p-0">
                @for (p of d.planes; track p.clasesSemanales) {
                  <li
                    class="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 rounded-xl bg-fondo px-4 py-3 text-[15px]"
                  >
                    <span class="font-semibold">{{ nombrePlan(p.clasesSemanales) }}</span>
                    <span class="text-texto-3">{{ preciosPlan(p) }}</span>
                  </li>
                }
              </ul>
            </div>
          }
          <p class="m-0 text-base leading-[1.65] whitespace-pre-line text-texto-3">
            {{ d.descripcionLarga || d.descripcion }}
          </p>
          @if (d.incluye) {
            <div class="rounded-xl bg-fondo px-4 py-3.5 text-sm text-texto-3">
              <strong class="text-texto">Incluye:</strong> {{ d.incluye }}
            </div>
          }
          @if (d.profesionales.length) {
            <div class="flex flex-col gap-2">
              <span class="text-sm font-semibold">Lo realizan</span>
              <ul class="m-0 flex list-none flex-wrap gap-2 p-0">
                @for (p of d.profesionales; track p.id) {
                  <li class="rounded-full bg-acento-suave px-3 py-1.5 text-sm text-acento">
                    {{ p.nombre }}
                  </li>
                }
              </ul>
            </div>
          }
          <button type="button" (click)="elegirDesdeDetalle(d)" class="btn-primario mt-1">
            {{ cta(d) }}
          </button>
        </div>
      </div>
    }
  `,
})
export class PasoServicio {
  readonly categorias = input.required<Categoria[]>();
  readonly elegir = output<Servicio>();

  protected readonly busqueda = signal('');
  protected readonly pestania = signal<Pestania>('todos');
  /** Categorías abiertas en "Todos": empiezan todas cerradas, para ver la lista completa. */
  private readonly abiertas = signal<number[]>([]);
  protected readonly detalle = signal<Servicio | null>(null);

  private readonly botonCerrar = viewChild<ElementRef<HTMLButtonElement>>('cerrar');
  private focoPrevio: HTMLElement | null = null;

  protected readonly duracion = formatoDuracion;
  protected readonly precio = formatoPrecio;

  protected nombrePlan(n: number): string {
    return n === 1 ? '1 clase por semana' : `${n} clases por semana`;
  }

  protected preciosPlan(p: PlanMensual): string {
    const efectivo = formatoPrecio(p.precioEfectivo);
    const transferencia = formatoPrecio(p.precioTransferencia);
    return [
      efectivo && `${efectivo} en efectivo`,
      transferencia && `${transferencia} por transferencia`,
    ]
      .filter(Boolean)
      .join(' · ');
  }

  constructor() {
    // Al abrir el detalle, el foco va al botón "Cerrar".
    afterRenderEffect(() => this.botonCerrar()?.nativeElement.focus());
  }

  protected readonly lateral = computed(() => [
    { id: 'todos' as Pestania, label: 'Todos' },
    ...this.categorias().map((c) => ({ id: c.id as Pestania, label: c.nombre.toUpperCase() })),
  ]);

  protected readonly grupos = computed(() => {
    const q = normalizar(this.busqueda());
    const tab = this.pestania();
    const abiertas = this.abiertas();
    return this.categorias()
      .filter((c) => tab === 'todos' || tab === c.id)
      .map((c) => ({
        id: c.id,
        nombre: c.nombre,
        abierta: !!q || tab !== 'todos' || abiertas.includes(c.id),
        servicios: c.servicios.filter((s) => !q || normalizar(s.nombre).includes(q)),
      }))
      .filter((g) => !q || g.servicios.length > 0);
  });

  protected readonly sinResultados = computed(() => this.grupos().length === 0);

  protected cta(s: Servicio): string {
    return s.tipo === 'CLASE' ? 'Conocer días y horarios disponibles' : 'Agendar servicio';
  }

  protected elegirPestania(id: Pestania): void {
    this.pestania.set(id);
  }

  protected alternar(id: number): void {
    // Con una categoría elegida o con búsqueda, el acordeón queda siempre abierto.
    if (this.pestania() !== 'todos' || this.busqueda().trim()) return;
    this.abiertas.update((l) => (l.includes(id) ? l.filter((x) => x !== id) : [...l, id]));
  }

  protected abrirDetalle(s: Servicio): void {
    this.focoPrevio = document.activeElement as HTMLElement | null;
    this.detalle.set(s);
  }

  protected cerrarDetalle(): void {
    if (!this.detalle()) return;
    this.detalle.set(null);
    this.focoPrevio?.focus();
    this.focoPrevio = null;
  }

  protected elegirDesdeDetalle(s: Servicio): void {
    this.detalle.set(null);
    this.focoPrevio = null;
    this.elegir.emit(s);
  }
}
