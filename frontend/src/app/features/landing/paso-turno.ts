import { Component, computed, inject, input, OnInit, output, signal } from '@angular/core';
import { urlWhatsapp } from '../../core/estudio';
import { formatoDiaCorto, formatoFechaLarga, iniciales } from '../../core/formato';
import { mensajeError } from '../reserva/errores';
import { ReservaApi } from '../reserva/reserva-api.service';
import {
  HorarioDisponible,
  Servicio,
  TurnoElegido,
  TurnosDisponibles,
} from '../reserva/reserva.models';

/** Días que se ven a la vez en la tira. */
const POR_TIRA = 6;

type Dia = TurnosDisponibles['dias'][number];

/** "09:30" + 60 → "10:30". */
function sumarMinutos(hora: string, min: number): string {
  const total = Number(hora.slice(0, 2)) * 60 + Number(hora.slice(3)) + min;
  const dos = (n: number) => String(n).padStart(2, '0');
  return `${dos(Math.floor(total / 60) % 24)}:${dos(total % 60)}`;
}

/** Paso 2 de los servicios TURNO: profesional, día y hora (docs/diseno/Turno.dc.html). */
@Component({
  selector: 'app-paso-turno',
  template: `
    <div class="flex flex-col gap-7">
      <div class="flex flex-col gap-1.5">
        <button type="button" (click)="volver.emit()" class="link-volver self-start">
          ← Cambiar servicio
        </button>
        <h2 class="m-0 font-display text-[30px] leading-tight font-semibold">
          Elegí profesional, día y hora
        </h2>
        <p class="m-0 text-base text-texto-2">Te mostramos solo los horarios libres.</p>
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
      } @else if (!hayLugar()) {
        <div
          class="flex flex-col items-start gap-3.5 rounded-[14px] border border-dashed border-borde-input bg-white p-6"
        >
          <p class="m-0 text-base leading-normal text-texto-3">
            No hay horarios libres por ahora. Comunicate con el estudio para coordinar tu turno.
          </p>
          @if (whatsapp(); as wa) {
            <a
              [href]="wa"
              target="_blank"
              rel="noopener"
              class="btn-primario no-underline hover:text-white"
              >Consultar por WhatsApp</a
            >
          }
        </div>
      } @else {
        <section aria-labelledby="t-prof" class="flex flex-col gap-3">
          <h3 id="t-prof" class="m-0 font-display text-xl font-semibold">Profesional</h3>
          <div class="flex flex-wrap gap-2.5">
            @for (p of opciones(); track p.id) {
              <button
                type="button"
                (click)="elegirProfesional(p.id)"
                [attr.aria-pressed]="p.elegida"
                class="flex min-h-17 flex-[1_1_210px] items-center gap-3 rounded-[14px] px-3.5 py-3 text-texto"
                [class]="
                  p.elegida
                    ? 'bg-acento-tenue outline-2 -outline-offset-2 outline-acento'
                    : 'border border-borde bg-white'
                "
              >
                <span
                  aria-hidden="true"
                  class="flex size-10 flex-none items-center justify-center rounded-full bg-acento-suave text-sm font-semibold text-acento"
                  >{{ p.marca }}</span
                >
                <span class="flex flex-col items-start gap-0.5 text-left">
                  <span class="text-[15px] font-semibold">{{ p.nombre }}</span>
                  <span class="text-[13px] text-texto-2">{{ p.detalle }}</span>
                </span>
              </button>
            }
          </div>
        </section>

        <section aria-labelledby="t-dia" class="flex flex-col gap-3">
          <div class="flex items-center justify-between gap-3">
            <h3 id="t-dia" class="m-0 font-display text-xl font-semibold" aria-live="polite">
              {{ diaLargo() }}
            </h3>
            <div class="flex gap-2">
              <button
                type="button"
                aria-label="Días anteriores"
                class="flex size-11 items-center justify-center rounded-full border border-borde-input bg-white text-texto disabled:opacity-40"
                [disabled]="tira() === 0"
                (click)="moverTira(-1)"
              >
                <svg
                  width="20"
                  height="20"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  aria-hidden="true"
                >
                  <path d="m15 6-6 6 6 6"></path>
                </svg>
              </button>
              <button
                type="button"
                aria-label="Días siguientes"
                class="flex size-11 items-center justify-center rounded-full border border-borde-input bg-white text-texto disabled:opacity-40"
                [disabled]="(tira() + 1) * porTira >= dias().length"
                (click)="moverTira(1)"
              >
                <svg
                  width="20"
                  height="20"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  aria-hidden="true"
                >
                  <path d="m9 6 6 6-6 6"></path>
                </svg>
              </button>
            </div>
          </div>
          <div class="flex gap-2.5 overflow-x-auto pb-1">
            @for (d of tiraDias(); track d.fecha) {
              <button
                type="button"
                (click)="elegirDia(d.fecha)"
                [attr.aria-pressed]="d.elegido"
                [attr.aria-label]="d.aria"
                class="flex min-w-20 flex-[1_0_80px] flex-col items-center gap-0.5 rounded-[14px] border px-2 py-2.5"
                [class]="
                  d.elegido
                    ? 'border-acento bg-acento text-white'
                    : d.libres
                      ? 'border-borde bg-white text-texto'
                      : 'border-gris-2 bg-gris-2 text-texto-2'
                "
              >
                <span class="text-[13px] tracking-[0.06em] uppercase">{{ d.dow }}</span>
                <span class="font-display text-2xl leading-tight font-semibold">{{ d.num }}</span>
                <span class="text-xs whitespace-nowrap">{{ d.nota }}</span>
              </button>
            }
          </div>
        </section>

        @for (f of franjas(); track f.nombre) {
          <section [attr.aria-label]="f.nombre" class="flex flex-col gap-2.5">
            <h4 class="m-0 text-sm font-semibold text-texto-2">{{ f.nombre }}</h4>
            <div class="grid grid-cols-[repeat(auto-fill,minmax(92px,1fr))] gap-2.5">
              @for (h of f.horarios; track h.hora) {
                <button
                  type="button"
                  (click)="elegirHora(h)"
                  [attr.aria-pressed]="h.hora === horaElegida()"
                  class="min-h-12 rounded-xl border text-base font-semibold"
                  [class]="
                    h.hora === horaElegida()
                      ? 'border-acento bg-acento text-white'
                      : 'border-borde-input bg-white text-texto hover:border-acento'
                  "
                >
                  {{ h.hora }}
                </button>
              }
            </div>
          </section>
        } @empty {
          <div
            class="flex flex-col items-start gap-3.5 rounded-[14px] border border-dashed border-borde-input bg-white p-6"
          >
            <p class="m-0 text-base leading-normal text-texto-3">{{ mensajeVacio() }}</p>
            @if (proximo(); as p) {
              <button type="button" class="btn-secundario" (click)="elegirDia(p.fecha)">
                {{ p.texto }}
              </button>
            }
          </div>
        }
      }
    </div>
  `,
})
export class PasoTurno implements OnInit {
  private readonly api = inject(ReservaApi);

