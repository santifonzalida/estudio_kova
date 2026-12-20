import { Component, inject, OnDestroy, signal } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { formatoCuando, iniciales } from '../../../core/formato';
import { mensajeError } from '../../reserva/errores';
import { AdminApi } from '../admin-api.service';
import { FiltroAlumnos, ListadoClientes } from '../admin.models';
import { ETIQUETA_ESTADO_ALUMNO } from './estado-alumno';
import { FichaAlumno } from './ficha-alumno';

type Pestania = 'todos' | FiltroAlumnos;

const PESTANIAS: { id: Pestania; label: string }[] = [
  { id: 'todos', label: 'Todos' },
  { id: 'activos', label: 'Activos' },
  { id: 'invitados', label: 'Invitados' },
  { id: 'inactivos', label: 'Inactivos' },
];

@Component({
  selector: 'app-alumnos',
  // Las secciones de la página se separan entre sí (el host es el contenedor).
  host: { class: 'flex flex-col gap-6' },
  imports: [FichaAlumno],
  template: `
    <div class="flex flex-wrap items-end justify-between gap-4">
      <div class="flex flex-col gap-1">
        <h1 class="titulo-panel">Clientes</h1>
        <p class="m-0 text-[15px] text-texto-2">
          Los invitados pasan a clientes cuando confirman su primera reserva, de clase o de turno.
        </p>
      </div>
      <button type="button" class="btn-panel" (click)="abrir(null)">+ Nuevo cliente</button>
    </div>

    <div class="flex flex-wrap items-center justify-between gap-3">
      <div
        role="tablist"
        aria-label="Filtrar"
        class="flex flex-wrap gap-1 rounded-xl border border-borde bg-white p-1"
      >
        @for (t of pestanias; track t.id) {
          <button
            type="button"
            role="tab"
            [attr.aria-selected]="pestania() === t.id"
            (click)="elegir(t.id)"
            class="h-[38px] rounded-lg px-3.5 text-sm"
            [class]="
              pestania() === t.id
                ? 'bg-acento font-semibold text-white'
                : 'text-texto-3 hover:bg-gris'
            "
          >
            {{ t.label }} <span class="opacity-80">{{ datos()?.totales?.[t.id] ?? '' }}</span>
          </button>
        }
      </div>
      <div class="relative w-[300px] max-w-full">
        <svg
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          stroke="#56605A"
          stroke-width="2"
          aria-hidden="true"
          class="absolute top-[15px] left-3.5"
        >
          <circle cx="11" cy="11" r="7"></circle>
          <path d="m20 20-3.5-3.5"></path>
        </svg>
        <label for="a-buscar" class="sr-only">Buscar cliente</label>
        <input
          id="a-buscar"
          class="campo pl-10"
          type="search"
          placeholder="Buscar por nombre o correo"
          (input)="buscar($any($event.target).value)"
        />
      </div>
    </div>

    @if (error(); as e) {
      <p class="aviso-error" role="alert">{{ e }}</p>
    }

    <div
      class="overflow-x-auto rounded-2xl border border-borde bg-white"
      [attr.aria-busy]="cargando()"
    >
      <table class="w-full min-w-[720px] border-collapse text-[15px]">
        <thead>
          <tr class="border-b border-borde text-left text-[13px] font-semibold text-texto-2">
            <th scope="col" class="px-4 py-3">Cliente</th>
            <th scope="col" class="px-4 py-3">Teléfono</th>
            <th scope="col" class="px-4 py-3">Estado</th>
            <th scope="col" class="px-4 py-3">Próxima clase</th>
            <th scope="col" class="px-4 py-3"><span class="sr-only">Acciones</span></th>
          </tr>
        </thead>
        <tbody>
          @for (a of datos()?.items ?? []; track a.id) {
            <tr class="border-b border-gris-2 last:border-b-0">
              <td class="px-4 py-3">
                <div class="flex items-center gap-3">
                  <div
                    class="flex size-9 flex-none items-center justify-center rounded-full bg-gris-3 text-[13px] font-semibold text-texto-3"
                    aria-hidden="true"
                  >
                    {{ iniciales(a.nombre + ' ' + a.apellido) }}
                  </div>
                  <div class="flex min-w-0 flex-col gap-0.5">
                    <span class="font-semibold">{{ a.nombre }} {{ a.apellido }}</span>
                    <span class="text-[13px] text-texto-2">{{ a.email }}</span>
                  </div>
                </div>
              </td>
              <td class="px-4 py-3 text-texto-3">{{ a.telefono }}</td>
              <td class="px-4 py-3">
                <span class="etiqueta" [class]="etiqueta[a.estado].clase">{{
                  etiqueta[a.estado].texto
                }}</span>
              </td>
              <td class="px-4 py-3 text-texto-3">
                {{ a.proximaClase ? cuando(a.proximaClase.fecha, a.proximaClase.hora) : '—' }}
              </td>
              <td class="px-4 py-3 text-right">
                <button
                  type="button"
                  class="text-sm text-acento underline"
                  (click)="abrir(a.id)"
                  [attr.aria-label]="'Ver ficha de ' + a.nombre + ' ' + a.apellido"
                >
                  Ver ficha
                </button>
              </td>
            </tr>
          } @empty {
            @if (datos()) {
              <tr>
                <td colspan="5" class="px-4 py-10 text-center text-texto-2">
                  {{
                    busqueda()
                      ? 'No hay clientes que coincidan con la búsqueda.'
                      : 'No hay clientes en esta pestaña.'
                  }}
                </td>
              </tr>
            }
          }
        </tbody>
      </table>
    </div>
    @if ((datos()?.items?.length ?? 0) >= 500) {
      <p class="m-0 text-[13px] text-texto-2">
        Se muestran los primeros 500. Usá el buscador para encontrar a alguien.
      </p>
    }

    @if (dialogo(); as d) {
      <app-ficha-alumno [id]="d.id" (cerrar)="dialogo.set(null)" (cambio)="cargar()" />
    }
  `,
})
export class Alumnos implements OnDestroy {
  private readonly api = inject(AdminApi);

