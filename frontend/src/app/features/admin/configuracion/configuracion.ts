import { Component } from '@angular/core';
import { ESTUDIO } from '../../../core/estudio';

/**
 * PENDIENTE: pantalla sin diseño. Por ahora muestra los datos del estudio,
 * que se editan en frontend/src/app/core/estudio.ts.
 */
@Component({
  selector: 'app-configuracion',
  // Las secciones de la página se separan entre sí (el host es el contenedor).
  host: { class: 'flex flex-col gap-6' },
  template: `
    <div class="flex flex-col gap-1">
      <h1 class="titulo-panel">Configuración</h1>
      <p class="m-0 text-[15px] text-texto-2">
        Datos del estudio que se muestran en el sitio de reservas.
      </p>
    </div>
    <section class="flex max-w-[640px] flex-col gap-4 tarjeta">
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
        Por ahora estos datos se cambian en el código del sitio. Más adelante se van a poder editar
        desde acá, junto con los plazos de confirmación y cancelación.
      </p>
    </section>
  `,
})
export class Configuracion {
  protected readonly e = ESTUDIO;
}
