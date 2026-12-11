import { ConflictException, INestApplication } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { Categoria } from '../src/catalogo/entities/categoria.entity';
import {
  Servicio,
  TipoServicio,
} from '../src/catalogo/entities/servicio.entity';
import { Clase } from '../src/clases/entities/clase.entity';
import { ClientesService } from '../src/clientes/clientes.service';
import { fechaLocal } from '../src/common/fecha';
import { DashboardService } from '../src/dashboard/dashboard.service';
import { Profesional } from '../src/profesionales/entities/profesional.entity';
import { ReservasService } from '../src/reservas/reservas.service';
import { crearAppDePrueba, limpiar, NotificadorFalso } from './setup-int';

const HORA = 3_600_000;

describe('Panel: alumnos y dashboard (integración con Postgres)', () => {
  let app: INestApplication;
  let ds: DataSource;
  let notificador: NotificadorFalso;
  let reservas: ReservasService;
  let clientes: ClientesService;
  let dashboard: DashboardService;
  let servicioId: number;
  let profesionalId: number;

  const persona = (n: number, extra: Record<string, string> = {}) => ({
    nombre: `Persona${n}`,
    apellido: 'Prueba',
    email: `persona${n}@test.com`,
    telefono: '1122334455',
    ...extra,
  });

  const crearClase = (enHoras = 48, cupo = 6) =>
    ds.getRepository(Clase).save({
      servicioId,
      profesionalId,
      inicio: new Date(Date.now() + enHoras * HORA),
      duracionMin: 50,
      cupo,
    });

  beforeAll(async () => {
    ({ app, ds, notificador } = await crearAppDePrueba());
    reservas = app.get(ReservasService);
    clientes = app.get(ClientesService);
    dashboard = app.get(DashboardService);
  });

  afterAll(async () => {
    await app?.close();
  });

  beforeEach(async () => {
    await limpiar(ds);
    notificador.reset();
    const categoria = await ds
      .getRepository(Categoria)
      .save({ nombre: 'Pilates' });
    const servicio = await ds.getRepository(Servicio).save({
      categoriaId: categoria.id,
      nombre: 'Clase de Pilates',
      tipo: TipoServicio.CLASE,
      duracionMin: 50,
    });
    const profesional = await ds.getRepository(Profesional).save({
      nombre: 'Profe Prueba',
      servicios: [servicio],
    });
    servicioId = servicio.id;
    profesionalId = profesional.id;
  });

  /** 1 invitado (pendiente), 1 activo (confirmó) y 1 inactivo. */
  async function escenario() {
    const clase = await crearClase();
    await reservas.crear({ claseId: clase.id, ...persona(1) });
    await reservas.crear({ claseId: clase.id, ...persona(2) });
    await reservas.confirmar(notificador.ultimo().tokens.confirmacion);
    const baja = await clientes.crear(persona(3, { nombre: 'Zoe' }));
    await clientes.actualizar(baja.id, { activo: false });
    return clase;
  }

  describe('alumnos', () => {
    it('calcula el estado y cuenta por pestaña', async () => {
      const clase = await escenario();
      const { items, totales } = await clientes.listar({});

      expect(totales).toEqual({
        todos: 3,
        activos: 1,
        invitados: 1,
        inactivos: 1,
      });
      const porEmail = Object.fromEntries(items.map((c) => [c.email, c]));
      expect(porEmail['persona1@test.com'].estado).toBe('INVITADO');
      expect(porEmail['persona2@test.com'].estado).toBe('ACTIVO');
      expect(porEmail['persona3@test.com'].estado).toBe('INACTIVO');
      expect(porEmail['persona2@test.com'].proximaClase).toMatchObject({
        servicio: 'Clase de Pilates',
        fecha: fechaLocal(clase.inicio),
      });
      expect(porEmail['persona3@test.com'].proximaClase).toBeNull();
    });

    it('filtra por pestaña y busca por nombre o correo (sin comodines)', async () => {
      await escenario();

      const activos = await clientes.listar({ estado: 'activos' });
      expect(activos.items.map((c) => c.email)).toEqual(['persona2@test.com']);

      const zoe = await clientes.listar({ q: 'zoe prue' });
      expect(zoe.items.map((c) => c.email)).toEqual(['persona3@test.com']);
      expect(zoe.totales.todos).toBe(1);

      expect((await clientes.listar({ q: '%' })).items).toHaveLength(0);
      expect((await clientes.listar({ q: 'PERSONA1@' })).items).toHaveLength(1);
    });

    it('la ficha trae el historial de reservas', async () => {
      await escenario();
      const [p2] = (await clientes.listar({ q: 'persona2' })).items;
      const ficha = await clientes.ficha(p2.id);
      expect(ficha.reservas).toHaveLength(1);
      expect(ficha.reservas[0]).toMatchObject({
        estado: 'CONFIRMADA',
        servicio: 'Clase de Pilates',
        profesional: 'Profe Prueba',
      });
    });

    it('no permite dos alumnos con el mismo correo', async () => {
      await clientes.crear(persona(1));
      await expect(
        clientes.crear(persona(1, { email: 'PERSONA1@test.com ' })),
      ).rejects.toBeInstanceOf(ConflictException);
    });
  });

  describe('dashboard', () => {
    it('resume pendientes, alumnos y ocupación', async () => {
      const clase = await escenario();
      const d = await dashboard.resumen();

      expect(d.sinConfirmar).toBe(1);
      expect(d.pendientes).toHaveLength(1);
      expect(d.pendientes[0].cliente.email).toBe('persona1@test.com');
      expect(d.alumnosActivos).toBe(1);
      expect(d.alumnosNuevosMes).toBe(1);

      // La clase está en 48 h: cuenta para hoy/la semana solo si cae ahí.
      const fecha = fechaLocal(clase.inicio);
      if (fecha === d.fecha) {
        expect(d.clasesHoy.map((c) => c.id)).toContain(clase.id);
      } else {
        expect(d.clasesHoy.map((c) => c.id)).not.toContain(clase.id);
      }
    });

    it('no cuenta las pendientes vencidas', async () => {
      const clase = await crearClase();
      await reservas.crear({ claseId: clase.id, ...persona(1) });
      await ds.query(
        `UPDATE reservas SET vence_en = now() - interval '1 minute'`,
      );

      const d = await dashboard.resumen();
      expect(d.sinConfirmar).toBe(0);
      expect(d.pendientes).toHaveLength(0);
    });

    it('ocupación semanal: null si no hay clases', async () => {
      const d = await dashboard.resumen();
      expect(d.ocupacionSemanal).toBeNull();
      expect(d.reservasHoy).toBe(0);
    });
  });
});
