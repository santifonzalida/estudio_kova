import { boton, clase, montar, pendiente, texto } from '../testing';
import { ResumenPilates } from './resumen-pilates';

describe('ResumenPilates', () => {
  function setup() {
    const r = montar(ResumenPilates);
    r.http.expectOne('/api/admin/dashboard/pilates').flush({
      fecha: '2026-12-01',
      alumnosHoy: 8,
      sinConfirmar: 1,
      alumnosActivos: 126,
      alumnosNuevosMes: 8,
      ocupacionSemanal: 78,
      clasesHoy: [clase(), clase({ id: 101, hora: '09:00', ocupados: 6, libres: 0 })],
      pendientes: [pendiente()],
    });
    return r;
  }

  it('muestra indicadores, clases de hoy y pendientes', async () => {
    const { fixture, http } = setup();
    await fixture.whenStable();
    const t = texto(fixture);
    expect(t).toContain('Resumen de Pilates');
    expect(t).toContain('Pilates · martes 1 de diciembre');
    expect(t).toMatch(/Alumnos hoy\s*8\s*en 2 clases/);
    expect(t).toContain('126');
    expect(t).toContain('8 nuevos este mes');
    expect(t).toContain('78%');
    expect(t).toContain('6/6');
    expect(t).toContain('Sofía Méndez');
    expect(t).toContain('Invitado · hace 20 min');
    http.verify();
  });

  it('confirma una pendiente, la saca de la lista y descuenta el número', async () => {
    const { fixture, http } = setup();
    await fixture.whenStable();
    expect(texto(fixture)).toMatch(/Sin confirmar\s*1/);
    boton(fixture, 'Confirmar').click();
    http.expectOne({ method: 'POST', url: '/api/admin/reservas/r2/confirmar' }).flush({});
    await fixture.whenStable();
    expect(texto(fixture)).toContain('No hay reservas pendientes.');
    expect(texto(fixture)).toContain('Reserva de Sofía Méndez confirmada.');
    expect(texto(fixture)).toMatch(/Sin confirmar\s*0/);
  });

  it('reenviar el correo marca "Enviado ✓"', async () => {
    const { fixture, http } = setup();
    await fixture.whenStable();
    boton(fixture, 'Reenviar correo').click();
    http.expectOne('/api/admin/reservas/r2/reenviar').flush({});
    await fixture.whenStable();
    expect(boton(fixture, 'Enviado ✓').disabled).toBe(true);
  });

  it('muestra el error del servidor', async () => {
    const { fixture, http } = setup();
    await fixture.whenStable();
    boton(fixture, 'Confirmar').click();
    http
      .expectOne('/api/admin/reservas/r2/confirmar')
      .flush(
        { message: 'Solo se pueden confirmar reservas pendientes que no vencieron' },
        { status: 409, statusText: 'Conflict' },
      );
    await fixture.whenStable();
    expect(fixture.nativeElement.querySelector('[role=alert]').textContent).toContain(
      'no vencieron',
    );
    expect(texto(fixture)).toContain('Sofía Méndez');
  });
});