  protected readonly pestanias = PESTANIAS;
  protected readonly etiqueta = ETIQUETA_ESTADO_ALUMNO;
  protected readonly iniciales = iniciales;
  protected readonly cuando = (fecha: string, hora: string) => formatoCuando(fecha, hora);

  protected readonly pestania = signal<Pestania>('todos');
  protected readonly busqueda = signal('');
  protected readonly datos = signal<ListadoClientes | null>(null);
  protected readonly cargando = signal(false);
  protected readonly error = signal<string | null>(null);
  /** Ficha abierta: id = null para "Nuevo cliente". */
  protected readonly dialogo = signal<{ id: string | null } | null>(null);

  private temporizador?: ReturnType<typeof setTimeout>;
  private pedido = 0;

  constructor() {
    this.cargar();
    if (inject(ActivatedRoute).snapshot.queryParamMap.has('nuevo')) this.abrir(null);
  }

  ngOnDestroy(): void {
    clearTimeout(this.temporizador);
  }

  protected elegir(p: Pestania): void {
    this.pestania.set(p);
    this.cargar();
  }

  protected buscar(texto: string): void {
    this.busqueda.set(texto);
    clearTimeout(this.temporizador);
    this.temporizador = setTimeout(() => this.cargar(), 300);
  }

  protected abrir(id: string | null): void {
    this.dialogo.set({ id });
  }

  cargar(): void {
    const n = ++this.pedido;
    const p = this.pestania();
    this.cargando.set(true);
    this.error.set(null);
    this.api.alumnos(p === 'todos' ? undefined : p, this.busqueda()).subscribe({
      next: (d) => {
        // Descarta respuestas viejas si se tipeó o cambió de pestaña.
        if (n !== this.pedido) return;
        this.datos.set(d);
        this.cargando.set(false);
      },
      error: (e) => {
        if (n !== this.pedido) return;
        this.cargando.set(false);
        this.error.set(mensajeError(e));
      },
    });
  }
}
