import {
  ConflictException,
  GoneException,
  INestApplication,
  NotFoundException,
} from '@nestjs/common';
import { DataSource } from 'typeorm';
import { Categoria } from '../src/catalogo/entities/categoria.entity';
import {
  Servicio,
  TipoServicio,
} from '../src/catalogo/entities/servicio.entity';
import { ClasesService } from '../src/clases/clases.service';
import { Clase, EstadoClase } from '../src/clases/entities/clase.entity';
import { Profesional } from '../src/profesionales/entities/profesional.entity';
import {
  EstadoReserva,
  Reserva,
} from '../src/reservas/entities/reserva.entity';
import { ReservasService } from '../src/reservas/reservas.service';
import { crearAppDePrueba, limpiar, NotificadorFalso } from './setup-int';

const HORA = 3_600_000;

describe('Reservas (integración con Postgres)', () => {
  let app: INestApplication;
  let ds: DataSource;
  let notificador: NotificadorFalso;
  let reservas: ReservasService;
  let clases: ClasesService;
  let servicioId: number;
  let profesionalId: number;

  const persona = (n: number) => ({
    nombre: `Persona${n}`,
    apellido: 'Prueba',
    email: `persona${n}@test.com`,
    telefono: '1122334455',
  });

  async function crearClase(opts: { cupo?: number; enHoras?: number } = {}) {
    return ds.getRepository(Clase).save({
      servicioId,
      profesionalId,
      inicio: new Date(Date.now() + (opts.enHoras ?? 48) * HORA),
      duracionMin: 50,
      cupo: opts.cupo ?? 6,
    });
  }

  const ocupados = async (claseId: number) =>
    (await clases.contarOcupados(ds.manager, [claseId])).get(claseId) ?? 0;

  const estado = async (email: string) =>
    (
      await ds.getRepository(Reserva).findOneOrFail({
        where: { cliente: { email } },
        relations: { cliente: true },
        order: { createdAt: 'DESC' },
      })
    ).estado;

  beforeAll(async () => {
    ({ app, ds, notificador } = await crearAppDePrueba());
    reservas = app.get(ReservasService);
    clases = app.get(ClasesService);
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

  describe('crear', () => {
    it('queda PENDIENTE, vence 12 h antes y ocupa lugar', async () => {
      const clase = await crearClase();
      const r = await reservas.crear({ claseId: clase.id, ...persona(1) });

      expect(r.estado).toBe(EstadoReserva.PENDIENTE);
      expect(r.email).toBe('persona1@test.com');
      expect(new Date(r.venceEn).getTime()).toBe(
        clase.inicio.getTime() - 12 * HORA,
      );
      expect(await ocupados(clase.id)).toBe(1);
      expect(notificador.creadas).toHaveLength(1);
      expect(r).not.toHaveProperty('tokens');
    });

    it('reserva de último momento: 1 h para confirmar', async () => {
      const clase = await crearClase({ enHoras: 5 });
      const antes = Date.now();
      const r = await reservas.crear({ claseId: clase.id, ...persona(1) });
      const vence = new Date(r.venceEn).getTime();

      expect(vence).toBeGreaterThanOrEqual(antes + HORA);
      expect(vence).toBeLessThan(clase.inicio.getTime());
    });

    it('el mismo email no puede reservar dos veces la misma clase', async () => {
      const clase = await crearClase();
      await reservas.crear({ claseId: clase.id, ...persona(1) });
      await expect(
        reservas.crear({
          claseId: clase.id,
          ...persona(1),
          email: 'PERSONA1@test.com',
        }),
      ).rejects.toBeInstanceOf(ConflictException);
    });

    it('no pisa los datos de un cliente existente', async () => {
      const c1 = await crearClase();
      const c2 = await crearClase({ enHoras: 72 });
      await reservas.crear({ claseId: c1.id, ...persona(1) });
      await reservas.crear({
        claseId: c2.id,
        ...persona(1),
        nombre: 'Impostor',
      });
      const [cliente] = await ds.query(
        `SELECT nombre FROM clientes WHERE email = 'persona1@test.com'`,
      );
      expect(cliente.nombre).toBe('Persona1');
    });

    it('rechaza clases canceladas', async () => {
      const clase = await crearClase();
      await ds
        .getRepository(Clase)
        .update(clase.id, { estado: EstadoClase.CANCELADA });
      await expect(
        reservas.crear({ claseId: clase.id, ...persona(1) }),
      ).rejects.toThrow('La clase fue cancelada');
    });
  });

  describe('cupo', () => {
    it('carrera por el último lugar: entra una sola reserva', async () => {
      const clase = await crearClase({ cupo: 1 });

      const resultados = await Promise.allSettled(
        [1, 2, 3, 4, 5].map((n) =>
          reservas.crear({ claseId: clase.id, ...persona(n) }),
        ),
      );

      const ok = resultados.filter((r) => r.status === 'fulfilled');
      const rechazadas = resultados.filter(
        (r): r is PromiseRejectedResult => r.status === 'rejected',
      );
      expect(ok).toHaveLength(1);
      expect(rechazadas).toHaveLength(4);
      for (const r of rechazadas) {
        expect(r.reason.message).toBe('La clase está completa');
      }
      expect(await ocupados(clase.id)).toBe(1);
    });

    it('una pendiente vencida libera el lugar', async () => {
      const clase = await crearClase({ cupo: 1 });
      await reservas.crear({ claseId: clase.id, ...persona(1) });
      const tokenVencido = notificador.ultimo().tokens.confirmacion;
      await ds.query(
        `UPDATE reservas SET vence_en = now() - interval '1 second'`,
      );

      await reservas.crear({ claseId: clase.id, ...persona(2) });

      expect(await estado('persona1@test.com')).toBe(EstadoReserva.VENCIDA);
      await expect(reservas.confirmar(tokenVencido)).rejects.toBeInstanceOf(
        GoneException,
      );
    });
  });

  describe('confirmar', () => {
    it('confirma con el token y es idempotente', async () => {
      const clase = await crearClase();
      await reservas.crear({ claseId: clase.id, ...persona(1) });
      const { confirmacion } = notificador.ultimo().tokens;

      const d1 = await reservas.confirmar(confirmacion);
      const d2 = await reservas.confirmar(confirmacion);

      expect(d1.estado).toBe(EstadoReserva.CONFIRMADA);
      expect(d2.estado).toBe(EstadoReserva.CONFIRMADA);
      expect(d1.cliente.nombre).toBe('Persona1');
      expect(d1.servicio).toBe('Clase de Pilates');
    });

    it('token inválido: 404', async () => {
      await expect(
        reservas.confirmar('token-que-no-existe-0000000000'),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('el token de cancelación no sirve para confirmar', async () => {
      const clase = await crearClase();
      await reservas.crear({ claseId: clase.id, ...persona(1) });
      await expect(
        reservas.confirmar(notificador.ultimo().tokens.cancelacion),
      ).rejects.toBeInstanceOf(NotFoundException);
    });
  });

  describe('cancelar', () => {
    it('cancela y libera el lugar', async () => {
      const clase = await crearClase();
      await reservas.crear({ claseId: clase.id, ...persona(1) });

      const d = await reservas.cancelar(
        notificador.ultimo().tokens.cancelacion,
      );

      expect(d.estado).toBe(EstadoReserva.CANCELADA);
      expect(await ocupados(clase.id)).toBe(0);
    });

    it('no permite cancelar con menos de 3 h de anticipación', async () => {
      const clase = await crearClase({ enHoras: 2 });
      await reservas.crear({ claseId: clase.id, ...persona(1) });
      await reservas.confirmar(notificador.ultimo().tokens.confirmacion);

      await expect(
        reservas.cancelar(notificador.ultimo().tokens.cancelacion),
      ).rejects.toThrow(/hasta 3 h antes/);
    });
  });

  describe('vencimiento automático', () => {
    it('marca VENCIDA solo las pendientes cuyo plazo pasó', async () => {
      const clase = await crearClase();
      await reservas.crear({ claseId: clase.id, ...persona(1) });
      await reservas.crear({ claseId: clase.id, ...persona(2) });
      await ds
        .getRepository(Reserva)
        .createQueryBuilder()
        .update()
        .set({ venceEn: new Date(Date.now() - 1000) })
        .where(
          `cliente_id = (SELECT id FROM clientes WHERE email = 'persona1@test.com')`,
        )
        .execute();

      expect(await reservas.vencerPendientes()).toBe(1);
      expect(await estado('persona1@test.com')).toBe(EstadoReserva.VENCIDA);
      expect(await estado('persona2@test.com')).toBe(EstadoReserva.PENDIENTE);
    });
  });

  describe('admin', () => {
    it('confirma a mano y reenvía con tokens nuevos', async () => {
      const clase = await crearClase();
      await reservas.crear({ claseId: clase.id, ...persona(1) });
      const viejo = notificador.ultimo().tokens.confirmacion;
      const [pendiente] = await reservas.listar({
        estado: EstadoReserva.PENDIENTE,
      });

      await reservas.reenviar(pendiente.id);
      const nuevo = notificador.ultimo().tokens.confirmacion;
      expect(nuevo).not.toBe(viejo);
      await expect(reservas.confirmar(viejo)).rejects.toBeInstanceOf(
        NotFoundException,
      );

      const r = await reservas.confirmarAdmin(pendiente.id);
      expect(r.estado).toBe(EstadoReserva.CONFIRMADA);
      expect(r.confirmadaPor).toBe('ADMIN');
    });

    it('agregar alumno lo deja confirmado y respeta el cupo', async () => {
      const clase = await crearClase({ cupo: 1 });
      const r = await reservas.agregarAlumno(clase.id, persona(1));

      expect(r.estado).toBe(EstadoReserva.CONFIRMADA);
      expect(notificador.creadas).toHaveLength(0);
      await expect(
        reservas.agregarAlumno(clase.id, persona(2)),
      ).rejects.toThrow('La clase está completa');
    });

    it('cancelar la clase cancela sus reservas y avisa', async () => {
      const clase = await crearClase();
      await reservas.crear({ claseId: clase.id, ...persona(1) });
      await reservas.agregarAlumno(clase.id, persona(2));

      const res = await reservas.cancelarClase(clase.id);

      expect(res.reservasCanceladas).toBe(2);
      expect(notificador.canceladas[0]).toHaveLength(2);
      expect(await estado('persona1@test.com')).toBe(EstadoReserva.CANCELADA);
      const c = await ds.getRepository(Clase).findOneByOrFail({ id: clase.id });
      expect(c.estado).toBe(EstadoClase.CANCELADA);
      await expect(
        reservas.crear({ claseId: clase.id, ...persona(3) }),
      ).rejects.toBeInstanceOf(ConflictException);
    });
  });
});
