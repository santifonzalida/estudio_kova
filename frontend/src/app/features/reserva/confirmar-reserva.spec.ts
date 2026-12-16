import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { ConfirmarReserva } from './confirmar-reserva';
import { DATOS } from './testing';

describe('ConfirmarReserva', () => {
  let http: HttpTestingController;

  function setup(token: string | null = 'tok') {
    TestBed.configureTestingModule({
      imports: [ConfirmarReserva],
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
    return TestBed.createComponent(ConfirmarReserva);
  }

  afterEach(() => http.verify());

  it('confirma al abrir y muestra los datos', async () => {
    const f = setup();
    const req = http.expectOne('/api/public/reservas/confirmar');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ token: 'tok' });
    req.flush(DATOS);
    await f.whenStable();

    const texto = f.nativeElement.textContent;
    expect(texto).toContain('¡Te esperamos, Sofía!');
    expect(texto).toContain('Martes 1 de diciembre');
    expect(texto).toContain('11:00 hs');
    expect(texto).toContain('martes 1/12, 08:00 hs');
    expect(texto).toContain('Antes de venir: Traé medias antideslizantes.');
  });

  it('sin indicaciones no muestra el recuadro', async () => {
    const f = setup();
    http.expectOne('/api/public/reservas/confirmar').flush({ ...DATOS, indicaciones: null });
    await f.whenStable();
    expect(f.nativeElement.textContent).not.toContain('Antes de venir');
  });

  it.each([
    [410, 'La reserva venció'],
    [409, 'La reserva fue cancelada'],
    [404, 'El enlace no es válido'],
    [500, 'No pudimos confirmar tu reserva'],
  ])('con %i muestra "%s"', async (status, titulo) => {
    const f = setup();
    http
      .expectOne('/api/public/reservas/confirmar')
      .flush({ message: 'x' }, { status, statusText: 'Error' });
    await f.whenStable();
    expect(f.nativeElement.querySelector('h1').textContent).toContain(titulo);
  });

  it('sin token no llama a la API', async () => {
    const f = setup(null);
    await f.whenStable();
    http.expectNone('/api/public/reservas/confirmar');
    expect(f.nativeElement.textContent).toContain('El enlace no es válido');
  });
});
