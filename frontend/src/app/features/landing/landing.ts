import { afterNextRender, Component, computed, inject, Injector, signal } from '@angular/core';
import { formatoInstante } from '../../core/formato';
import { mensajeError } from '../reserva/errores';
import { ReservaApi } from '../reserva/reserva-api.service';
import {
  Categoria,
  ClaseDisponible,
  DatosReservaForm,
  Profesional,
  ReservaCreada,
  Servicio,
  TurnoElegido,
} from '../reserva/reserva.models';
import { EncabezadoEstudio } from './encabezado-estudio';
import { IndicadorPasos } from './indicador-pasos';
import { PasoDatos } from './paso-datos';
import { PasoHorario } from './paso-horario';
import { PasoServicio } from './paso-servicio';
import { PasoTurno } from './paso-turno';
import { ResumenReserva } from './resumen-reserva';

/** Página pública: datos del estudio y reserva en 3 pasos (docs/diseno/Landing.dc.html). */
@Component({
  selector: 'app-landing',
  imports: [
    EncabezadoEstudio,
    IndicadorPasos,
    PasoServicio,
    PasoHorario,
    PasoTurno,
    PasoDatos,
    ResumenReserva,
  ],
  template: `
    <div class="min-h-dvh bg-fondo">
      <app-encabezado-estudio [profesionales]="profesionales()" />

      <div id="pasos" class="scroll-mt-2 border-t border-borde bg-white">
        <app-indicador-pasos [actual]="enviada() ? 4 : paso()" />
      </div>

      <main>
        @if (paso() === 1) {
          @if (categorias(); as cats) {
            <app-paso-servicio [categorias]="cats" (elegir)="elegirServicio($event)" />
          } @else if (errorCatalogo(); as e) {
            <div
              class="mx-auto flex max-w-[600px] flex-col items-center gap-3 px-6 py-16 text-center"
              role="alert"
            >
              <p class="m-0 text-texto-2">{{ e }}</p>
              <button type="button" class="btn-secundario" (click)="cargarCatalogo()">
                Reintentar
              </button>
            </div>
          } @else {
            <p class="m-0 px-6 py-16 text-center text-texto-2" role="status">Cargando servicios…</p>
          }
        } @else if (servicio(); as s) {
          <section class="mx-auto flex max-w-[1200px] flex-wrap items-start gap-7 px-6 pt-8 pb-16">
            <div class="flex min-w-0 flex-[999_1_600px] flex-col gap-5">
              @if (enviada(); as r) {
                <div
                  class="flex flex-col items-start gap-4 rounded-[18px] border border-borde bg-white p-8"
                  role="status"
                >
                  <div
                    class="flex size-14 items-center justify-center rounded-full bg-pendiente-bg"
                  >
                    <svg
                      width="28"
                      height="28"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="#7A4B00"
                      stroke-width="1.8"
                      stroke-linecap="round"
                      stroke-linejoin="round"
                      aria-hidden="true"
                    >
                      <rect x="3" y="5" width="18" height="14" rx="2"></rect>
                      <path d="m3 7 9 6 9-6"></path>
                    </svg>
                  </div>
                  <span
                    class="rounded-full bg-pendiente-bg px-2.5 py-1 text-[13px] font-semibold text-pendiente"
                  >
                    Reserva pendiente · Invitado
                  </span>
                  <h2 class="m-0 font-display text-[28px] font-semibold">Revisá tu correo</h2>
                  <p class="m-0 text-base leading-[1.55] text-texto-3">
                    Te enviamos un enlace a <strong>{{ r.email }}</strong> para confirmar
                    {{ esTurno() ? 'tu turno' : 'tu lugar' }}.
                  </p>
                  <p class="m-0 text-[15px] leading-[1.55] text-texto-2">
                    Tenés tiempo hasta el <strong class="text-texto">{{ vence() }}</strong>. Si no
                    lo confirmás, {{ esTurno() ? 'el horario' : 'el lugar' }} se libera para otra
                    persona.
                  </p>
                  <button
                    type="button"
                    (click)="reiniciar()"
                    class="text-sm text-texto-2 underline"
                  >
                    Hacer otra reserva
                  </button>
                </div>
              } @else if (paso() === 2 && esTurno()) {
                <app-paso-turno
                  [servicio]="s"
                  [elegido]="turno()"
                  (elegir)="turno.set($event)"
                  (volver)="irAPaso(1)"
                />
              } @else if (paso() === 2) {
                <app-paso-horario
                  [servicio]="s"
                  [claseElegida]="clase()"
                  (elegirClase)="clase.set($event)"
                  (volver)="irAPaso(1)"
                />
              } @else {
                <app-paso-datos
                  [inicial]="borrador()"
                  [esTurno]="esTurno()"
                  [error]="errorReserva()"
                  (borrador)="borrador.set($event)"
                  (enviar)="reservar($event)"
                  (volver)="volverAHorario()"
                />
              }
            </div>
            <app-resumen-reserva
              class="block min-w-0 flex-[1_1_320px] lg:sticky lg:top-6"
              [servicio]="s"
              [eleccion]="clase() ?? turno()"
              [paso]="enviada() ? 0 : paso()"
              [enviando]="enviando()"
              (continuar)="irAPaso(3)"
            />
          </section>
        }
      </main>
    </div>
  `,
})
export class Landing {
  private readonly api = inject(ReservaApi);
  private readonly injector = inject(Injector);

