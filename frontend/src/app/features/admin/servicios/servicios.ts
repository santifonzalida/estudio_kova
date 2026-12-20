import { Component, computed, inject, signal } from '@angular/core';
import { forkJoin, Observable } from 'rxjs';
import {
  formatoDuracion,
  formatoFechaLarga,
  formatoPrecio,
  normalizar,
} from '../../../core/formato';
import { mensajeError } from '../../reserva/errores';
import { AdminApi } from '../admin-api.service';
import {
  CategoriaAdmin,
  ImpactoDesactivar,
  ProfesionalAdmin,
  ServicioAdmin,
} from '../admin.models';
import { Edicion, FormServicio } from './form-servicio';

const plural = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;

/** Catálogo del estudio: servicios agrupados por categoría. */
@Component({
  selector: 'app-servicios',
  // Las secciones de la página se separan entre sí (el host es el contenedor).
  host: { class: 'flex flex-col gap-6' },
  imports: [FormServicio],
  template: `
    <div class="flex flex-col gap-1">
      <h1 class="titulo-panel">Servicios</h1>
      <p class="m-0 text-[15px] text-texto-2">
        Lo que ofrece el estudio. Los servicios activos se muestran en el sitio.
      </p>
    </div>

    @if (error(); as e) {
      <p class="aviso-error" role="alert">{{ e }}</p>
    }

    <div class="flex flex-wrap items-start gap-5">
      <div class="flex min-w-0 flex-[999_1_460px] flex-col gap-6">
        <div class="flex flex-wrap items-center gap-3">
          <label for="s-buscar" class="sr-only">Buscar servicio</label>
          <input
            id="s-buscar"
            type="search"
            class="campo h-11 flex-[1_1_220px]"
            placeholder="Buscar servicio"
            [value]="busqueda()"
            (input)="busqueda.set($any($event.target).value)"
          />
          <form class="flex flex-[1_1_280px] gap-2" (submit)="crearCategoria($event, nueva)">
            <label for="c-nueva" class="sr-only">Nombre de la nueva categoría</label>
            <input
              #nueva
              id="c-nueva"
              class="campo h-11 min-w-0 flex-1"
              maxlength="100"
              placeholder="Nueva categoría"
            />
            <button type="submit" class="btn-panel-secundario" [disabled]="ocupado()">
              Agregar
            </button>
          </form>
        </div>

        @if (categorias().length > 1 && !buscando()) {
          <button type="button" class="btn-chico self-end" (click)="alternarTodas()">
            {{ todasContraidas() ? 'Expandir todas' : 'Contraer todas' }}
          </button>
        }

        @for (g of grupos(); track g.categoria.id; let primero = $first, ultimo = $last) {
          @let c = g.categoria;
          <section class="flex flex-col gap-3" [attr.aria-label]="c.nombre">
            <div class="flex flex-wrap items-center justify-between gap-2">
              @if (renombrando() === c.id) {
                <form class="flex min-w-0 flex-1 gap-2" (submit)="renombrar($event, c, nombre)">
                  <label for="c-nombre" class="sr-only">Nombre de la categoría</label>
                  <input
                    #nombre
                    id="c-nombre"
                    class="campo h-9 min-w-0 flex-1"
                    maxlength="100"
                    [value]="c.nombre"
                    (keydown.escape)="renombrando.set(null)"
                  />
                  <button type="submit" class="btn-chico-primario" [disabled]="ocupado()">
                    Guardar
                  </button>
                  <button type="button" class="btn-chico" (click)="renombrando.set(null)">
                    Cancelar
                  </button>
                </form>
              } @else {
                <div class="flex flex-wrap items-center gap-2">
                  <h2 class="m-0 font-display text-[20px] font-semibold">
                    <button
                      type="button"
                      class="flex min-h-11 items-center gap-2 text-left"
                      [attr.aria-expanded]="g.abierta"
                      [attr.aria-controls]="'cat-' + c.id"
                      [disabled]="buscando()"
                      (click)="alternarGrupo(c.id)"
                    >
                      <svg
                        width="18"
                        height="18"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        stroke-width="2"
                        class="flex-none transition-transform"
                        [class.rotate-90]="g.abierta"
                        aria-hidden="true"
                      >
                        <path d="m9 18 6-6-6-6"></path>
                      </svg>
                      {{ c.nombre }}
                    </button>
                  </h2>
                  <span class="text-[13px] text-texto-2">{{
                    plural(g.servicios.length, 'servicio', 'servicios')
                  }}</span>
                  @if (!c.activa) {
                    <span class="etiqueta etiqueta-neutra">No se muestra en el sitio</span>
                  }
                </div>
                <div class="flex flex-wrap gap-2">
                  @if (!buscando()) {
                    <button
                      type="button"
                      class="btn-chico"
                      [attr.aria-label]="'Subir ' + c.nombre"
                      [disabled]="primero || ocupado()"
                      (click)="mover(c, -1)"
                    >
                      ↑
                    </button>
                    <button
                      type="button"
                      class="btn-chico"
                      [attr.aria-label]="'Bajar ' + c.nombre"
                      [disabled]="ultimo || ocupado()"
                      (click)="mover(c, 1)"
                    >
                      ↓
                    </button>
                  }
                  <button
                    type="button"
                    class="btn-chico"
                    [attr.aria-label]="'Renombrar ' + c.nombre"
                    (click)="renombrando.set(c.id)"
                  >
                    Renombrar
                  </button>
                  <button
                    type="button"
                    class="btn-chico"
                    [attr.aria-label]="(c.activa ? 'Ocultar ' : 'Mostrar ') + c.nombre"
                    [disabled]="ocupado()"
                    (click)="alternarCategoria(c)"
                  >
                    {{ c.activa ? 'Ocultar' : 'Mostrar' }}
                  </button>
                  <button
                    type="button"
                    class="btn-chico"
                    [attr.aria-label]="'Nuevo servicio en ' + c.nombre"
                    (click)="nuevo(c.id)"
                  >
                    + Servicio
                  </button>
                </div>
              }
            </div>

            <div [id]="'cat-' + c.id" [hidden]="!g.abierta">
              @if (!g.abierta) {
                <!-- Contraída: no se dibujan sus servicios. -->
              } @else if (g.servicios.length) {
                <div class="grid grid-cols-[repeat(auto-fill,minmax(240px,1fr))] gap-4">
                  @for (s of g.servicios; track s.id) {
                    <article class="flex flex-col gap-3 tarjeta" [class.opacity-70]="!s.activo">
                      <div class="flex items-start justify-between gap-2">
                        <div class="flex min-w-0 flex-col gap-0.5">
                          <h3 class="m-0 text-base font-semibold">{{ s.nombre }}</h3>
                          <span class="text-[13px] text-texto-2">{{
                            duracion(s.duracionMin)
                          }}</span>
                        </div>
                      </div>
                      <div class="flex flex-col gap-0.5 text-[13px] text-texto-3">
                        @if (s.precioEfectivo === null && s.precioTransferencia === null) {
                          <span>Precio a consultar</span>
                        } @else {
                          <span
                            ><strong>{{ precio(s.precioEfectivo) ?? 'A consultar' }}</strong>
                            efectivo</span
                          >
                          <span
                            ><strong>{{ precio(s.precioTransferencia) ?? 'A consultar' }}</strong>
                            transferencia</span
                          >
                        }
                      </div>
                      <span class="text-[13px] text-texto-2">{{
                        profesionalesDe(s) || 'Sin profesionales asignados'
                      }}</span>
                      <div
                        class="mt-auto flex items-center justify-between border-t border-gris-2 pt-3"
                      >
                        <button
                          type="button"
                          role="switch"
                          [attr.aria-checked]="s.activo"
                          [attr.aria-label]="'Activo: ' + s.nombre"
                          [disabled]="ocupado()"
                          (click)="alternarActivo(s)"
                          class="flex min-h-11 items-center gap-2 text-[13px] text-texto-3"
                        >
                          <span
                            class="inline-flex h-6 w-10 rounded-xl p-0.5"
                            [class]="
                              s.activo ? 'justify-end bg-acento' : 'justify-start bg-[#b9c0bb]'
                            "
                            aria-hidden="true"
                          >
                            <span class="size-5 rounded-full bg-white"></span>
                          </span>
                          {{ s.activo ? 'Activo' : 'Inactivo' }}
                        </button>
                        <button
                          type="button"
                          class="text-sm text-acento underline"
                          [attr.aria-label]="'Editar ' + s.nombre"
                          (click)="editar(s)"
                        >
                          Editar
                        </button>
                      </div>
                    </article>
                  }
                </div>
              } @else {
                <p class="m-0 text-sm text-texto-2">
                  Sin servicios. La categoría no aparece en el sitio hasta que tenga uno activo.
                </p>
              }
            </div>
          </section>
        } @empty {
          @if (cargado()) {
            <p class="m-0 text-texto-2">
              {{
                buscando()
                  ? 'No hay servicios con esa búsqueda.'
                  : 'Todavía no hay categorías. Agregá la primera para cargar servicios.'
              }}
            </p>
          }
        }
      </div>

      <aside class="flex min-w-0 flex-[1_1_320px] flex-col gap-3.5 tarjeta">
        <app-form-servicio
          [edicion]="edicion()"
          [categorias]="categorias()"
          [profesionales]="profesionales()"
          (guardado)="alGuardar($event)"
          (cancelar)="edicion.set({ servicio: null, categoriaId: null })"
        />
        @if (aviso(); as a) {
          <p class="aviso-ok" role="status">{{ a }}</p>
        }
      </aside>
    </div>
  `,
})
export class Servicios {
  private readonly api = inject(AdminApi);

