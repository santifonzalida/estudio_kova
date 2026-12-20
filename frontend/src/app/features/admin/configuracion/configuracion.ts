import { Component, inject } from '@angular/core';
import { AuthService } from '../../../core/auth/auth.service';
import { ESTUDIO } from '../../../core/estudio';
import { CambiarPassword } from '../../auth/cambiar-password/cambiar-password';

/**
 * La ve todo el panel: cada uno cambia acá su contraseña.
 * Los datos del estudio son solo para Administración (configuracion.read).
 * PENDIENTE: sin diseño. Los datos del estudio se editan en frontend/src/app/core/estudio.ts.
 */
@Component({
  selector: 'app-configuracion',
  // Las secciones de la página se separan entre sí (el host es el contenedor).
  host: { class: 'flex flex-col gap-6' },
  imports: [CambiarPassword],
  template: `
    <h1 class="titulo-panel">Configuración</h1>
    @if (verEstudio) {
      <section class="flex max-w-[640px] flex-col gap-4 tarjeta" aria-labelledby="h-estudio">
        <div class="flex flex-col gap-1">
          <h2 id="h-estudio" class="m-0 font-display text-xl font-semibold">Datos del estudio</h2>
          <p class="m-0 text-[15px] text-texto-2">Se muestran en el sitio de reservas.</p>
        </div>
        <dl class="m-0 grid grid-cols-[auto_1fr] gap-x-6 gap-y-3 text-[15px]">
          <dt class="text-texto-2">Nombre</dt>
          <dd class="m-0 font-medium">{{ e.nombre }}</dd>
          <dt class="text-texto-2">Dirección</dt>
          <dd class="m-0 font-medium">{{ e.direccion }}, {{ e.ciudad }}</dd>
          <dt class="text-texto-2">Teléfono</dt>
          <dd class="m-0 font-medium">{{ e.telefono }}</dd>
          <dt class="text-texto-2">WhatsApp</dt>
          <dd class="m-0 font-medium">{{ e.whatsapp || '—' }}</dd>
          <dt class="text-texto-2">Horario</dt>
          <dd class="m-0 font-medium">{{ e.horarioDias }} · {{ e.horario }}</dd>
        </dl>
        <p class="m-0 rounded-[10px] bg-fondo px-4 py-3 text-sm text-texto-3">
          Por ahora estos datos se cambian en el código del sitio. Más adelante se van a poder
          editar desde acá, junto con los plazos de confirmación y cancelación.
        </p>
      </section>
    }
    <app-cambiar-password />
  `,
})
export class Configuracion {
  protected readonly e = ESTUDIO;
  private readonly auth = inject(AuthService);
  /** Mientras tenga que cambiar la contraseña, solo se muestra eso. */
  protected readonly verEstudio =
    this.auth.hasPermissions('configuracion.read') && !this.auth.user()?.debeCambiarPassword;
}