  protected readonly categorias = signal<Categoria[] | null>(null);
  protected readonly errorCatalogo = signal<string | null>(null);
  protected readonly profesionales = signal<Profesional[]>([]);

  protected readonly paso = signal<1 | 2 | 3>(1);
  protected readonly servicio = signal<Servicio | null>(null);
  protected readonly clase = signal<ClaseDisponible | null>(null);
  protected readonly turno = signal<TurnoElegido | null>(null);
  protected readonly esTurno = computed(() => this.servicio()?.tipo === 'TURNO');
  protected readonly borrador = signal<DatosReservaForm | null>(null);
  protected readonly enviando = signal(false);
  protected readonly errorReserva = signal<string | null>(null);
  protected readonly enviada = signal<ReservaCreada | null>(null);

  protected readonly vence = computed(() => {
    const r = this.enviada();
    return r ? formatoInstante(r.venceEn) : '';
  });

  constructor() {
    this.cargarCatalogo();
    // El encabezado funciona igual sin profesionales: un error acá no se muestra.
    this.api.profesionales().subscribe({
      next: (p) => this.profesionales.set(p),
      error: () => undefined,
    });
  }

  protected cargarCatalogo(): void {
    this.errorCatalogo.set(null);
    this.api.categorias().subscribe({
      next: (c) => this.categorias.set(c),
      error: (e) => this.errorCatalogo.set(mensajeError(e)),
    });
  }

  protected elegirServicio(s: Servicio): void {
    this.servicio.set(s);
    this.clase.set(null);
    this.turno.set(null);
    this.irAPaso(2);
  }

  protected volverAHorario(): void {
    this.errorReserva.set(null);
    this.irAPaso(2);
  }

  protected irAPaso(paso: 1 | 2 | 3): void {
    if (paso === 1) {
      this.clase.set(null);
      this.turno.set(null);
    }
    this.paso.set(paso);
    this.mostrarPasos();
  }

  protected reservar(datos: DatosReservaForm): void {
    const clase = this.clase();
    const turno = this.turno();
    const pedido = turno
      ? this.api.reservarTurno(this.servicio()!.id, turno, datos)
      : clase && this.api.reservar(clase.id, datos);
    if (!pedido || this.enviando()) return;
    this.enviando.set(true);
    this.errorReserva.set(null);
    pedido.subscribe({
      next: (r) => {
        // Sin preferencia, quién atiende se decide recién al reservar.
        if (turno) this.turno.set({ ...turno, profesional: { nombre: r.profesional } });
        this.enviando.set(false);
        this.enviada.set(r);
        this.borrador.set(null);
        this.mostrarPasos();
      },
      error: (e) => {
        this.enviando.set(false);
        this.errorReserva.set(mensajeError(e));
      },
    });
  }

  protected reiniciar(): void {
    this.enviada.set(null);
    this.servicio.set(null);
    this.errorReserva.set(null);
    this.irAPaso(1);
  }

  /** Al cambiar de paso, lleva la vista a la barra de pasos. */
  private mostrarPasos(): void {
    afterNextRender(
      () =>
        document.getElementById('pasos')?.scrollIntoView?.({ behavior: 'smooth', block: 'start' }),
      { injector: this.injector },
    );
  }
}