  protected readonly servicios = signal<ServicioAdmin[]>([]);
  protected readonly categorias = signal<CategoriaAdmin[]>([]);
  /**
   * Las que admiten clases (Pilates) no se muestran: la clase se maneja desde
   * el Calendario de clases y sus instructores, desde Profesionales.
   */
  private readonly ocultas = signal<CategoriaAdmin[]>([]);
  protected readonly profesionales = signal<ProfesionalAdmin[]>([]);
  protected readonly cargado = signal(false);
  protected readonly ocupado = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly aviso = signal<string | null>(null);

  protected readonly busqueda = signal('');
  protected readonly buscando = computed(() => !!this.busqueda().trim());
  /** Categorías contraídas: empiezan todas expandidas. */
  private readonly contraidas = signal<number[]>([]);
  protected readonly todasContraidas = computed(() =>
    this.categorias().every((c) => this.contraidas().includes(c.id)),
  );
  /** Categoría que se está renombrando. */
  protected readonly renombrando = signal<number | null>(null);
  protected readonly edicion = signal<Edicion>({ servicio: null, categoriaId: null });

  protected readonly duracion = formatoDuracion;
  protected readonly precio = formatoPrecio;
  protected readonly plural = plural;

  protected readonly grupos = computed(() => {
    const q = normalizar(this.busqueda());
    return this.categorias()
      .map((categoria) => ({
        categoria,
        // Al buscar se ven siempre los resultados.
        abierta: this.buscando() || !this.contraidas().includes(categoria.id),
        servicios: this.servicios().filter(
          (s) => s.categoria.id === categoria.id && normalizar(s.nombre).includes(q),
        ),
      }))
      .filter((g) => !q || g.servicios.length > 0);
  });

