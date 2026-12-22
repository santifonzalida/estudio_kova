import { Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { forkJoin } from 'rxjs';
import { formatoPrecio, hoyEnEstudio, nombreCorto } from '../../../core/formato';
import { mensajeError } from '../../reserva/errores';
import { AdminApi } from '../admin-api.service';
import { AlumnoGuardado, AlumnoPilates, HorarioPilates, PlanPilates } from '../admin.models';
import { diaMes, PagosAlumno } from './pagos-alumno';

type EstadoPagos = 'al-dia' | 'pendiente' | 'vencida';
type Filtro = 'todos' | EstadoPagos;

/** En qué está el alumno con las cuotas: lo que más urge primero. */
function estadoPagos(a: AlumnoPilates): EstadoPagos {
  if (a.cuotas.vencidas > 0) return 'vencida';
  if (a.cuotas.delMes?.estado === 'PENDIENTE') return 'pendiente';
  return 'al-dia';
}

const DIAS = ['', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];
const DIAS_CORTOS = ['', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];

/** Alumnos de Pilates: cada uno con su plan mensual y sus horarios fijos. */
@Component({
  selector: 'app-alumnos-pilates',
  host: { class: 'flex flex-col gap-6' },
  imports: [ReactiveFormsModule, PagosAlumno],
  template: `
    <div class="flex flex-wrap items-end justify-between gap-4">
      <div class="flex flex-col gap-1">
        <h1 class="titulo-panel">Alumnos</h1>
        <p class="m-0 text-[15px] text-texto-2">
          Cada alumno tiene un plan mensual y un lugar fijo en sus horarios de cada semana.
        </p>
      </div>
      @if (editando() || pagosDe()) {
        <button type="button" class="btn-panel" (click)="nuevo()">+ Nuevo alumno</button>
      }
    </div>

    @if (error(); as e) {
      <p class="aviso-error" role="alert">{{ e }}</p>
    }
    @if (aviso(); as a) {
      <div class="aviso-ok flex flex-col gap-1" role="status">
        <span>{{ a.texto }}</span>
        @if (a.sinLugar.length) {
          <span
            >No había lugar en {{ a.sinLugar.join(', ') }}: esas clases no las tiene. Podés sumarlo
            a otra desde el calendario.</span
          >
        }
      </div>
    }

    <div class="flex flex-wrap items-start gap-6">
      <section
        class="flex min-w-0 flex-[999_1_420px] flex-col tarjeta"
        aria-label="Alumnos de Pilates"
      >
        @if (alumnos()?.length) {
          <div
            role="tablist"
            aria-label="Filtrar por pagos"
            class="mb-3 flex flex-wrap gap-1 self-start rounded-xl border border-borde bg-white p-1"
          >
            @for (t of filtros; track t.id) {
              <button
                type="button"
                role="tab"
                [attr.aria-selected]="filtro() === t.id"
                (click)="filtro.set(t.id)"
                class="h-[34px] rounded-lg px-3 text-sm"
                [class]="
                  filtro() === t.id
                    ? 'bg-acento font-semibold text-white'
                    : 'text-texto-3 hover:bg-gris'
                "
              >
                {{ t.label }} <span class="opacity-80">{{ totales()[t.id] }}</span>
              </button>
            }
          </div>
        }
        @if (filtrados(); as lista) {
          @if (lista.length) {
            <ul class="m-0 flex list-none flex-col p-0">
              @for (a of lista; track a.id) {
                <li
                  class="flex flex-wrap items-center gap-3 border-t border-gris-2 py-3 first:border-t-0"
                >
                  <div class="flex min-w-0 flex-[1_1_220px] flex-col gap-0.5">
                    <span class="text-[15px] font-semibold"
                      >{{ a.cliente.nombre }} {{ a.cliente.apellido }}</span
                    >
                    <span class="text-[13px] break-all text-texto-2">{{ a.cliente.email }}</span>
                    <span class="text-[13px] text-texto-3">{{ horariosTexto(a) }}</span>
                  </div>
                  @if (a.hasta) {
                    <span class="etiqueta etiqueta-neutra">Hasta el {{ diaMes(a.hasta) }}</span>
                  } @else if (a.desde > hoy) {
                    <span class="etiqueta etiqueta-pendiente"
                      >Empieza el {{ diaMes(a.desde) }}</span
                    >
                  }
                  <span class="etiqueta etiqueta-neutra">{{
                    nombrePlan(a.plan.clasesSemanales)
                  }}</span>
                  @if (etiquetaPagos(a); as e) {
                    <span class="etiqueta" [class]="e.clase">{{ e.texto }}</span>
                  }
                  <div class="flex gap-2">
                    <button
                      type="button"
                      class="btn-chico"
                      [attr.aria-pressed]="pagosDe()?.id === a.id"
                      [attr.aria-label]="'Pagos de ' + a.cliente.nombre + ' ' + a.cliente.apellido"
                      (click)="verPagos(a)"
                    >
                      Pagos
                    </button>
                    @if (!a.hasta) {
                      <button
                        type="button"
                        class="btn-chico"
                        [attr.aria-pressed]="editando()?.id === a.id"
                        [attr.aria-label]="
                          'Editar a ' + a.cliente.nombre + ' ' + a.cliente.apellido
                        "
                        (click)="editar(a)"
                      >
                        Editar
                      </button>
                    }
                  </div>
                </li>
              }
            </ul>
          } @else if (alumnos()?.length) {
            <p class="m-0 text-texto-2">No hay alumnos en este grupo.</p>
          } @else {
            <p class="m-0 text-texto-2">
              Todavía no hay alumnos. Cargá el primero con su plan y sus horarios.
            </p>
          }
        } @else if (!error()) {
          <p class="m-0 text-texto-2" role="status">Cargando…</p>
        }
      </section>

      @if (pagosDe(); as a) {
        <section class="flex min-w-0 flex-[1_1_340px] flex-col tarjeta" aria-labelledby="h-pagos">
          <app-pagos-alumno [alumno]="a" (cambio)="cargar()" (cerrar)="pagosDe.set(null)" />
        </section>
      } @else {
        <form
          class="flex min-w-0 flex-[1_1_340px] flex-col gap-4 tarjeta"
          aria-labelledby="h-form-alumno"
          [formGroup]="form"
          (ngSubmit)="guardar()"
          novalidate
        >
          <h2 id="h-form-alumno" class="m-0 font-display text-xl font-semibold">
            {{ editando() ? 'Editar alumno' : 'Nuevo alumno' }}
          </h2>
          @if (errorForm(); as e) {
            <p class="aviso-error text-sm" role="alert">{{ e }}</p>
          }
          <div class="flex flex-wrap gap-3">
            <div class="flex min-w-0 flex-[1_1_140px] flex-col gap-1.5">
              <label for="a-nombre" class="text-sm font-medium">Nombre</label>
              <input
                id="a-nombre"
                class="campo"
                formControlName="nombre"
                autocomplete="off"
                maxlength="100"
                [attr.aria-invalid]="invalido('nombre')"
              />
            </div>
            <div class="flex min-w-0 flex-[1_1_140px] flex-col gap-1.5">
              <label for="a-apellido" class="text-sm font-medium">Apellido</label>
              <input
                id="a-apellido"
                class="campo"
                formControlName="apellido"
                autocomplete="off"
                maxlength="100"
                [attr.aria-invalid]="invalido('apellido')"
              />
            </div>
          </div>
          <div class="flex flex-col gap-1.5">
            <label for="a-email" class="text-sm font-medium">Correo</label>
            <input
              id="a-email"
              type="email"
              class="campo"
              formControlName="email"
              autocomplete="off"
              [attr.aria-invalid]="invalido('email')"
            />
          </div>
          <div class="flex flex-col gap-1.5">
            <label for="a-telefono" class="text-sm font-medium">Teléfono</label>
            <input
              id="a-telefono"
              type="tel"
              class="campo"
              formControlName="telefono"
              autocomplete="off"
              [attr.aria-invalid]="invalido('telefono')"
            />
          </div>

          <fieldset class="m-0 flex flex-col gap-2 border-0 p-0">
            <legend class="mb-1.5 p-0 text-sm font-medium">Plan</legend>
            @for (p of planes(); track p.id) {
              <label
                class="flex cursor-pointer items-center gap-3 rounded-[10px] border p-3"
                [class]="
                  valores().clasesSemanales === p.clasesSemanales
                    ? 'border-acento bg-acento-tenue'
                    : 'border-borde'
                "
              >
                <input type="radio" formControlName="clasesSemanales" [value]="p.clasesSemanales" />
                <span class="flex flex-col gap-0.5">
                  <strong class="text-[15px]">{{ nombrePlan(p.clasesSemanales) }}</strong>
                  <span class="text-[13px] text-texto-2">{{ preciosPlan(p) }}</span>
                </span>
              </label>
            }
          </fieldset>

          <fieldset
            class="m-0 flex flex-col gap-2 border-0 p-0"
            aria-describedby="a-horarios-ayuda"
          >
            <legend class="mb-1 p-0 text-sm font-medium">Horarios fijos</legend>
            <span
              id="a-horarios-ayuda"
              class="text-[13px]"
              [class]="enviado() && !horariosOk() ? 'text-peligro' : 'text-texto-2'"
            >
              {{ ayudaHorarios() }}
            </span>
            @for (h of horarios(); track h.serieId) {
              <label
                class="flex items-center gap-3 rounded-[10px] border p-3"
                [class]="
                  elegidos().includes(h.serieId)
                    ? 'cursor-pointer border-acento bg-acento-tenue'
                    : sinLugarFijo(h)
                      ? 'border-borde opacity-60'
                      : 'cursor-pointer border-borde'
                "
              >
                <input
                  type="checkbox"
                  [checked]="elegidos().includes(h.serieId)"
                  [disabled]="!elegidos().includes(h.serieId) && sinLugarFijo(h)"
                  (change)="alternar(h.serieId)"
                />
                <span class="flex flex-col gap-0.5">
                  <strong class="text-[15px]">{{ dia(h.diaSemana) }} {{ h.hora }}</strong>
                  <span class="text-[13px] text-texto-2"
                    >{{ nombreCorto(h.profesional.nombre) }} · {{ lugaresTexto(h) }}</span
                  >
                </span>
              </label>
            } @empty {
              <p class="m-0 text-[13px] text-texto-2">
                No hay clases que se repitan todas las semanas. Creálas desde el calendario con
                "Repetir todas las semanas".
              </p>
            }
          </fieldset>

          @if (!editando()) {
            <div class="flex flex-col gap-1.5">
              <label for="a-desde" class="text-sm font-medium">Empieza el</label>
              <input
                id="a-desde"
                type="date"
                class="campo"
                formControlName="desde"
                [attr.aria-invalid]="invalido('desde')"
              />
            </div>
          }

          <div class="flex flex-wrap gap-2.5">
            <button type="submit" class="btn-panel" [disabled]="guardando()">Guardar</button>
            @if (editando(); as a) {
              <button type="button" class="btn-panel-secundario" (click)="nuevo()">Cancelar</button>
              <button
                type="button"
                class="btn-panel-secundario ml-auto text-peligro"
                [disabled]="guardando()"
                (click)="darDeBaja(a)"
              >
                Dar de baja
              </button>
            }
          </div>
        </form>
      }
    </div>
  `,
})
export class AlumnosPilates {
  private readonly api = inject(AdminApi);

  protected readonly hoy = hoyEnEstudio();
  protected readonly alumnos = signal<AlumnoPilates[] | null>(null);
  protected readonly planes = signal<PlanPilates[]>([]);
  protected readonly horarios = signal<HorarioPilates[]>([]);
  protected readonly editando = signal<AlumnoPilates | null>(null);
  protected readonly pagosDe = signal<AlumnoPilates | null>(null);
  protected readonly filtro = signal<Filtro>('todos');
  protected readonly filtros: { id: Filtro; label: string }[] = [
    { id: 'todos', label: 'Todos' },
    { id: 'al-dia', label: 'Al día' },
    { id: 'pendiente', label: 'Pendientes' },
    { id: 'vencida', label: 'Vencidas' },
  ];
  protected readonly totales = computed(() => {
    const t: Record<Filtro, number> = { todos: 0, 'al-dia': 0, pendiente: 0, vencida: 0 };
    for (const a of this.alumnos() ?? []) {
      t.todos++;
      t[estadoPagos(a)]++;
    }
    return t;
  });
  protected readonly filtrados = computed(() => {
    const l = this.alumnos();
    const f = this.filtro();
    return l && f !== 'todos' ? l.filter((a) => estadoPagos(a) === f) : l;
  });
  protected readonly elegidos = signal<number[]>([]);
  protected readonly guardando = signal(false);
  protected readonly enviado = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly errorForm = signal<string | null>(null);
  protected readonly aviso = signal<{ texto: string; sinLugar: string[] } | null>(null);

  protected readonly form = inject(FormBuilder).nonNullable.group({
    nombre: ['', [Validators.required, Validators.pattern(/\S/), Validators.maxLength(100)]],
    apellido: ['', [Validators.required, Validators.pattern(/\S/), Validators.maxLength(100)]],
    email: ['', [Validators.required, Validators.email]],
    telefono: [
      '',
      [Validators.required, Validators.minLength(6), Validators.pattern(/^[0-9+()\-\s]+$/)],
    ],
    clasesSemanales: [1, Validators.required],
    desde: [this.hoy, Validators.required],
  });
  protected readonly valores = toSignal(this.form.valueChanges, {
    initialValue: this.form.getRawValue(),
  });

  protected readonly horariosOk = computed(
    () => this.elegidos().length === this.valores().clasesSemanales,
  );
  protected readonly ayudaHorarios = computed(() => {
    const n = this.valores().clasesSemanales ?? 1;
    const elegidos = this.elegidos().length;
    const pedido = n === 1 ? 'Elegí 1 horario' : `Elegí ${n} horarios`;
    return `${pedido}, uno por clase semanal del plan (${elegidos} elegido${elegidos === 1 ? '' : 's'}).`;
  });

  protected readonly nombreCorto = nombreCorto;
  protected readonly diaMes = diaMes;
  protected readonly dia = (n: number) => DIAS[n];

  constructor() {
    this.cargar();
  }

  protected nombrePlan(n: number): string {
    return n === 1 ? '1 clase por semana' : `${n} clases por semana`;
  }

  protected preciosPlan(p: PlanPilates): string {
    const e = formatoPrecio(p.precioEfectivo);
    const t = formatoPrecio(p.precioTransferencia);
    if (!e && !t) return 'Sin precio cargado';
    return (
      [e && `${e} efectivo`, t && `${t} transferencia`].filter(Boolean).join(' · ') + ' por mes'
    );
  }

  protected etiquetaPagos(a: AlumnoPilates): { texto: string; clase: string } | null {
    const { delMes, vencidas } = a.cuotas;
    if (vencidas > 1) return { texto: `${vencidas} cuotas vencidas`, clase: 'etiqueta-peligro' };
    if (vencidas === 1) return { texto: 'Cuota vencida', clase: 'etiqueta-peligro' };
    if (delMes?.estado === 'PENDIENTE') {
      return { texto: `Pendiente · vence el ${diaMes(delMes.vence)}`, clase: 'etiqueta-pendiente' };
    }
    if (delMes?.estado === 'PAGADA') return { texto: 'Al día', clase: 'etiqueta-ok' };
    return null;
  }

  protected verPagos(a: AlumnoPilates): void {
    this.aviso.set(null);
    this.nuevo();
    this.pagosDe.set(a);
  }

  protected horariosTexto(a: AlumnoPilates): string {
    return a.horarios
      .map((h) => `${DIAS_CORTOS[h.diaSemana]} ${h.hora} (${nombreCorto(h.profesional.nombre)})`)
      .join(' · ');
  }

  /** Lugares fijos sin contar a quien se está editando. */
  private inscriptosSinMi(h: HorarioPilates): number {
    const propio = this.editando()?.horarios.some((x) => x.serieId === h.serieId) ? 1 : 0;
    return h.inscriptos - propio;
  }

  protected sinLugarFijo(h: HorarioPilates): boolean {
    return this.inscriptosSinMi(h) >= h.cupo;
  }

  protected lugaresTexto(h: HorarioPilates): string {
    const n = this.inscriptosSinMi(h);
    if (n >= h.cupo) return `Completo (${h.cupo} alumnos fijos)`;
    return `${n} de ${h.cupo} lugares fijos ocupados`;
  }

  protected invalido(campo: keyof typeof this.form.controls): boolean {
    return this.enviado() && this.form.controls[campo].invalid;
  }

  protected alternar(serieId: number): void {
    this.elegidos.update((l) =>
      l.includes(serieId) ? l.filter((x) => x !== serieId) : [...l, serieId],
    );
  }

  protected nuevo(): void {
    this.pagosDe.set(null);
    this.editando.set(null);
    this.errorForm.set(null);
    this.enviado.set(false);
    this.elegidos.set([]);
    this.form.reset({ clasesSemanales: 1, desde: this.hoy });
  }

  protected editar(a: AlumnoPilates): void {
    this.pagosDe.set(null);
    this.aviso.set(null);
    this.errorForm.set(null);
    this.enviado.set(false);
    this.editando.set(a);
    this.elegidos.set(a.horarios.map((h) => h.serieId));
    this.form.reset({
      nombre: a.cliente.nombre,
      apellido: a.cliente.apellido,
      email: a.cliente.email,
      telefono: a.cliente.telefono,
      clasesSemanales: a.plan.clasesSemanales,
      desde: a.desde,
    });
  }

  protected guardar(): void {
    this.enviado.set(true);
    this.errorForm.set(null);
    this.aviso.set(null);
    if (this.form.invalid || !this.horariosOk()) {
      this.errorForm.set(this.form.invalid ? 'Revisá los datos marcados.' : this.ayudaHorarios());
      return;
    }
    const v = this.form.getRawValue();
    const datos = {
      nombre: v.nombre.trim(),
      apellido: v.apellido.trim(),
      email: v.email.trim(),
      telefono: v.telefono.trim(),
      clasesSemanales: v.clasesSemanales,
      serieIds: this.elegidos(),
    };
    const a = this.editando();
    const op = a
      ? this.api.editarAlumnoPilates(a.id, datos)
      : this.api.crearAlumnoPilates({ ...datos, desde: v.desde });
    this.guardando.set(true);
    op.subscribe({
      next: (r) => {
        this.guardando.set(false);
        this.avisar(r, a ? 'Guardamos los cambios de' : 'Inscribimos a');
        this.nuevo();
        this.cargar();
      },
      error: (e) => {
        this.guardando.set(false);
        this.errorForm.set(mensajeError(e));
      },
    });
  }

  protected darDeBaja(a: AlumnoPilates): void {
    const nombre = `${a.cliente.nombre} ${a.cliente.apellido}`;
    if (
      !confirm(
        `¿Dar de baja a ${nombre} desde hoy? Se liberan sus lugares fijos en las clases que vienen.`,
      )
    ) {
      return;
    }
    this.guardando.set(true);
    this.errorForm.set(null);
    this.api.bajaAlumnoPilates(a.id).subscribe({
      next: () => {
        this.guardando.set(false);
        this.aviso.set({ texto: `${nombre} quedó dado de baja.`, sinLugar: [] });
        this.nuevo();
        this.cargar();
      },
      error: (e) => {
        this.guardando.set(false);
        this.errorForm.set(mensajeError(e));
      },
    });
  }

  private avisar(r: AlumnoGuardado, accion: string): void {
    const c = r.alumno.cliente;
    this.aviso.set({
      texto: `${accion} ${c.nombre} ${c.apellido}.`,
      sinLugar: r.sinLugar.map((s) => `${diaMes(s.fecha)} ${s.hora}`),
    });
  }

  protected cargar(): void {
    this.error.set(null);
    forkJoin({
      alumnos: this.api.alumnosPilates(),
      planes: this.api.planesPilates(),
      horarios: this.api.horariosPilates(),
    }).subscribe({
      next: (d) => {
        this.alumnos.set(d.alumnos);
        this.planes.set(d.planes);
        this.horarios.set(d.horarios);
      },
      error: (e) => this.error.set(mensajeError(e)),
    });
  }
}
