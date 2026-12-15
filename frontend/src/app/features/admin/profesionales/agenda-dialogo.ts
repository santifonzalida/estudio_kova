import {
  afterNextRender,
  Component,
  ElementRef,
  inject,
  input,
  OnInit,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { toSignal } from '@angular/core/rxjs-interop';
import { formatoDiaCorto, hoyEnEstudio } from '../../../core/formato';
import { mensajeError } from '../../reserva/errores';
import { AdminApi } from '../admin-api.service';
import { Bloqueo, Franja, NuevoBloqueo, ProfesionalAdmin } from '../admin.models';

const DIAS = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];
/** El estudio abre de lunes a sábado. */
const DIAS_ABIERTO = 6;

interface Dia {
  n: number;
  nombre: string;
  franjas: { desde: string; hasta: string }[];
}

/**
 * Horarios de atención y bloqueos de una profesional. Sin profesional muestra
 * solo los bloqueos de todo el estudio (feriados y cierres).
 */
@Component({
  selector: 'app-agenda-dialogo',
  imports: [ReactiveFormsModule],
  host: { '(document:keydown.escape)': 'cerrar.emit()' },
  template: `
    <div
      class="fixed inset-0 z-10 flex items-center justify-center bg-[rgba(23,32,27,0.45)] p-6 max-sm:p-3"
      (click)="cerrar.emit()"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="agenda-titulo"
        (click)="$event.stopPropagation()"
        class="flex max-h-full w-full max-w-[600px] flex-col gap-6 overflow-y-auto rounded-[20px] bg-white p-7 max-sm:p-5"
      >
        <div class="flex items-start justify-between gap-3">
          <div class="flex flex-col gap-1">
            <h2 id="agenda-titulo" class="m-0 font-display text-2xl font-semibold">
              {{ profesional() ? 'Horarios de ' + profesional()!.nombre : 'Feriados y cierres' }}
            </h2>
            <p class="m-0 text-sm text-texto-2">
              {{
                profesional()
                  ? 'Cuándo atiende turnos. Las clases tienen su propio horario en el calendario.'
                  : 'Días en los que nadie atiende turnos.'
              }}
            </p>
          </div>
          <button
            #cerrarBtn
            type="button"
            (click)="cerrar.emit()"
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

        @if (error(); as e) {
          <p class="aviso-error text-sm" role="alert">{{ e }}</p>
        }

        @if (profesional() && dias().length) {
          <section class="flex flex-col gap-3" aria-labelledby="h-semana">
            <h3 id="h-semana" class="m-0 text-base font-semibold">Semana habitual</h3>
            <ul class="m-0 flex list-none flex-col p-0">
              @for (d of dias(); track d.n) {
                <li
                  class="grid grid-cols-[5.5rem_1fr_auto] items-start gap-x-3 gap-y-2 border-t border-gris-2 py-2.5 max-sm:grid-cols-[1fr_auto]"
                >
                  <span class="pt-2.5 text-sm font-medium">{{ d.nombre }}</span>
                  <div class="flex min-w-0 flex-col gap-2 max-sm:order-last max-sm:col-span-2">
                    @for (f of d.franjas; track $index; let i = $index) {
                      <div class="flex items-center gap-2">
                        <input
                          type="time"
                          class="campo h-10 min-w-0 flex-1 px-2"
                          [attr.aria-label]="d.nombre + ', desde'"
                          [value]="f.desde"
                          (change)="cambiar(d.n, i, 'desde', $any($event.target).value)"
                        />
                        <span class="text-sm text-texto-2">a</span>
                        <input
                          type="time"
                          class="campo h-10 min-w-0 flex-1 px-2"
                          [attr.aria-label]="d.nombre + ', hasta'"
                          [value]="f.hasta"
                          (change)="cambiar(d.n, i, 'hasta', $any($event.target).value)"
                        />
                        <button
                          type="button"
                          class="flex size-10 flex-none items-center justify-center rounded-lg text-texto-2 hover:bg-gris"
                          [attr.aria-label]="'Quitar horario del ' + d.nombre.toLowerCase()"
                          (click)="quitar(d.n, i)"
                        >
                          ✕
                        </button>
                      </div>
                    } @empty {
                      <span class="pt-2.5 text-sm text-texto-2 max-sm:pt-0">No atiende</span>
                    }
                    @if (d.n === 1 && d.franjas.length) {
                      <button
                        type="button"
                        class="min-h-9 self-start text-[13px] text-acento underline"
                        (click)="copiarLunes()"
                      >
                        Copiar de martes a viernes
                      </button>
                    }
                  </div>
                  <div class="pt-0.5">
                    <button
                      type="button"
                      class="btn-chico"
                      [attr.aria-label]="'Agregar horario el ' + d.nombre.toLowerCase()"
                      (click)="agregar(d.n)"
                    >
                      + Horario
                    </button>
                  </div>
                </li>
              }
            </ul>
            @if (avisoHorarios(); as a) {
              <p class="aviso-ok" role="status">{{ a }}</p>
            }
            <button
              type="button"
              class="btn-panel self-end"
              [disabled]="guardando()"
              (click)="guardarHorarios()"
            >
              Guardar
            </button>
          </section>
        }

        <section class="flex flex-col gap-3" aria-labelledby="h-bloqueos">
          <h3 id="h-bloqueos" class="m-0 text-base font-semibold">
            {{ profesional() ? 'Días y horas sin atender' : 'Próximos cierres' }}
          </h3>
          <ul class="m-0 flex list-none flex-col p-0">
            @for (b of bloqueos(); track b.id) {
              <li
                class="flex items-center justify-between gap-3 border-t border-gris-2 py-2.5 text-sm"
              >
                <span class="flex flex-col gap-0.5">
                  <span class="font-medium">{{ cuando(b) }}</span>
                  @if (detalleBloqueo(b); as t) {
                    <span class="text-[13px] text-texto-2">{{ t }}</span>
                  }
                </span>
                @if (!profesional() || b.profesional) {
                  <button
                    type="button"
                    class="min-h-11 text-[13px] text-peligro underline"
                    [attr.aria-label]="'Quitar bloqueo: ' + cuando(b)"
                    [disabled]="guardando()"
                    (click)="borrar(b)"
                  >
                    Quitar
                  </button>
                }
              </li>
            } @empty {
              <li class="border-t border-gris-2 py-2.5 text-sm text-texto-2">No hay ninguno.</li>
            }
          </ul>

          <form
            [formGroup]="form"
            (ngSubmit)="bloquear()"
            novalidate
            class="flex flex-col gap-3 rounded-xl bg-fondo p-4"
          >
            <h4 class="m-0 text-sm font-semibold">
              {{ profesional() ? 'Agregar vacaciones o ausencia' : 'Agregar feriado o cierre' }}
            </h4>
            <div class="grid grid-cols-2 gap-2.5">
              <div class="flex flex-col gap-1">
                <label for="b-desde" class="text-[13px] font-medium">Desde</label>
                <input
                  id="b-desde"
                  type="date"
                  class="campo h-11"
                  formControlName="desde"
                  [min]="hoy"
                />
              </div>
              <div class="flex flex-col gap-1">
                <label for="b-hasta" class="text-[13px] font-medium">Hasta</label>
                <input
                  id="b-hasta"
                  type="date"
                  class="campo h-11"
                  formControlName="hasta"
                  [min]="valores().desde || hoy"
                />
              </div>
            </div>
            <label class="flex items-center gap-2.5 text-sm">
              <input type="checkbox" class="size-[18px] accent-acento" formControlName="porHoras" />
              Solo unas horas de un día
            </label>
            @if (valores().porHoras) {
              <div class="grid grid-cols-2 gap-2.5">
                <div class="flex flex-col gap-1">
                  <label for="b-hdesde" class="text-[13px] font-medium">De</label>
                  <input id="b-hdesde" type="time" class="campo h-11" formControlName="horaDesde" />
                </div>
                <div class="flex flex-col gap-1">
                  <label for="b-hhasta" class="text-[13px] font-medium">A</label>
                  <input id="b-hhasta" type="time" class="campo h-11" formControlName="horaHasta" />
                </div>
              </div>
            }
            <div class="flex flex-col gap-1">
              <label for="b-motivo" class="text-[13px] font-medium"
                >Motivo
                <span class="font-normal text-texto-2">(solo se ve en el panel)</span></label
              >
              <input id="b-motivo" class="campo h-11" maxlength="150" formControlName="motivo" />
            </div>
            @if (errorForm(); as e) {
              <p class="m-0 text-[13px] text-peligro" role="alert">{{ e }}</p>
            }
            @if (avisoBloqueo(); as a) {
              <p class="aviso-ok" role="status">{{ a }}</p>
            }
            <button type="submit" class="btn-panel self-end" [disabled]="guardando()">
              Guardar
            </button>
          </form>
        </section>
      </div>
    </div>
  `,
})
export class AgendaDialogo implements OnInit {
  private readonly api = inject(AdminApi);