  constructor() {
    forkJoin({
      s: this.api.servicios(),
      c: this.api.categorias(),
      p: this.api.profesionales(),
    }).subscribe({
      next: ({ s, c, p }) => {
        const ocultas = new Set(c.filter((x) => x.permiteClases).map((x) => x.id));
        this.servicios.set(s.filter((x) => !ocultas.has(x.categoria.id)));
        this.ocultas.set(c.filter((x) => ocultas.has(x.id)));
        this.categorias.set(c.filter((x) => !ocultas.has(x.id)));
        this.profesionales.set(p);
        this.cargado.set(true);
      },
      error: (e) => this.error.set(mensajeError(e)),
    });
  }

  protected profesionalesDe(s: ServicioAdmin): string {
    return s.profesionales.map((p) => p.nombre).join(' · ');
  }

  protected alternarGrupo(id: number): void {
    this.contraidas.update((l) => (l.includes(id) ? l.filter((x) => x !== id) : [...l, id]));
  }

  protected alternarTodas(): void {
    this.contraidas.set(this.todasContraidas() ? [] : this.categorias().map((c) => c.id));
  }

  // ---------- Servicios ----------

  protected nuevo(categoriaId: number): void {
    this.abrir({ servicio: null, categoriaId });
  }

  protected editar(servicio: ServicioAdmin): void {
    this.abrir({ servicio, categoriaId: null });
  }

  private abrir(edicion: Edicion): void {
    this.aviso.set(null);
    this.edicion.set(edicion);
    document.getElementById('s-nombre')?.focus();
  }

  protected alGuardar(s: ServicioAdmin): void {
    const nuevo = !this.edicion().servicio;
    this.reemplazar(s);
    // Que se vea lo que se acaba de guardar.
    this.contraidas.update((l) => l.filter((id) => id !== s.categoria.id));
    this.edicion.set({ servicio: null, categoriaId: null });
    this.aviso.set(nuevo ? `${s.nombre} ya está creado.` : 'Cambios guardados.');
  }