  readonly servicio = input.required<Servicio>();
  readonly elegido = input<TurnoElegido | null>(null);
  /** null: lo elegido dejó de valer (cambió el día o la profesional, o se ocupó). */
  readonly elegir = output<TurnoElegido | null>();
  readonly volver = output<void>();

  protected readonly porTira = POR_TIRA;
  protected readonly cargando = signal(false);
  protected readonly error = signal<string | null>(null);
  private readonly datos = signal<TurnosDisponibles | null>(null);
  /** null = "Sin preferencia". */
  private readonly preferencia = signal<number | null>(null);
  private readonly fecha = signal('');

  /** Sin los domingos en que nadie atiende. */
  protected readonly dias = computed(() =>
    (this.datos()?.dias ?? []).filter(
      (d) => d.horarios.length || new Date(`${d.fecha}T00:00:00Z`).getUTCDay() !== 0,
    ),
  );
  protected readonly hayLugar = computed(() => this.dias().some((d) => d.horarios.length > 0));
  private readonly indice = computed(() =>
    Math.max(
      0,
      this.dias().findIndex((d) => d.fecha === this.fecha()),
    ),
  );
  protected readonly tira = computed(() => Math.floor(this.indice() / POR_TIRA));
  private readonly horarios = computed(() =>
    this.libres(this.dias()[this.indice()], this.preferencia()),
  );

  protected readonly opciones = computed(() => {
    const profesionales = this.datos()?.profesionales ?? [];
    const opciones = profesionales.map((p) => {
      const dia = this.primeroLibre(p.id);
      return {
        id: p.id as number | null,
        nombre: p.nombre,
        marca: iniciales(p.nombre),
        detalle: dia ? `Desde el ${this.cuando(dia, p.id)}` : 'Sin lugar por ahora',
        // Si atiende una sola persona, no hay nada que preferir.
        elegida: profesionales.length === 1 || this.preferencia() === p.id,
      };
    });
    if (profesionales.length === 1) return opciones;
    return [
      {
        id: null,
        nombre: 'Sin preferencia',
        marca: '✓',
        detalle: 'Más horarios para elegir',
        elegida: this.preferencia() === null,
      },
      ...opciones,
    ];
  });

