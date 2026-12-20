import { HttpTestingController } from '@angular/common/http/testing';
import { ComponentFixture } from '@angular/core/testing';
import { AgendaDia, AgendaProfesional } from '../admin.models';
import { boton, escribir, montar, PROFESIONAL, SERVICIOS, texto, turno } from '../testing';
import { Agenda } from './agenda';

describe('Agenda', () => {
  // Un miércoles a las 9 de la mañana del estudio.
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-02T12:00:00Z') });
  });
  afterEach(() => vi.useRealTimers());

  let fixture: ComponentFixture<Agenda>;
  let http: HttpTestingController;

  const PAULA = {
    ...PROFESIONAL,
    id: 6,
    nombre: 'Paula Herrera',
    servicios: [{ id: 2, nombre: 'Masaje relajante' }],
  };

  function paula(extra: Partial<AgendaProfesional> = {}): AgendaProfesional {
    return {
      id: 6,
      nombre: 'Paula Herrera',
      franjas: [{ desde: '09:00', hasta: '17:00' }],
      turnos: [turno({ profesionalId: 6 })],
      clases: [],
      bloqueos: [{ desde: '12:30', hasta: '13:30', motivo: 'Almuerzo' }],
      libres: 10,
      proximoLibre: '11:00',
      ...extra,
    };
  }

  function lucia(): AgendaProfesional {
    return {
      id: 5,
      nombre: 'Lucía Ferreyra',
      franjas: [{ desde: '11:00', hasta: '18:00' }],
      turnos: [],
      clases: [
        {
          id: 100,
          servicio: 'Clase de Pilates',
          hora: '19:00',
          horaFin: '19:50',
          ocupados: 4,
          cupo: 6,
        },
      ],
      bloqueos: [],
      libres: 14,
      proximoLibre: '11:00',
    };
  }

  /** Responde el pedido del día y devuelve la fecha pedida. */
  function dia(profesionales: AgendaProfesional[] = [paula(), lucia()]): string {
    const req = http.expectOne((r) => r.url === '/api/admin/agenda');
    const fecha = req.request.params.get('fecha')!;
    req.flush({ fecha, profesionales } satisfies AgendaDia);
    return fecha;
  }

  async function setup(profesionales?: AgendaProfesional[]) {
    ({ fixture, http } = montar(Agenda));
    http.expectOne('/api/admin/profesionales').flush([PROFESIONAL, PAULA]);
    http.expectOne('/api/admin/servicios').flush(SERVICIOS);
    dia(profesionales);
    await fixture.whenStable();
  }

  afterEach(() => http.verify());

  it('muestra una columna por profesional con turnos, clases, bloqueos y su horario', async () => {
    await setup();
    const t = texto(fixture);
    expect(t).toContain('Miércoles 2 de diciembre');
    const columnas = [...fixture.nativeElement.querySelectorAll('h2')].map((h: Element) =>
      [...h.querySelectorAll('span')].map((s) => s.textContent!.trim()),
    );
    expect(columnas).toEqual([
      ['Paula Herrera', 'Atiende 09:00 a 17:00'],
      ['Lucía Ferreyra', 'Atiende 11:00 a 18:00'],
    ]);
    expect(t).toContain('Masaje relajante · Sofía M.');
    expect(t).toContain('Almuerzo');
    expect(t).toContain('Clase de Pilates · 4/6');
    expect(t).toContain('Fuera de horario');
    // La grilla va de la primera a la última hora del día.
    expect(t).toContain('09:00');
    expect(t).toContain('19:00');
    expect(t).toMatch(/1 turno · 24 horarios libres\s+· el próximo a las 11:00/);
  });

  it('el filtro deja solo a un profesional', async () => {
    await setup();
    const filtro = fixture.nativeElement.querySelector('#ag-prof') as HTMLSelectElement;
    filtro.value = '5';
    filtro.dispatchEvent(new Event('change'));
    await fixture.whenStable();
    expect(fixture.nativeElement.querySelectorAll('h2').length).toBe(1);
    expect(texto(fixture)).not.toContain('Masaje relajante');
  });

  it('cambia de día salteando los domingos', async () => {
    await setup();
    const siguiente = fixture.nativeElement.querySelector(
      '[aria-label="Día siguiente"]',
    ) as HTMLButtonElement;
    for (const esperado of ['2026-12-03', '2026-12-04', '2026-12-05', '2026-12-07']) {
      siguiente.click();
      expect(dia()).toBe(esperado);
    }
    await fixture.whenStable();
    expect(texto(fixture)).toContain('Lunes 7 de diciembre');
    boton(fixture, 'Hoy').click();
    expect(dia()).toBe('2026-12-02');
  });

  it('un día sin profesionales lo dice', async () => {
    await setup([]);
    expect(texto(fixture)).toContain('Ningún profesional atiende turnos este día.');
  });

  it('abre el detalle de un turno', async () => {
    await setup();
    boton(fixture, '10:00 a 11:00').click();
    await fixture.whenStable();
    const t = texto(fixture);
    expect(t).toContain('sofia@mail.com');
    expect(t).toContain('con Paula Herrera');
    expect(t).toMatch(/Primera vez\s*Sí/);
  });

  it('cancela con aviso y el turno sale de la agenda', async () => {
    await setup();
    boton(fixture, '10:00 a 11:00').click();
    await fixture.whenStable();
    const confirmar = vi.spyOn(window, 'confirm').mockReturnValue(false);
    boton(fixture, 'Cancelar turno').click();
    http.expectNone('/api/admin/reservas/t1/cancelar');

    confirmar.mockReturnValue(true);
    boton(fixture, 'Cancelar turno').click();
    http.expectOne('/api/admin/reservas/t1/cancelar').flush({});
    dia([paula({ turnos: [] }), lucia()]);
    await fixture.whenStable();
    expect(texto(fixture)).toContain('Turno de Sofía Méndez cancelado.');
    expect(texto(fixture)).not.toContain('Cancelar turno');
    confirmar.mockRestore();
  });

  it('uno pasado no se puede cancelar', async () => {
    await setup([
      paula({ turnos: [turno({ inicio: new Date(Date.now() - 3_600_000).toISOString() })] }),
    ]);
    boton(fixture, '10:00 a 11:00').click();
    await fixture.whenStable();
    expect(texto(fixture)).not.toContain('Cancelar turno');
  });

  it('crea uno con una de las horas libres', async () => {
    await setup();
    boton(fixture, '+ Nuevo turno').click();
    await fixture.whenStable();
    escribir(fixture, '#t-dia', '2099-06-02');
    const prof = fixture.nativeElement.querySelector('#t-prof') as HTMLSelectElement;
    expect(prof.options.length).toBe(2); // "Elegí…" y Paula: Lucía no hace masajes
    prof.selectedIndex = 1;
    prof.dispatchEvent(new Event('change'));
    await fixture.whenStable();

    const libres = http.expectOne((r) => r.url === '/api/admin/turnos/disponibles');
    expect(libres.request.params.get('profesionalId')).toBe('6');
    expect(libres.request.params.get('fecha')).toBe('2099-06-02');
    libres.flush(['09:00', '09:30']);
    await fixture.whenStable();
    boton(fixture, '09:30').click();

    escribir(fixture, '#t-nombre', 'Lara');
    escribir(fixture, '#t-apellido', 'Sosa');
    escribir(fixture, '#t-email', 'lara@mail.com');
    escribir(fixture, '#t-tel', '1122334455');
    fixture.nativeElement.querySelector('form').dispatchEvent(new Event('submit'));

    const req = http.expectOne({ method: 'POST', url: '/api/admin/turnos' });
    expect(req.request.body).toEqual({
      servicioId: 2,
      profesionalId: 6,
      fecha: '2099-06-02',
      hora: '09:30',
      nombre: 'Lara',
      apellido: 'Sosa',
      email: 'lara@mail.com',
      telefono: '1122334455',
    });
    req.flush(turno());
    dia();
    await fixture.whenStable();
    expect(texto(fixture)).toContain('Turno de Sofía Méndez guardado');
  });

  it('con un profesional filtrado, el turno nuevo ya lo trae elegido', async () => {
    await setup();
    const filtro = fixture.nativeElement.querySelector('#ag-prof') as HTMLSelectElement;
    filtro.value = '6';
    filtro.dispatchEvent(new Event('change'));
    await fixture.whenStable();
    boton(fixture, '+ Nuevo turno').click();
    await fixture.whenStable();
    const prof = fixture.nativeElement.querySelector('#t-prof') as HTMLSelectElement;
    expect(prof.selectedOptions[0]!.text).toContain('Paula Herrera');
    http.expectOne((r) => r.url === '/api/admin/turnos/disponibles').flush([]);
  });

  it('no acepta domingos', async () => {
    await setup();
    boton(fixture, '+ Nuevo turno').click();
    await fixture.whenStable();
    escribir(fixture, '#t-dia', '2099-06-07');
    await fixture.whenStable();
    expect(texto(fixture)).toContain('El estudio no abre los domingos.');
  });
});