  /** null = todo el estudio. */
  readonly profesional = input.required<ProfesionalAdmin | null>();
  readonly cerrar = output<void>();

  protected readonly hoy = hoyEnEstudio();
  protected readonly dias = signal<Dia[]>([]);
  protected readonly bloqueos = signal<Bloqueo[]>([]);
  protected readonly guardando = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly errorForm = signal<string | null>(null);
  protected readonly avisoHorarios = signal<string | null>(null);
  protected readonly avisoBloqueo = signal<string | null>(null);

  private readonly cerrarBtn = viewChild<ElementRef<HTMLButtonElement>>('cerrarBtn');

  protected readonly form = inject(FormBuilder).nonNullable.group({
    desde: ['', Validators.required],
    hasta: [''],
    porHoras: [false],
    horaDesde: [''],
    horaHasta: [''],
    motivo: [''],
  });
  protected readonly valores = toSignal(this.form.valueChanges, { initialValue: this.form.value });

  constructor() {
    afterNextRender(() => this.cerrarBtn()?.nativeElement.focus());
  }

  ngOnInit(): void {
    const p = this.profesional();
    if (p) {
      this.api.horarios(p.id).subscribe({
        next: (f) => this.mostrar(f),
        error: (e) => this.error.set(mensajeError(e)),
      });
    }
    this.cargarBloqueos();
  }