  /** Desactivar avisa antes qué sigue en pie; activar es directo. */
  protected alternarActivo(s: ServicioAdmin): void {
    if (!s.activo) {
      this.cambiarActivo(s, true);
      return;
    }
    this.ejecutar(this.api.impactoDesactivar(s.id), (impacto) => {
      if (confirm(this.mensajeDesactivar(s, impacto))) this.cambiarActivo(s, false);
    });
  }

  private cambiarActivo(s: ServicioAdmin, activo: boolean): void {
    this.ejecutar(this.api.editarServicio(s.id, { activo }), (act) => this.reemplazar(act));
  }

  private mensajeDesactivar(s: ServicioAdmin, i: ImpactoDesactivar): string {
    const partes = [
      `¿Desactivar ${s.nombre}? Deja de mostrarse en el sitio y no admite reservas nuevas.`,
    ];
    if (i.clasesFuturas) {
      partes.push(
        `Tiene ${plural(i.clasesFuturas, 'clase programada', 'clases programadas')}` +
          ` hasta el ${formatoFechaLarga(i.ultimaClase!).toLowerCase()}, con` +
          ` ${plural(i.reservasActivas, 'reserva', 'reservas')}. Se mantienen: si no se van a` +
          ` dar, cancelalas desde el calendario.`,
      );
    }
    if (!i.clasesFuturas && i.reservasActivas) {
      partes.push(
        `Tiene ${plural(i.reservasActivas, 'turno reservado', 'turnos reservados')}. Se mantienen:` +
          ' si no se van a hacer, cancelalos desde el calendario.',
      );
    }
    if (i.seriesActivas) {
      partes.push('Las clases que se repiten todas las semanas dejan de generarse.');
    }
    return partes.join('\n\n');
  }

  private reemplazar(s: ServicioAdmin): void {
    // Uno nuevo, o que cambió de categoría, va al final.
    this.servicios.update((l) => {
      const actual = l.find((x) => x.id === s.id);
      return actual?.categoria.id === s.categoria.id
        ? l.map((x) => (x.id === s.id ? s : x))
        : [...l.filter((x) => x.id !== s.id), s];
    });
  }

  // ---------- Categorías ----------

  protected crearCategoria(ev: Event, campo: HTMLInputElement): void {
    ev.preventDefault();
    const nombre = campo.value.trim();
    if (!nombre) {
      campo.focus();
      return;
    }
    this.ejecutar(this.api.crearCategoria(nombre), (c) => {
      this.categorias.update((l) => [...l, c]);
      this.busqueda.set('');
      campo.value = '';
    });
  }

  protected renombrar(ev: Event, c: CategoriaAdmin, campo: HTMLInputElement): void {
    ev.preventDefault();
    const nombre = campo.value.trim();
    if (!nombre) {
      campo.focus();
      return;
    }
    this.ejecutar(this.api.editarCategoria(c.id, { nombre }), (act) => {
      this.actualizarCategoria(act);
      this.renombrando.set(null);
    });
  }

  protected alternarCategoria(c: CategoriaAdmin): void {
    const activos = this.servicios().filter((s) => s.categoria.id === c.id && s.activo).length;
    if (
      c.activa &&
      activos &&
      !confirm(
        `¿Ocultar ${c.nombre}? ${activos === 1 ? 'Su servicio activo deja' : `Sus ${activos} servicios activos dejan`}` +
          ' de mostrarse en el sitio. Las clases y reservas se mantienen.',
      )
    ) {
      return;
    }
    this.ejecutar(this.api.editarCategoria(c.id, { activa: !c.activa }), (act) =>
      this.actualizarCategoria(act),
    );
  }

  protected mover(c: CategoriaAdmin, paso: 1 | -1): void {
    const ids = this.categorias().map((x) => x.id);
    const i = ids.indexOf(c.id);
    [ids[i], ids[i + paso]] = [ids[i + paso]!, ids[i]!];
    // El backend pide la lista completa: las ocultas (Pilates) quedan primeras.
    const ocultas = this.ocultas().map((x) => x.id);
    this.ejecutar(this.api.ordenarCategorias([...ocultas, ...ids]), (l) =>
      this.categorias.set(l.filter((x) => !ocultas.includes(x.id))),
    );
  }

  private actualizarCategoria(c: CategoriaAdmin): void {
    this.categorias.update((l) => l.map((x) => (x.id === c.id ? c : x)));
  }

  private ejecutar<T>(op: Observable<T>, ok: (r: T) => void): void {
    this.ocupado.set(true);
    this.error.set(null);
    op.subscribe({
      next: (r) => {
        this.ocupado.set(false);
        ok(r);
      },
      error: (e) => {
        this.ocupado.set(false);
        this.error.set(mensajeError(e));
      },
    });
  }
}
