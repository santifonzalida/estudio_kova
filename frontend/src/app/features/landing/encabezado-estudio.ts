import { Component, computed, input, signal } from '@angular/core';
import { ESTUDIO, urlMaps, urlWhatsapp } from '../../core/estudio';
import { iniciales } from '../../core/formato';
import { Profesional } from '../reserva/reserva.models';
import { LogoEstudio } from './logo-estudio';

/** Encabezado del lugar: foto, nombre, descripción y tarjeta con mapa y contacto. */
@Component({
  selector: 'app-encabezado-estudio',
  imports: [LogoEstudio],
  template: `
    <section class="mx-auto flex max-w-[1200px] flex-wrap items-start gap-8 px-6 pt-8 pb-10">
      <div class="flex min-w-0 flex-[999_1_560px] flex-col gap-6">
        <!-- PENDIENTE: reemplazar por una foto real del estudio -->
        <div
          role="img"
          aria-label="Foto del estudio"
          class="flex h-[400px] flex-col items-center justify-center gap-2.5 rounded-[20px] bg-foto text-texto-3 max-sm:h-[260px]"
        >
          <svg
            width="44"
            height="44"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="1.5"
            aria-hidden="true"
          >
            <rect x="3" y="4" width="18" height="16" rx="2"></rect>
            <circle cx="9" cy="10" r="2"></circle>
            <path d="m3 18 5-5 4 4 3-3 6 6"></path>
          </svg>
          <span class="text-[15px] font-medium">[Foto del estudio]</span>
        </div>

        <div class="flex items-center gap-5">
          <div
            class="flex size-[88px] flex-none items-center justify-center rounded-[18px] bg-acento max-sm:size-16"
          >
            <app-logo-estudio color="#FFFFFF" [size]="48" />
          </div>
          <h1
            class="flex-1 font-display text-[34px] leading-[1.15] font-semibold max-sm:text-[26px]"
          >
            {{ estudio.titulo }}
          </h1>
          @if (estudio.instagram || estudio.facebook) {
            <div class="flex gap-1">
              @if (estudio.instagram) {
                <a
                  [href]="estudio.instagram"
                  aria-label="Instagram"
                  class="flex size-11 items-center justify-center text-texto"
                  target="_blank"
                  rel="noopener"
                >
                  <svg
                    width="22"
                    height="22"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="1.8"
                    aria-hidden="true"
                  >
                    <rect x="3" y="3" width="18" height="18" rx="5"></rect>
                    <circle cx="12" cy="12" r="4"></circle>
                    <circle cx="17.5" cy="6.5" r="0.8" fill="currentColor"></circle>
                  </svg>
                </a>
              }
              @if (estudio.facebook) {
                <a
                  [href]="estudio.facebook"
                  aria-label="Facebook"
                  class="flex size-11 items-center justify-center text-texto"
                  target="_blank"
                  rel="noopener"
                >
                  <svg
                    width="22"
                    height="22"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="1.8"
                    aria-hidden="true"
                  >
                    <path
                      d="M15 3h-2a4 4 0 0 0-4 4v3H7v4h2v7h4v-7h3l1-4h-4V7a1 1 0 0 1 1-1h2z"
                    ></path>
                  </svg>
                </a>
              }
            </div>
          }
        </div>
        <p class="m-0 text-lg leading-[1.65] text-texto-2">{{ estudio.descripcion }}</p>
      </div>

      <aside
        class="flex min-w-0 flex-[1_1_360px] flex-col overflow-hidden rounded-[20px] border border-borde bg-white"
      >
        <!-- PENDIENTE: reemplazar el mapa dibujado por uno real (ej. Leaflet + OpenStreetMap) -->
        <div
          role="img"
          aria-label="Mapa con la ubicación del estudio"
          class="relative h-[230px] overflow-hidden bg-mapa"
        >
          <svg
            width="100%"
            height="100%"
            viewBox="0 0 400 230"
            preserveAspectRatio="xMidYMid slice"
            aria-hidden="true"
            class="absolute inset-0"
          >
            <rect width="400" height="230" fill="#EDEFE9"></rect>
            <rect x="260" y="150" width="120" height="70" rx="8" fill="#D3E2D2"></rect>
            <path
              d="M0 40 C 30 120, 10 180, 40 230"
              stroke="#C9DCE6"
              stroke-width="14"
              fill="none"
            ></path>
            <g stroke="#FFFFFF" stroke-linecap="round">
              <path d="M0 100 L400 60" stroke-width="12"></path>
              <path d="M0 170 L400 130" stroke-width="8"></path>
              <path d="M120 0 L160 230" stroke-width="12"></path>
              <path d="M230 0 L260 230" stroke-width="8"></path>
              <path d="M320 0 L350 230" stroke-width="8"></path>
              <path d="M60 230 L 380 0" stroke-width="6"></path>
            </g>
          </svg>
          <svg
            width="34"
            height="44"
            viewBox="0 0 24 32"
            aria-hidden="true"
            class="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-[90%]"
          >
            <path d="M12 31s10-11 10-19A10 10 0 0 0 2 12c0 8 10 19 10 19z" fill="#2F5D4C"></path>
            <circle cx="12" cy="12" r="4" fill="#FFFFFF"></circle>
          </svg>
          <a
            [href]="maps"
            target="_blank"
            rel="noopener"
            class="absolute top-3 left-3 rounded-lg bg-white px-3 py-2 text-sm font-semibold no-underline shadow-[0_2px_8px_rgba(23,32,27,.15)]"
            >Abrir en Maps ↗</a
          >
        </div>

        <div class="flex flex-col gap-[18px] p-6">
          <div class="flex items-start gap-3 text-[15px] text-texto-3">
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="#17201B"
              stroke-width="1.8"
              aria-hidden="true"
              class="flex-none"
            >
              <path d="M12 21s7-7 7-12a7 7 0 0 0-14 0c0 5 7 12 7 12z"></path>
              <circle cx="12" cy="9" r="2.5"></circle>
            </svg>
            {{ estudio.direccion }}, {{ estudio.ciudad }}
          </div>
          <div class="flex items-start gap-3 text-[15px] text-texto-3">
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="#17201B"
              stroke-width="1.8"
              aria-hidden="true"
              class="flex-none"
            >
              <path
                d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"
              ></path>
            </svg>
            {{ estudio.telefono }}
          </div>
          @if (whatsapp; as wa) {
            <a
              [href]="wa"
              target="_blank"
              rel="noopener"
              class="flex items-start gap-3 text-[15px] font-semibold text-texto no-underline"
            >
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="#17201B"
                stroke-width="1.8"
                aria-hidden="true"
                class="flex-none"
              >
                <path d="M4 20l1.3-3.9A8 8 0 1 1 8 19z"></path>
                <path
                  d="M9 9.5c.5 2 2.5 4 4.5 4.5l1-1.2 2 .8-.3 1.6c-3.5.3-7.4-3.6-7.1-7.1L10.7 7.8l.8 2z"
                ></path>
              </svg>
              Contactanos por WhatsApp
            </a>
          }
          <div class="flex items-start gap-3 text-[15px] text-texto-2">
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="#17201B"
              stroke-width="1.8"
              aria-hidden="true"
              class="flex-none"
            >
              <circle cx="12" cy="12" r="9"></circle>
              <path d="M12 7v5l3 2"></path>
            </svg>
            <span
              ><strong class="text-texto">{{ estudio.horarioDias }}</strong> ·
              {{ estudio.horario }}</span
            >
          </div>

          @if (profesionales().length) {
            <div class="h-px bg-borde"></div>
            <h2 class="m-0 text-sm font-bold tracking-[0.06em] uppercase">Profesionales</h2>
            <ul class="m-0 grid list-none grid-cols-4 gap-2 p-0 max-sm:grid-cols-3">
              @for (p of visibles(); track p.id) {
                <li class="flex flex-col items-center gap-1.5 text-center">
                  <div
                    class="flex size-[60px] items-center justify-center rounded-full bg-acento-suave text-[17px] font-semibold text-acento"
                    aria-hidden="true"
                  >
                    {{ iniciales(p.nombre) }}
                  </div>
                  <span class="text-[13px] leading-[1.3] font-medium">{{ p.nombre }}</span>
                  @if (p.especialidad) {
                    <span
                      class="rounded-full bg-gris px-2 py-[3px] text-[11px] leading-[1.3] text-texto-3"
                      >{{ p.especialidad }}</span
                    >
                  }
                </li>
              }
            </ul>
            @if (profesionales().length > 4) {
              <button
                type="button"
                (click)="verTodos.set(!verTodos())"
                class="self-start text-[15px] font-semibold text-acento underline"
              >
                {{ verTodos() ? 'Ver menos' : 'Ver todos' }}
              </button>
            }
          }
        </div>
      </aside>
    </section>
  `,
})
export class EncabezadoEstudio {
  readonly profesionales = input<Profesional[]>([]);

  protected readonly estudio = ESTUDIO;
  protected readonly maps = urlMaps();
  protected readonly whatsapp = urlWhatsapp();
  protected readonly iniciales = iniciales;
  protected readonly verTodos = signal(false);
  protected readonly visibles = computed(() =>
    this.verTodos() ? this.profesionales() : this.profesionales().slice(0, 4),
  );
}