  // ---------- Horarios ----------

  private mostrar(franjas: Franja[]): void {
    const total = franjas.some((f) => f.diaSemana > DIAS_ABIERTO) ? 7 : DIAS_ABIERTO;
    this.dias.set(
      DIAS.slice(0, total).map((nombre, i) => ({
        n: i + 1,
        nombre,
        franjas: franjas
          .filter((f) => f.diaSemana === i + 1)
          .map(({ desde, hasta }) => ({ desde, hasta })),
      })),
    );
  }

  private editarDia(n: number, cambio: (f: Dia['franjas']) => Dia['franjas']): void {
    this.avisoHorarios.set(null);
    this.dias.update((l) => l.map((d) => (d.n === n ? { ...d, franjas: cambio(d.franjas) } : d)));
  }

  /** La primera va de 9 a 13; la segunda, a la tarde. */
  protected agregar(n: number): void {
    this.editarDia(n, (f) => [
      ...f,
      f.length ? { desde: '15:00', hasta: '19:00' } : { desde: '09:00', hasta: '13:00' },
    ]);
  }

  protected quitar(n: number, i: number): void {
    this.editarDia(n, (f) => f.filter((_, k) => k !== i));
  }

  protected cambiar(n: number, i: number, campo: 'desde' | 'hasta', valor: string): void {
    this.editarDia(n, (f) => f.map((x, k) => (k === i ? { ...x, [campo]: valor } : x)));
  }

  protected copiarLunes(): void {
    const lunes = this.dias()[0]!.franjas;
    for (const n of [2, 3, 4, 5]) this.editarDia(n, () => lunes.map((f) => ({ ...f })));
  }

