import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { CancelarReserva } from './cancelar-reserva';
import { DATOS } from './testing';

describe('CancelarReserva', () => {
  let http: HttpTestingController;

  async function setup(token: string | null = 'tok') {
    TestBed.configureTestingModule({
      imports: [CancelarReserva],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { queryParamMap: convertToParamMap(token ? { token } : {}) } },
        },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    const f = TestBed.createComponent(CancelarReserva);
    await f.whenStable();
    return f;
  }

  const confirmarCancelacion = (f: { nativeElement: HTMLElement }) =>
    [...f.nativeElement.querySelectorAll('button')]
      .find((b) => b.textContent!.includes('Sí, cancelar'))!
      .click();

  afterEach(() => http.verify());

  it('no cancela solo por abrir el enlace', async () => {
    const f = await setup();
    http.expectNone('/api/public/reservas/cancelar');
    expect(f.nativeElement.textContent).toContain('¿Cancelar tu reserva?');
  });

  it('cancela al confirmar y muestra el resultado', async () => {
    const f = await setup();
    confirmarCancelacion(f);
    const req = http.expectOne('/api/public/reservas/cancelar');
    expect(req.request.body).toEqual({ token: 'tok' });
    req.flush({ ...DATOS, estado: 'CANCELADA' });
    await f.whenStable();
    expect(f.nativeElement.textContent).toContain('Listo, Sofía');
    expect(f.nativeElement.textContent).toContain('martes 1 de diciembre a las 11:00 hs');
  });

  it('fuera de plazo muestra el motivo del servidor', async () => {
    const f = await setup();
    confirmarCancelacion(f);
    http
      .expectOne('/api/public/reservas/cancelar')
      .flush(
        {
          message: 'Solo se puede cancelar hasta 3 h antes de la clase. Comunicate con el estudio.',
        },
        { status: 409, statusText: 'Conflict' },
      );
    await f.whenStable();
    expect(f.nativeElement.textContent).toContain('No se puede cancelar');
    expect(f.nativeElement.textContent).toContain('hasta 3 h antes');
  });

  it('sin token avisa que el enlace no es válido', async () => {
    const f = await setup(null);
    expect(f.nativeElement.textContent).toContain('El enlace no es válido');
  });
});