  protected readonly diaLargo = computed(() => formatoFechaLarga(this.fecha()));
  protected readonly tiraDias = computed(() =>
    this.dias()
      .slice(this.tira() * POR_TIRA, (this.tira() + 1) * POR_TIRA)
      .map((d) => {
        const libres = this.libres(d, this.preferencia()).length;
        const nota = libres === 0 ? 'Sin lugar' : libres === 1 ? '1 libre' : `${libres} libres`;
        return {
          fecha: d.fecha,
          ...formatoDiaCorto(d.fecha),
          libres,
          nota,
          elegido: d.fecha === this.fecha(),
          aria: `${formatoFechaLarga(d.fecha)}, ${nota}`,
        };
      }),
  );
  protected readonly franjas = computed(() =>
    [
      { nombre: 'Mañana', horarios: this.horarios().filter((h) => h.hora < '13:00') },
      { nombre: 'Tarde', horarios: this.horarios().filter((h) => h.hora >= '13:00') },
    ].filter((f) => f.horarios.length),
  );
  protected readonly horaElegida = computed(() => {
    const e = this.elegido();
    return e?.fecha === this.fecha() ? e.hora : null;
  });

  protected readonly mensajeVacio = computed(() => {
    const nombre = this.nombreDe(this.preferencia());
    return nombre ? `${nombre} no tiene horarios libres este día.` : 'No quedan horarios este día.';
  });
  /** El siguiente día con lugar; si no hay más adelante, el primero de todos. */
  protected readonly proximo = computed(() => {
    const id = this.preferencia();
    const dia = this.primeroLibre(id, this.indice() + 1) ?? this.primeroLibre(id);
    return dia && { fecha: dia.fecha, texto: `Ver el próximo libre: ${this.cuando(dia, id)} hs` };
  });

  protected readonly whatsapp = computed(() =>
    urlWhatsapp(`Hola, quiero agendar un turno de ${this.servicio().nombre}.`),
  );

  ngOnInit(): void {
    this.cargar();
  }

  protected cargar(): void {
    this.cargando.set(true);
    this.error.set(null);
    this.api.turnos(this.servicio().id).subscribe({
      next: (datos) => {
        this.datos.set(datos);
        this.cargando.set(false);
        this.ubicar();
      },
      error: (e) => {
        this.error.set(mensajeError(e));
        this.cargando.set(false);
      },
    });
  }

  /** Si vuelve del paso 3 retoma lo elegido; si no, abre el primer día con lugar. */
  private ubicar(): void {
    const e = this.elegido();
    const preferida = this.datos()!.profesionales.find((p) => p.id === e?.preferencia);
    this.preferencia.set(preferida?.id ?? null);
    const dia = this.dias().find((d) => d.fecha === e?.fecha);
    this.fecha.set((dia ?? this.primeroLibre(null) ?? this.dias()[0])?.fecha ?? '');
    if (e) this.revalidar(e.hora);
  }

  protected elegirProfesional(id: number | null): void {
    if (this.datos()!.profesionales.length === 1) return;
    const hora = this.horaElegida();
    this.preferencia.set(id);
    if (hora) this.revalidar(hora);
  }

  protected elegirDia(fecha: string): void {
    if (fecha === this.fecha()) return;
    this.fecha.set(fecha);
    this.elegir.emit(null);
  }

  protected moverTira(paso: 1 | -1): void {
    const desde = (this.tira() + paso) * POR_TIRA;
    const dias = this.dias().slice(desde, desde + POR_TIRA);
    const conLugar = dias.find((d) => this.libres(d, this.preferencia()).length);
    this.elegirDia((conLugar ?? dias[0]!).fecha);
  }

  protected elegirHora(h: HorarioDisponible): void {
    const preferencia = this.preferencia();
    this.elegir.emit({
      preferencia,
      profesional: { nombre: this.nombreDe(preferencia ?? h.profesionalIds[0]!)! },
      fecha: this.fecha(),
      hora: h.hora,
      horaFin: sumarMinutos(h.hora, this.datos()!.duracionMin),
    });
  }

  /** Mantiene la hora si sigue libre para la profesional y el día actuales. */
  private revalidar(hora: string): void {
    const h = this.horarios().find((x) => x.hora === hora);
    if (h) this.elegirHora(h);
    else this.elegir.emit(null);
  }

  private libres(dia: Dia | undefined, id: number | null): HorarioDisponible[] {
    const horarios = dia?.horarios ?? [];
    return id === null ? horarios : horarios.filter((h) => h.profesionalIds.includes(id));
  }

  private primeroLibre(id: number | null, desde = 0): Dia | undefined {
    return this.dias().find((d, i) => i >= desde && this.libres(d, id).length > 0);
  }

  /** "mié 2/12, 10:30": primer horario libre de ese día. */
  private cuando(dia: Dia, id: number | null): string {
    const { dow, num } = formatoDiaCorto(dia.fecha);
    const hora = this.libres(dia, id)[0]!.hora;
    return `${dow.toLowerCase()} ${num}/${Number(dia.fecha.slice(5, 7))}, ${hora}`;
  }

  private nombreDe(id: number | null): string | null {
    return this.datos()?.profesionales.find((p) => p.id === id)?.nombre ?? null;
  }
}
