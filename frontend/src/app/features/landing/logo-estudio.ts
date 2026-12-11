import { Component, input } from '@angular/core';

/** Isotipo del diseño (círculo con figura). PENDIENTE: reemplazar por el logo real. */
@Component({
  selector: 'app-logo-estudio',
  template: `
    <svg
      [attr.width]="size()"
      [attr.height]="size()"
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
    >
      <circle cx="16" cy="16" r="15" [attr.stroke]="color()" stroke-width="2"></circle>
      <path
        d="M9 20c3-6 11-6 14 0"
        [attr.stroke]="color()"
        stroke-width="2"
        stroke-linecap="round"
      ></path>
      <circle cx="16" cy="11" r="2.5" [attr.fill]="color()"></circle>
    </svg>
  `,
  host: { class: 'inline-flex' },
})
export class LogoEstudio {
  readonly color = input('#2F5D4C');
  readonly size = input(32);
}
