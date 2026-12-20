import { INestApplication } from '@nestjs/common';
import * as request from 'supertest';
import { DataSource } from 'typeorm';
import { Categoria } from '../src/catalogo/entities/categoria.entity';
import { Servicio } from '../src/catalogo/entities/servicio.entity';
import { ClasesService } from '../src/clases/clases.service';
import { Clase, EstadoClase } from '../src/clases/entities/clase.entity';
import { fechaLocal, sumarDias } from '../src/common/fecha';
import { Profesional } from '../src/profesionales/entities/profesional.entity';
import { Reserva } from '../src/reservas/entities/reserva.entity';
import { ReservasService } from '../src/reservas/reservas.service';
import { ROLE_ADMIN } from '../src/roles/roles.constants';
import { RolesService } from '../src/roles/roles.service';
import { User } from '../src/users/entities/user.entity';
import { UsersService } from '../src/users/users.service';
import { crearAppDePrueba, limpiar, NotificadorFalso } from './setup-int';

const EMAIL = 'catalogo@test.com';
const PASSWORD = 'clave-de-prueba-123';

describe('Servicios y categorías (integración HTTP)', () => {
  let app: INestApplication;
  let ds: DataSource;
  let notificador: NotificadorFalso;
  let clases: ClasesService;
  let reservas: ReservasService;
  let token: string;
  let categoriaId: number;

  const api = (
    metodo: 'get' | 'post' | 'patch' | 'put',
    ruta: string,
    body?: Record<string, unknown>,
  ) =>
    request(app.getHttpServer())
      [metodo](`/api/${ruta}`)
      .set('Authorization', `Bearer ${token}`)
      .send(body);

  const datos = (extra: Record<string, unknown> = {}) => ({
    categoriaId,
    nombre: 'Yoga',
    tipo: 'CLASE',
    duracionMin: 75,
    ...extra,
  });

  const crear = async (extra: Record<string, unknown> = {}) =>
    (await api('post', 'admin/servicios', datos(extra)).expect(201))
      .body as Servicio;

  const profesional = (nombre: string) =>
    ds.getRepository(Profesional).save({ nombre });

  beforeAll(async () => {
    ({ app, ds, notificador } = await crearAppDePrueba());
    clases = app.get(ClasesService);
    reservas = app.get(ReservasService);

    await app.get(RolesService).syncDefaults();
    await ds.getRepository(User).delete({ email: EMAIL });
    await app.get(UsersService).create(
      {
        email: EMAIL,
        password: PASSWORD,
        nombre: 'Ana',
        apellido: 'Prueba',
      },
      [await app.get(RolesService).findByName(ROLE_ADMIN)],
    );
    const res = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email: EMAIL, password: PASSWORD })
      .expect(200);
    token = res.body.accessToken;
  });

  afterAll(async () => {
    await ds?.getRepository(User).delete({ email: EMAIL });
    await app?.close();
  });

  beforeEach(async () => {
    await limpiar(ds);
    notificador.reset();
    ({ id: categoriaId } = await ds
      .getRepository(Categoria)
      .save({ nombre: 'Movimiento', orden: 0, permiteClases: true }));
  });

  describe('alta', () => {
    it('crea un servicio con sus profesionales e indicaciones', async () => {
      const ana = await profesional('Ana');
      const s = await crear({
        nombre: '  Yoga  ',
        indicaciones: ' Traé tu mat ',
        incluye: '   ',
        profesionalIds: [ana.id],
      });

      expect(s).toMatchObject({
        nombre: 'Yoga',
        indicaciones: 'Traé tu mat',
        incluye: null,
        activo: true,
      });
      expect(s.profesionales.map((p) => p.nombre)).toEqual(['Ana']);

      const [cat] = (await api('get', 'public/categorias').expect(200)).body;
      expect(cat.servicios[0]).toMatchObject({
        nombre: 'Yoga',
        indicaciones: 'Traé tu mat',
        profesionales: [{ id: ana.id, nombre: 'Ana' }],
      });
    });

    it('rechaza nombres vacíos y profesionales que no existen', async () => {
      await api('post', 'admin/servicios', datos({ nombre: '   ' })).expect(
        400,
      );
      await api('post', 'admin/categorias', { nombre: '   ' }).expect(400);
      await api(
        'post',
        'admin/servicios',
        datos({ profesionalIds: [999] }),
      ).expect(400);
      // La transacción se deshace: no queda un servicio a medio crear.
      expect(await ds.getRepository(Servicio).count()).toBe(0);
    });

    it('no repite nombres en una categoría, pero sí en otra', async () => {
      await crear();
      const res = await api(
        'post',
        'admin/servicios',
        datos({ nombre: 'YOGA' }),
      ).expect(409);
      expect(res.body.message).toContain('Ya existe un servicio');

      const otra = (
        await api('post', 'admin/categorias', { nombre: 'Otra' }).expect(201)
      ).body;
      await crear({ categoriaId: otra.id, tipo: 'TURNO' });
      await api('post', 'admin/categorias', { nombre: 'otra' }).expect(409);
    });

    it('lo nuevo va al final', async () => {
      const a = await crear({ nombre: 'A' });
      const b = await crear({ nombre: 'B' });
      expect([a.orden, b.orden]).toEqual([0, 1]);

      const cat = (
        await api('post', 'admin/categorias', { nombre: 'Última' }).expect(201)
      ).body;
      expect(cat.orden).toBe(1);

      // Al cambiar de categoría también.
      const c = await crear({
        nombre: 'C',
        categoriaId: cat.id,
        tipo: 'TURNO',
      });
      const movido = await api('patch', `admin/servicios/${c.id}`, {
        categoriaId,
      }).expect(200);
      expect(movido.body.orden).toBe(2);
    });
  });

  it('ordena las categorías solo con la lista completa', async () => {
    const [b, c] = [
      (await api('post', 'admin/categorias', { nombre: 'B' })).body.id,
      (await api('post', 'admin/categorias', { nombre: 'C' })).body.id,
    ];
    const res = await api('put', 'admin/categorias/orden', {
      ids: [c, categoriaId, b],
    }).expect(200);
    expect(res.body.map((x: Categoria) => x.id)).toEqual([c, categoriaId, b]);

    await api('put', 'admin/categorias/orden', { ids: [b, c] }).expect(409);
    await api('put', 'admin/categorias/orden', { ids: [b, b, c] }).expect(400);
  });

  it('solo admite clases en las categorías que las permiten', async () => {
    const spa = (
      await api('post', 'admin/categorias', { nombre: 'Spa' }).expect(201)
    ).body;
    expect(spa.permiteClases).toBe(false);

    const res = await api(
      'post',
      'admin/servicios',
      datos({ categoriaId: spa.id }),
    ).expect(400);
    expect(res.body.message).toContain('Spa solo pueden ser de tipo turno');

    const turno = await crear({ categoriaId: spa.id, tipo: 'TURNO' });
    await api('patch', `admin/servicios/${turno.id}`, {
      tipo: 'CLASE',
    }).expect(400);

    // Una clase no puede pasar a Spa, salvo que también cambie a turno.
    const clase = await crear({ nombre: 'Stretching' });
    const mover = (extra = {}) =>
      api('patch', `admin/servicios/${clase.id}`, {
        categoriaId: spa.id,
        ...extra,
      });
    await mover().expect(400);
    await mover({ tipo: 'TURNO' }).expect(200);
  });

  describe('edición', () => {
    it('reemplaza los profesionales solo si se mandan', async () => {
      const [ana, bea, caro] = [
        await profesional('Ana'),
        await profesional('Bea'),
        await profesional('Caro'),
      ];
      const s = await crear({ profesionalIds: [ana.id, bea.id] });
      const ids = (x: Servicio) => x.profesionales.map((p) => p.id).sort();

      const cambio = await api('patch', `admin/servicios/${s.id}`, {
        profesionalIds: [bea.id, caro.id],
      }).expect(200);
      expect(ids(cambio.body)).toEqual([bea.id, caro.id]);

      const nombre = await api('patch', `admin/servicios/${s.id}`, {
        nombre: 'Yoga suave',
      }).expect(200);
      expect(ids(nombre.body)).toEqual([bea.id, caro.id]);

      const vacio = await api('patch', `admin/servicios/${s.id}`, {
        profesionalIds: [],
      }).expect(200);
      expect(ids(vacio.body)).toEqual([]);
    });

    it('rechaza repetir el nombre o dejarlo en null', async () => {
      await crear();
      const s = await crear({ nombre: 'Stretching' });
      const patch = (body: Record<string, unknown>) =>
        api('patch', `admin/servicios/${s.id}`, body);

      await patch({ nombre: 'yoga' }).expect(409);
      await patch({ nombre: null }).expect(400);
      await patch({}).expect(200);
    });
  });

  describe('desactivar', () => {
    const fecha = (dias: number) => sumarDias(fechaLocal(new Date()), dias);

    /** Serie semanal de Yoga con una reserva en la primera clase. */
    async function escenario() {
      const ana = await profesional('Ana');
      const s = await crear({
        indicaciones: 'Traé tu mat',
        profesionalIds: [ana.id],
      });
      const creadas = await clases.crear({
        servicioId: s.id,
        profesionalId: ana.id,
        fecha: fecha(3),
        hora: '10:00',
        repetirSemanal: true,
      });
      await reservas.crear({
        claseId: creadas[0].id,
        nombre: 'Persona',
        apellido: 'Prueba',
        email: 'persona@test.com',
        telefono: '1122334455',
      });
      return { s, ana, creadas };
    }

    it('la clase toma la duración del servicio', async () => {
      const { creadas } = await escenario();
      expect(creadas[0].duracionMin).toBe(75);
    });

    it('el tipo solo cambia sin clases por venir, y frena la serie', async () => {
      const { s, creadas } = await escenario();
      const aTurno = () =>
        api('patch', `admin/servicios/${s.id}`, { tipo: 'TURNO' });

      const res = await aTurno().expect(409);
      expect(res.body.message).toContain(
        `las clases programadas de este servicio (${creadas.length})`,
      );

      for (const c of creadas) await reservas.cancelarClase(c.id);
      expect((await aTurno().expect(200)).body.tipo).toBe('TURNO');

      // Aunque falte generar semanas, ya no se crean clases.
      await ds.query(`UPDATE series_clase SET generada_hasta = NULL`);
      const repo = ds.getRepository(Clase);
      await repo.delete(creadas[creadas.length - 1].id);
      await clases.extenderSeries();
      expect(await repo.countBy({ estado: EstadoClase.ACTIVA })).toBe(0);
    });

    it('un turno reservado también frena el cambio de tipo', async () => {
      const ana = await profesional('Ana');
      const s = await crear({ tipo: 'TURNO', profesionalIds: [ana.id] });
      const turno = await reservas.agregarTurno({
        servicioId: s.id,
        profesionalId: ana.id,
        fecha: fecha(3),
        hora: '10:00',
        nombre: 'Persona',
        apellido: 'Prueba',
        email: 'persona@test.com',
        telefono: '1122334455',
      });
      const aClase = () =>
        api('patch', `admin/servicios/${s.id}`, { tipo: 'CLASE' });

      const res = await aClase().expect(409);
      expect(res.body.message).toContain('los turnos reservados');

      await reservas.cancelarAdmin(turno.id);
      expect((await aClase().expect(200)).body.tipo).toBe('CLASE');
    });

    it('informa qué sigue en pie', async () => {
      const { s, creadas } = await escenario();
      const res = await api('get', `admin/servicios/${s.id}/impacto`).expect(
        200,
      );
      expect(res.body).toEqual({
        clasesFuturas: creadas.length,
        reservasActivas: 1,
        ultimaClase: creadas[creadas.length - 1].fecha,
        seriesActivas: 1,
      });

      const otro = await crear({ nombre: 'Sin clases' });
      const vacio = await api('get', `admin/servicios/${otro.id}/impacto`);
      expect(vacio.body).toEqual({
        clasesFuturas: 0,
        reservasActivas: 0,
        ultimaClase: null,
        seriesActivas: 0,
      });
      await api('get', 'admin/servicios/999/impacto').expect(404);
    });

    it('mantiene clases y reservas, y frena las nuevas', async () => {
      const { s, ana, creadas } = await escenario();
      await api('patch', `admin/servicios/${s.id}`, { activo: false }).expect(
        200,
      );

      const repo = ds.getRepository(Clase);
      const activas = () => repo.countBy({ estado: EstadoClase.ACTIVA });
      expect(await activas()).toBe(creadas.length);

      // La reserva hecha antes se puede seguir confirmando.
      const { tokens } = notificador.ultimo();
      const r = await reservas.confirmar(tokens.confirmacion);
      expect(r).toMatchObject({
        estado: 'CONFIRMADA',
        indicaciones: 'Traé tu mat',
      });
      expect(await ds.getRepository(Reserva).count()).toBe(1);

      // Simula que pasó el tiempo: falta generar la última semana.
      const ultima = creadas[creadas.length - 1];
      await repo.delete(ultima.id);
      await ds.query(`UPDATE series_clase SET generada_hasta = $1`, [
        creadas[creadas.length - 2].fecha,
      ]);

      await clases.extenderSeries();
      expect(await activas()).toBe(creadas.length - 1);
      await expect(
        clases.crear({
          servicioId: s.id,
          profesionalId: ana.id,
          fecha: fecha(4),
          hora: '12:00',
        }),
      ).rejects.toThrow('inactivo');

      // Al reactivarlo, la serie retoma.
      await api('patch', `admin/servicios/${s.id}`, { activo: true }).expect(
        200,
      );
      await clases.extenderSeries();
      expect(await activas()).toBe(creadas.length);
    });
  });
});
