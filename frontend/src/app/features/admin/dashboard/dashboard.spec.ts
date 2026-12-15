import { TestBed } from '@angular/core/testing';
import { AuthService } from '../../../core/auth/auth.service';
import { boton, clase, montar, pendiente, texto, turno } from '../testing';
import { Dashboard } from './dashboard';

describe('Dashboard', () => {
  function setup() {
    const r = montar(Dashboard);
    r.http.expectOne('/api/admin/dashboard').flush({
      fecha: '2026-12-01',
      reservasHoy: 8,
      sinConfirmar: 1,
      alumnosActivos: 126,
      alumnosNuevosMes: 8,
      ocupacionSemanal: 78,
      clasesHoy: [clase(), clase({ id: 101, hora: '09:00', ocupados: 6, libres: 0 })],
      turnosHoy: [turno()],
      pendientes: [pendiente()],
    });
    return r;
  }

  beforeEach(() => {
    TestBed.overrideProvider(AuthService, { useValue: { user: () => ({ nombre: 'Santi' }) } });
  });

  it('muestra indicadores, clases de hoy y pendientes', async () => {
    const { fixture, http } = setup();
    await fixture.whenStable();
    const t = texto(fixture);
    expect(t).toContain('Hola, Santi');
    expect(t).toContain('Martes 1 de diciembre');
    expect(t).toContain('126');
    expect(t).toContain('8 nuevos este mes');
    expect(t).toContain('78%');
    expect(t).toContain('6/6');
    expect(t).toMatch(/en 2 clases\s+y 1 turno\b/);
    expect(t).toContain('Masaje relajante');
    expect(t).toContain('Sofía Méndez');
    expect(t).toContain('Invitado · hace 20 min');
    http.verify();
  });

  it('confirma una pendiente y la saca de la lista', async () => {
    const { fixture, http } = setup();
    await fixture.whenStable();
    boton(fixture, 'Confirmar').click();
    http.expectOne({ method: 'POST', url: '/api/admin/reservas/r2/confirmar' }).flush({});
    await fixture.whenStable();
    expect(texto(fixture)).toContain('No hay reservas pendientes.');
    expect(texto(fixture)).toContain('Reserva de Sofía Méndez confirmada.');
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
