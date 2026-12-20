import { boton, montar, pendiente, texto, turno } from '../testing';
import { ResumenTurnos } from './resumen-turnos';

describe('ResumenTurnos', () => {
  const sinConfirmar = turno({
    id: 't2',
    estado: 'PENDIENTE',
    cliente: { ...pendiente().cliente },
    clase: { ...turno().clase, hora: '15:00', horaFin: '16:00' },
  });

  function setup(extra = {}) {
    const r = montar(ResumenTurnos);
    r.http.expectOne('/api/admin/dashboard/turnos').flush({
      fecha: '2026-12-01',
      turnosHoy: [
        turno(),
        sinConfirmar,
        turno({
          id: 't3',
          clase: { ...turno().clase, profesional: 'Camila Ríos', hora: '11:00' },
        }),
      ],
      profesionalesHoy: 2,
      sinConfirmar: 1,
      turnosSemana: 41,
      libresHoy: 11,
      proximoLibre: '15:30',
      pendientes: [sinConfirmar],
      ...extra,
    });
    return r;
  }

  it('muestra los números del día y los turnos agrupados por profesional', async () => {
    const { fixture, http } = setup();
    await fixture.whenStable();
    const t = texto(fixture);
    expect(t).toContain('Turnos · martes 1 de diciembre');
    expect(t).toMatch(/Turnos hoy\s*3\s*con 2 profesionales/);
    expect(t).toMatch(/Horarios libres hoy\s*11\s*el próximo a las 15:30/);
    expect(t).toMatch(/Esta semana\s*41\s*turnos reservados/);
    const grupos = [...fixture.nativeElement.querySelectorAll('h3')].map((h: Element) =>
      h.textContent!.trim(),
    );
    expect(grupos).toEqual(['Paula Herrera', 'Camila Ríos']);
    expect(t).toContain('Masaje relajante · Sofía Méndez');
    http.verify();
  });

  it('sin horarios libres lo dice', async () => {
    const { fixture } = setup({ libresHoy: 0, proximoLibre: null });
    await fixture.whenStable();
    expect(texto(fixture)).toContain('no quedan para hoy');
  });

  it('al confirmar uno, cambia su estado y baja "Sin confirmar"', async () => {
    const { fixture, http } = setup();
    await fixture.whenStable();
    boton(fixture, 'Confirmar').click();
    http.expectOne('/api/admin/reservas/t2/confirmar').flush({});
    await fixture.whenStable();
    const t = texto(fixture);
    expect(t).toMatch(/Sin confirmar\s*0/);
    expect(t).toContain('No hay turnos sin confirmar.');
    expect(fixture.nativeElement.querySelectorAll('.etiqueta-pendiente').length).toBe(0);
  });
});
