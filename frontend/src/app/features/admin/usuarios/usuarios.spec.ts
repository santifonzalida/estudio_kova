import { TestBed } from '@angular/core/testing';
import { AuthService } from '../../../core/auth/auth.service';
import { UsuarioAdmin } from '../admin.models';
import { boton, escribir, montar, texto } from '../testing';
import { Usuarios } from './usuarios';

describe('Usuarios', () => {
  const yo: UsuarioAdmin = {
    id: 'u1',
    email: 'admin@estudio.com',
    nombre: 'Santi',
    apellido: 'Admin',
    activo: true,
    area: 'ADMIN',
    debeCambiarPassword: false,
    createdAt: '2026-01-01T00:00:00Z',
  };
  const lucia: UsuarioAdmin = {
    ...yo,
    id: 'u2',
    email: 'lucia@estudio.com',
    nombre: 'Lucía',
    apellido: 'Ferreyra',
    area: 'PILATES',
    debeCambiarPassword: true,
  };

  beforeEach(() => {
    TestBed.overrideProvider(AuthService, { useValue: { user: () => ({ id: 'u1' }) } });
  });

  async function setup() {
    const r = montar(Usuarios);
    r.http.expectOne('/api/admin/usuarios').flush([yo, lucia]);
    await r.fixture.whenStable();
    return r;
  }

  it('lista los usuarios con su área', async () => {
    const { fixture, http } = await setup();
    const t = texto(fixture);
    expect(t).toContain('Santi Admin');
    expect(t).toContain('(vos)');
    expect(t).toContain('Administración');
    expect(t).toContain('Lucía Ferreyra');
    expect(t).toContain('Todavía no entró');
    http.verify();
  });

  it('da de alta uno con contraseña inicial y área', async () => {
    const { fixture, http } = await setup();
    escribir(fixture, '#u-nombre', 'Paula');
    escribir(fixture, '#u-apellido', 'Herrera');
    escribir(fixture, '#u-email', 'paula@estudio.com');
    escribir(fixture, '#u-password', 'corta');
    fixture.nativeElement.querySelector('form').dispatchEvent(new Event('submit'));
    await fixture.whenStable();
    expect(texto(fixture)).toContain('al menos 8 caracteres');
    http.expectNone('/api/admin/usuarios');

    escribir(fixture, '#u-password', 'inicial-123');
    const radios = fixture.nativeElement.querySelectorAll('input[type=radio]');
    (radios[2] as HTMLInputElement).click(); // Turnos
    await fixture.whenStable();
    expect(texto(fixture)).toContain('En el menú ve: Turnos, Clientes, Configuración.');
    fixture.nativeElement.querySelector('form').dispatchEvent(new Event('submit'));
    const req = http.expectOne({ method: 'POST', url: '/api/admin/usuarios' });
    expect(req.request.body).toEqual({
      nombre: 'Paula',
      apellido: 'Herrera',
      email: 'paula@estudio.com',
      password: 'inicial-123',
      area: 'TURNOS',
    });
    req.flush({ ...lucia, id: 'u3', nombre: 'Paula', apellido: 'Herrera', area: 'TURNOS' });
    http.expectOne('/api/admin/usuarios').flush([yo, lucia]);
    await fixture.whenStable();
    expect(texto(fixture)).toContain('Paula ya puede entrar');
  });

  it('al editar, la contraseña es opcional y se puede desactivar', async () => {
    const { fixture, http } = await setup();
    boton(fixture, 'Editar').click(); // el primero es uno mismo
    await fixture.whenStable();
    expect(texto(fixture)).toContain('No podés cambiar tu propia área.');
    expect(texto(fixture)).not.toContain('Puede entrar al panel');

    const botones = [...fixture.nativeElement.querySelectorAll('button')].filter(
      (b: HTMLButtonElement) => b.textContent!.trim() === 'Editar',
    ) as HTMLButtonElement[];
    botones[1]!.click();
    await fixture.whenStable();
    expect(texto(fixture)).toContain('Editar usuario');
    (fixture.nativeElement.querySelector('input[type=checkbox]') as HTMLInputElement).click();
    fixture.nativeElement.querySelector('form').dispatchEvent(new Event('submit'));
    const req = http.expectOne({ method: 'PATCH', url: '/api/admin/usuarios/u2' });
    expect(req.request.body).toEqual({
      nombre: 'Lucía',
      apellido: 'Ferreyra',
      email: 'lucia@estudio.com',
      area: 'PILATES',
      activo: false,
    });
    req.flush({ ...lucia, activo: false });
    http.expectOne('/api/admin/usuarios').flush([yo, { ...lucia, activo: false }]);
    await fixture.whenStable();
    expect(texto(fixture)).toContain('Guardamos los cambios de Lucía Ferreyra.');
    expect(texto(fixture)).toContain('Desactivado');
  });

  it('a uno mismo no le manda área ni acceso', async () => {
    const { fixture, http } = await setup();
    boton(fixture, 'Editar').click();
    await fixture.whenStable();
    escribir(fixture, '#u-nombre', 'Santiago');
    fixture.nativeElement.querySelector('form').dispatchEvent(new Event('submit'));
    const req = http.expectOne({ method: 'PATCH', url: '/api/admin/usuarios/u1' });
    expect(req.request.body).toEqual({
      nombre: 'Santiago',
      apellido: 'Admin',
      email: 'admin@estudio.com',
    });
  });

  it('muestra el error del servidor en el formulario', async () => {
    const { fixture, http } = await setup();
    escribir(fixture, '#u-nombre', 'Otra');
    escribir(fixture, '#u-apellido', 'Persona');
    escribir(fixture, '#u-email', 'lucia@estudio.com');
    escribir(fixture, '#u-password', 'inicial-123');
    fixture.nativeElement.querySelector('form').dispatchEvent(new Event('submit'));
    http
      .expectOne({ method: 'POST', url: '/api/admin/usuarios' })
      .flush({ message: 'El email ya está registrado' }, { status: 409, statusText: 'Conflict' });
    await fixture.whenStable();
    expect(texto(fixture)).toContain('El email ya está registrado');
  });
});
