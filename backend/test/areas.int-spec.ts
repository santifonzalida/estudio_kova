import { INestApplication } from '@nestjs/common';
import * as request from 'supertest';
import { DataSource, Like } from 'typeorm';
import { AgendaService } from '../src/agenda/agenda.service';
import { Categoria } from '../src/catalogo/entities/categoria.entity';
import {
  Servicio,
  TipoServicio,
} from '../src/catalogo/entities/servicio.entity';
import { AuthService } from '../src/auth/auth.service';
import { ClasesService } from '../src/clases/clases.service';
import { diaSemana, fechaLocal, sumarDias } from '../src/common/fecha';
import { Profesional } from '../src/profesionales/entities/profesional.entity';
import { ReservasService } from '../src/reservas/reservas.service';
import { ROLE_ADMIN } from '../src/roles/roles.constants';
import { RolesService } from '../src/roles/roles.service';
import { User } from '../src/users/entities/user.entity';
import { UsersService } from '../src/users/users.service';
import { crearAppDePrueba, limpiar } from './setup-int';

const DOMINIO = '@areas.test';
const ADMIN = `admin${DOMINIO}`;
const CLAVE = 'clave-de-prueba-123';

describe('Áreas, usuarios y agenda (integración HTTP)', () => {
  let app: INestApplication;
  let ds: DataSource;
  let admin: string;

  const http = () => request(app.getHttpServer());
  // Por el servicio y no por HTTP: el login HTTP admite 5 intentos por minuto.
  const login = async (email: string, password = CLAVE) => {
    const s = await app.get(AuthService).login({ email, password });
    return { accessToken: s.accessToken, user: s.user };
  };
  const como = (token: string) => ({
    get: (ruta: string) =>
      http().get(`/api/${ruta}`).set('Authorization', `Bearer ${token}`),
    post: (ruta: string, body?: object) =>
      http()
        .post(`/api/${ruta}`)
        .set('Authorization', `Bearer ${token}`)
        .send(body),
    patch: (ruta: string, body: object) =>
      http()
        .patch(`/api/${ruta}`)
        .set('Authorization', `Bearer ${token}`)
        .send(body),
    put: (ruta: string, body: object) =>
      http()
        .put(`/api/${ruta}`)
        .set('Authorization', `Bearer ${token}`)
        .send(body),
  });
  const usuario = (area: string, extra: object = {}) =>
    como(admin)
      .post('admin/usuarios', {
        nombre: area,
        apellido: 'Prueba',
        email: `${area.toLowerCase()}${DOMINIO}`,
        password: CLAVE,
        area,
        ...extra,
      })
      .expect(201);

  const borrarUsuarios = () =>
    ds.getRepository(User).delete({ email: Like(`%${DOMINIO}`) });

  beforeAll(async () => {
    ({ app, ds } = await crearAppDePrueba());
    await borrarUsuarios();
    await app
      .get(UsersService)
      .create(
        { email: ADMIN, password: CLAVE, nombre: 'Admin', apellido: 'Prueba' },
        [await app.get(RolesService).findByName(ROLE_ADMIN)],
      );
    ({ accessToken: admin } = await login(ADMIN));
  });

  afterAll(async () => {
    await borrarUsuarios();
    await app?.close();
  });

  beforeEach(async () => {
    await limpiar(ds);
    // El admin se mantiene: solo se borran los creados en cada prueba.
    await ds.query(`DELETE FROM users WHERE email LIKE $1 AND email <> $2`, [
      `%${DOMINIO}`,
      ADMIN,
    ]);
  });

  describe('usuarios', () => {
    it('crea un usuario de un área que debe cambiar su contraseña', async () => {
      const { body } = await usuario('PILATES');
      expect(body).toMatchObject({
        area: 'PILATES',
        activo: true,
        debeCambiarPassword: true,
      });
      expect(body).not.toHaveProperty('passwordHash');

      const sesion = await login(`pilates${DOMINIO}`);
      expect(sesion.user).toMatchObject({
        roles: ['PILATES'],
        debeCambiarPassword: true,
      });
      expect(sesion.user.permissions).toEqual(
        expect.arrayContaining(['clases.write', 'clientes.read']),
      );
      expect(sesion.user.permissions).not.toContain('turnos.read');

      const lista = await como(admin).get('admin/usuarios').expect(200);
      expect(lista.body.map((u: { area: string }) => u.area)).toEqual(
        expect.arrayContaining(['ADMIN', 'PILATES']),
      );
      await como(admin)
        .post('admin/usuarios', {
          nombre: 'Otra',
          apellido: 'Prueba',
          email: `PILATES${DOMINIO}`,
          password: CLAVE,
          area: 'TURNOS',
        })
        .expect(409);
    });

    it('nadie se quita su propio acceso', async () => {
      const yo = (await como(admin).get('auth/me').expect(200)).body;
      const r = await como(admin)
        .patch(`admin/usuarios/${yo.id}`, { area: 'TURNOS' })
        .expect(400);
      expect(r.body.message).toContain('tu propia área');
      await como(admin)
        .patch(`admin/usuarios/${yo.id}`, { activo: false })
        .expect(400);
      await como(admin)
        .patch(`admin/usuarios/${yo.id}`, { nombre: 'Admina' })
        .expect(200);
    });

    it('cambiarle el área le cierra la sesión', async () => {
      const { body } = await usuario('TURNOS');
      const { accessToken } = await login(`turnos${DOMINIO}`);
      await como(accessToken).get('admin/dashboard/turnos').expect(200);

      const editado = await como(admin)
        .patch(`admin/usuarios/${body.id}`, { area: 'PILATES' })
        .expect(200);
      expect(editado.body.area).toBe('PILATES');
      await como(accessToken).get('admin/dashboard/turnos').expect(401);

      const nueva = await login(`turnos${DOMINIO}`);
      await como(nueva.accessToken).get('admin/dashboard/pilates').expect(200);
      await como(nueva.accessToken).get('admin/dashboard/turnos').expect(403);
    });

    it('solo administración entra a usuarios', async () => {
      await usuario('PILATES');
      const { accessToken } = await login(`pilates${DOMINIO}`);
      await como(accessToken).get('admin/usuarios').expect(403);
    });
  });

  describe('cambiar la contraseña', () => {
    it('pide la actual, deja entrar con la nueva y cierra las otras sesiones', async () => {
      await usuario('TURNOS');
      const vieja = await login(`turnos${DOMINIO}`);
      const t = como(vieja.accessToken);

      await t
        .post('auth/cambiar-password', {
          actual: 'otra-cosa',
          nueva: 'nueva-clave-456',
        })
        .expect(400);
      await t
        .post('auth/cambiar-password', { actual: CLAVE, nueva: CLAVE })
        .expect(400);
      const ok = await t
        .post('auth/cambiar-password', {
          actual: CLAVE,
          nueva: 'nueva-clave-456',
        })
        .expect(200);
      expect(ok.body.user.debeCambiarPassword).toBe(false);
      expect(ok.headers['set-cookie']?.[0]).toContain('refresh_token=');

      await t.get('auth/me').expect(401);
      await como(ok.body.accessToken).get('auth/me').expect(200);
      await expect(login(`turnos${DOMINIO}`)).rejects.toThrow('incorrectos');
      await login(`turnos${DOMINIO}`, 'nueva-clave-456');
    });
  });

  describe('permisos por área', () => {
    const HOY = () => fechaLocal(new Date());
    const DIA = () => sumarDias(HOY(), 3);

    /** Una profesional que da una clase y atiende turnos el mismo día. */
    async function escenario() {
      const cat = await ds.getRepository(Categoria).save({ nombre: 'Spa' });
      const pil = await ds
        .getRepository(Categoria)
        .save({ nombre: 'Pilates', permiteClases: true });
      const masaje = await ds.getRepository(Servicio).save({
        categoriaId: cat.id,
        nombre: 'Masaje',
        tipo: TipoServicio.TURNO,
        duracionMin: 60,
      });
      const pilates = await ds.getRepository(Servicio).save({
        categoriaId: pil.id,
        nombre: 'Clase de Pilates',
        tipo: TipoServicio.CLASE,
        duracionMin: 50,
      });
      const lucia = await ds
        .getRepository(Profesional)
        .save({ nombre: 'Lucía', servicios: [masaje, pilates] });
      await app
        .get(AgendaService)
        .guardarHorarios(lucia.id, [
          { diaSemana: diaSemana(DIA()), desde: '09:00', hasta: '13:00' },
        ]);
      const [clase] = await app.get(ClasesService).crear({
        servicioId: pilates.id,
        profesionalId: lucia.id,
        fecha: DIA(),
        hora: '11:00',
      });
      const reservas = app.get(ReservasService);
      const persona = (n: number) => ({
        nombre: `P${n}`,
        apellido: 'Prueba',
        email: `p${n}@test.com`,
        telefono: '1122334455',
      });
      await reservas.crear({ claseId: clase.id, ...persona(1) });
      await reservas.crearTurno({
        ...persona(2),
        servicioId: masaje.id,
        profesionalId: lucia.id,
        fecha: DIA(),
        hora: '09:00',
      });
      const todas = await reservas.listar({});
      const deClase = todas.find((r) => r.clase.id !== null)!;
      const turno = todas.find((r) => r.clase.id === null)!;
      return { lucia, deClase, turno };
    }

    it('cada área maneja solo sus reservas', async () => {
      const { deClase, turno } = await escenario();
      await usuario('PILATES');
      await usuario('TURNOS');
      const pil = como((await login(`pilates${DOMINIO}`)).accessToken);
      const tur = como((await login(`turnos${DOMINIO}`)).accessToken);

      const r = await pil
        .post(`admin/reservas/${turno.id}/confirmar`)
        .expect(403);
      expect(r.body.message).toContain('área Turnos');
      await tur.post(`admin/reservas/${deClase.id}/confirmar`).expect(403);
      await pil.post(`admin/reservas/${deClase.id}/confirmar`).expect(200);
      await tur.post(`admin/reservas/${turno.id}/confirmar`).expect(200);

      await pil.get('admin/agenda?fecha=' + DIA()).expect(403);
      await tur.get('admin/clases').expect(403);
      await tur.get('admin/servicios').expect(200);
      await pil.get('admin/clientes').expect(200);
      await pil.get('admin/reservas').expect(403);
    });

    it('el área Pilates edita los datos de la clase que se ven en el sitio', async () => {
      await escenario();
      await usuario('PILATES');
      await usuario('TURNOS');
      const pil = como((await login(`pilates${DOMINIO}`)).accessToken);
      const tur = como((await login(`turnos${DOMINIO}`)).accessToken);

      expect(
        (await pil.get('admin/pilates/clase').expect(200)).body,
      ).toMatchObject({
        nombre: 'Clase de Pilates',
        tipo: 'CLASE',
      });
      const r = await pil
        .patch('admin/pilates/clase', {
          precioEfectivo: 12000,
          descripcion: ' Grupos de hasta 6 personas ',
          indicaciones: '',
        })
        .expect(200);
      expect(r.body).toMatchObject({
        precioEfectivo: 12000,
        descripcion: 'Grupos de hasta 6 personas',
        indicaciones: null,
        tipo: 'CLASE',
      });
      // Ni el tipo ni la categoría se cambian desde acá.
      await pil.patch('admin/pilates/clase', { tipo: 'TURNO' }).expect(400);
      await tur.get('admin/pilates/clase').expect(403);
      await tur.patch('admin/pilates/clase', { precioEfectivo: 1 }).expect(403);

      const sitio = await http().get('/api/public/categorias').expect(200);
      const pilates = sitio.body.find(
        (c: { nombre: string }) => c.nombre === 'Pilates',
      );
      expect(pilates.servicios[0].precioEfectivo).toBe(12000);
    });

    it('el área Pilates pone precio a los planes mensuales y el sitio los muestra', async () => {
      await escenario();
      await usuario('PILATES');
      await usuario('TURNOS');
      const pil = como((await login(`pilates${DOMINIO}`)).accessToken);
      const tur = como((await login(`turnos${DOMINIO}`)).accessToken);

      const inicial = await pil.get('admin/pilates/planes').expect(200);
      expect(inicial.body).toMatchObject([
        { clasesSemanales: 1, precioEfectivo: null, precioTransferencia: null },
        { clasesSemanales: 2, precioEfectivo: null, precioTransferencia: null },
        { clasesSemanales: 3, precioEfectivo: null, precioTransferencia: null },
      ]);

      const r = await pil
        .put('admin/pilates/planes', {
          planes: [
            {
              clasesSemanales: 1,
              precioEfectivo: 30000,
              precioTransferencia: 33000,
            },
            {
              clasesSemanales: 2,
              precioEfectivo: 50000,
              precioTransferencia: null,
            },
          ],
        })
        .expect(200);
      expect(r.body).toMatchObject([
        {
          clasesSemanales: 1,
          precioEfectivo: 30000,
          precioTransferencia: 33000,
        },
        {
          clasesSemanales: 2,
          precioEfectivo: 50000,
          precioTransferencia: null,
        },
        { clasesSemanales: 3, precioEfectivo: null, precioTransferencia: null },
      ]);

      // Un plan que no existe, repetido, sin precio o con precio negativo.
      const mal = [
        [{ clasesSemanales: 4, precioEfectivo: 1, precioTransferencia: 1 }],
        [
          { clasesSemanales: 1, precioEfectivo: 1, precioTransferencia: 1 },
          { clasesSemanales: 1, precioEfectivo: 2, precioTransferencia: 2 },
        ],
        [{ clasesSemanales: 1, precioEfectivo: 1 }],
        [{ clasesSemanales: 1, precioEfectivo: -1, precioTransferencia: 1 }],
        [],
      ];
      for (const planes of mal) {
        await pil.put('admin/pilates/planes', { planes }).expect(400);
      }
      await tur.get('admin/pilates/planes').expect(403);
      await tur.put('admin/pilates/planes', { planes: [] }).expect(403);

      // El sitio muestra en la clase de Pilates los planes que tienen precio.
      const sitio = await http().get('/api/public/categorias').expect(200);
      const servicios = sitio.body.flatMap(
        (c: { servicios: { tipo: string; planes: unknown[] }[] }) =>
          c.servicios,
      );
      const clase = servicios.find((s: { tipo: string }) => s.tipo === 'CLASE');
      expect(clase.planes).toEqual([
        {
          clasesSemanales: 1,
          precioEfectivo: 30000,
          precioTransferencia: 33000,
        },
        {
          clasesSemanales: 2,
          precioEfectivo: 50000,
          precioTransferencia: null,
        },
      ]);
      expect(
        servicios
          .filter((s: { tipo: string }) => s.tipo === 'TURNO')
          .every((s: { planes: unknown[] }) => s.planes.length === 0),
      ).toBe(true);
    });

    it('los alumnos de Pilates son del área Pilates', async () => {
      await escenario();
      await usuario('PILATES');
      await usuario('TURNOS');
      const pil = como((await login(`pilates${DOMINIO}`)).accessToken);
      const tur = como((await login(`turnos${DOMINIO}`)).accessToken);

      await pil.get('admin/pilates/horarios').expect(200);
      expect((await pil.get('admin/pilates/alumnos').expect(200)).body).toEqual(
        [],
      );
      const alta = {
        nombre: 'Ana',
        apellido: 'Prueba',
        email: 'ana@test.com',
        telefono: '1122334455',
        clasesSemanales: 1,
        serieIds: [1],
      };
      await pil
        .post('admin/pilates/alumnos', { ...alta, serieIds: [] })
        .expect(400);
      await pil
        .post('admin/pilates/alumnos', { ...alta, desde: '2026-02-30x' })
        .expect(400);
      await pil
        .patch(
          `admin/pilates/alumnos/${'0'.repeat(8)}-0000-4000-8000-${'0'.repeat(12)}`,
          {
            desde: '2027-01-01',
          },
        )
        .expect(400);
      const nadie = `${'0'.repeat(8)}-0000-4000-8000-${'0'.repeat(12)}`;
      await pil.get(`admin/pilates/alumnos/${nadie}/cuotas`).expect(404);
      await pil
        .post(`admin/pilates/cuotas/${nadie}/pago`, {
          medio: 'EFECTIVO',
          monto: -1,
        })
        .expect(400);
      await pil
        .post(`admin/pilates/cuotas/${nadie}/pago`, {
          medio: 'CHEQUE',
          monto: 1,
        })
        .expect(400);
      await pil
        .post(`admin/pilates/cuotas/${nadie}/pago`, {
          medio: 'EFECTIVO',
          monto: 1,
        })
        .expect(404);
      await tur.get(`admin/pilates/alumnos/${nadie}/cuotas`).expect(403);
      await tur
        .post(`admin/pilates/cuotas/${nadie}/pago`, {
          medio: 'EFECTIVO',
          monto: 1,
        })
        .expect(403);
      await tur.get('admin/pilates/alumnos').expect(403);
      await tur.get('admin/pilates/horarios').expect(403);
      await tur.post('admin/pilates/alumnos', alta).expect(403);
    });

    it('la agenda del día muestra turnos, clases, bloqueos y libres', async () => {
      const { lucia } = await escenario();
      await app.get(AgendaService).crearBloqueo({
        profesionalId: lucia.id,
        desde: DIA(),
        hasta: DIA(),
        horaDesde: '12:30',
        horaHasta: '13:00',
        motivo: 'Trámite',
      });

      const { body } = await como(admin)
        .get(`admin/agenda?fecha=${DIA()}`)
        .expect(200);
      expect(body.profesionales).toHaveLength(1);
      const p = body.profesionales[0];
      expect(p).toMatchObject({
        nombre: 'Lucía',
        franjas: [{ desde: '09:00', hasta: '13:00' }],
        clases: [{ hora: '11:00', horaFin: '11:50', ocupados: 1, cupo: 6 }],
        bloqueos: [{ desde: '12:30', hasta: '13:00', motivo: 'Trámite' }],
      });
      expect(
        p.turnos.map((t: { clase: { hora: string } }) => t.clase.hora),
      ).toEqual(['09:00']);
      // 09:00–13:00 son 8 medias horas: turno (2), clase (2) y bloqueo (1).
      expect(p).toMatchObject({ libres: 3, proximoLibre: '10:00' });

      await como(admin).get('admin/agenda?fecha=ayer').expect(400);
    });
  });
});