  protected guardarHorarios(): void {
    const franjas = this.dias().flatMap((d) =>
      d.franjas.map((f) => ({ diaSemana: d.n, desde: f.desde, hasta: f.hasta })),
    );
    this.avisoHorarios.set(null);
    if (franjas.some((f) => !f.desde || !f.hasta)) {
      this.error.set('Completá desde y hasta en todos los horarios.');
      return;
    }
    this.guardando.set(true);
    this.error.set(null);
    this.api.guardarHorarios(this.profesional()!.id, franjas).subscribe({
      next: (f) => {
        this.guardando.set(false);
        this.mostrar(f);
        this.avisoHorarios.set('Horarios guardados. Los turnos ya reservados no cambian.');
      },
      error: (e) => {
        this.guardando.set(false);
        this.error.set(mensajeError(e));
      },
    });
  }

  // ---------- Bloqueos ----------

  private cargarBloqueos(): void {
    const p = this.profesional();
    this.api.bloqueos(p?.id).subscribe({
      // Sin profesional la API devuelve todos: acá van solo los del estudio.
      next: (l) => this.bloqueos.set(p ? l : l.filter((b) => !b.profesional)),
      error: (e) => this.error.set(mensajeError(e)),
    });
  }

  protected cuando(b: Bloqueo): string {
    const dia = (f: string) => {
      const { dow, num } = formatoDiaCorto(f);
      return `${dow} ${num}/${Number(f.slice(5, 7))}`;
    };
    if (b.horaDesde) return `${dia(b.desde)}, ${b.horaDesde} a ${b.horaHasta}`;
    return b.desde === b.hasta ? dia(b.desde) : `${dia(b.desde)} al ${dia(b.hasta)}`;
  }

  protected detalleBloqueo(b: Bloqueo): string {
    const estudio = this.profesional() && !b.profesional ? 'Todo el estudio' : null;
    return [estudio, b.motivo].filter(Boolean).join(' · ');
  }

  protected bloquear(): void {
    const v = this.form.getRawValue();
    const hasta = v.porHoras ? v.desde : v.hasta || v.desde;
    this.avisoBloqueo.set(null);
    this.errorForm.set(
      !v.desde
        ? 'Elegí desde qué día.'
        : hasta < v.desde
          ? 'La fecha de fin no puede ser anterior.'
          : v.porHoras && (!v.horaDesde || !v.horaHasta || v.horaHasta <= v.horaDesde)
            ? 'Indicá un horario que termine después de empezar.'
            : null,
    );
    if (this.errorForm()) return;

    const datos: NuevoBloqueo = {
      profesionalId: this.profesional()?.id ?? null,
      desde: v.desde,
      hasta,
      motivo: v.motivo.trim() || null,
      ...(v.porHoras && { horaDesde: v.horaDesde, horaHasta: v.horaHasta }),
    };
    this.guardando.set(true);
    this.api.crearBloqueo(datos).subscribe({
      next: ({ afectados: { turnos, clases } }) => {
        this.guardando.set(false);
        this.form.reset();
        const partes = [
          turnos && `${turnos} ${turnos === 1 ? 'turno' : 'turnos'}`,
          clases && `${clases} ${clases === 1 ? 'clase' : 'clases'}`,
        ].filter(Boolean);
        this.avisoBloqueo.set(
          partes.length
            ? `Guardado. En ese período ya hay ${partes.join(' y ')}: se mantienen. Si no se van a hacer, cancelalos desde el calendario.`
            : 'Guardado.',
        );
        this.cargarBloqueos();
      },
      error: (e) => {
        this.guardando.set(false);
        this.errorForm.set(mensajeError(e));
      },
    });
  }

  protected borrar(b: Bloqueo): void {
    if (!confirm(`¿Quitar el bloqueo del ${this.cuando(b)}? Se van a poder reservar turnos.`)) {
      return;
    }
    this.guardando.set(true);
    this.error.set(null);
    this.avisoBloqueo.set(null);
    this.api.borrarBloqueo(b.id).subscribe({
      next: () => {
        this.guardando.set(false);
        this.bloqueos.update((l) => l.filter((x) => x.id !== b.id));
      },
      error: (e) => {
        this.guardando.set(false);
        this.error.set(mensajeError(e));
      },
    });
  }
}
