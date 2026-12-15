import { INestApplication } from '@nestjs/common';
import * as request from 'supertest';
import { DataSource } from 'typeorm';
import { AgendaService } from '../src/agenda/agenda.service';
import { Categoria } from '../src/catalogo/entities/categoria.entity';
import {
  Servicio,
  TipoServicio,
} from '../src/catalogo/entities/servicio.entity';
import { ClasesService } from '../src/clases/clases.service';
import { fechaLocal, sumarDias } from '../src/common/fecha';
import { Profesional } from '../src/profesionales/entities/profesional.entity';
import { Reserva } from '../src/reservas/entities/reserva.entity';
import { ReservasService } from '../src/reservas/reservas.service';
import { crearAppDePrueba, limpiar, NotificadorFalso } from './setup-int';

describe('Turnos (integración con Postgres)', () => {
  let app: INestApplication;
  let ds: DataSource;
  let notificador: NotificadorFalso;
  let agenda: AgendaService;
  let reservas: ReservasService;
  let clases: ClasesService;
  let masaje: Servicio;
  let paula: Profesional;
  let camila: Profesional;

  const HOY = () => fechaLocal(new Date());
  /** Un día cualquiera lejos de la anticipación mínima. */
  const DIA = () => sumarDias(HOY(), 3);

  const persona = (n: number) => ({
    nombre: `Persona${n}`,
    apellido: 'Prueba',
    email: `persona${n}@test.com`,
    telefono: '1122334455',
  });
  const reservar = (
    n: number,
    hora: string,
    profesionalId?: number,
    fecha = DIA(),
  ) =>
    reservas.crearTurno({
      ...persona(n),
      servicioId: masaje.id,
      profesionalId,
      fecha,
      hora,
    });

  /** "09:00", "09:30"… de una profesional en un día. */
  const libres = async (profesionalId: number, fecha = DIA()) => {
    const r = await agenda.disponibles({
      servicioId: masaje.id,
      profesionalId,
      desde: fecha,
      hasta: fecha,
    });
    return r.dias[0].horarios.map((h) => h.hora);
  };

  const todosLosDias = (desde: string, hasta: string) =>
    [1, 2, 3, 4, 5, 6, 7].map((diaSemana) => ({ diaSemana, desde, hasta }));

  beforeAll(async () => {
    ({ app, ds, notificador } = await crearAppDePrueba());
    agenda = app.get(AgendaService);
    reservas = app.get(ReservasService);
    clases = app.get(ClasesService);
  });

  afterAll(async () => {
    await app?.close();
  });

  beforeEach(async () => {
    await limpiar(ds);
    notificador.reset();
    const categoria = await ds.getRepository(Categoria).save({ nombre: 'Spa' });
    masaje = await ds.getRepository(Servicio).save({
      categoriaId: categoria.id,
      nombre: 'Masaje relajante',
      tipo: TipoServicio.TURNO,
      duracionMin: 60,
    });
    const profesionales = ds.getRepository(Profesional);
    paula = await profesionales.save({ nombre: 'Paula', servicios: [masaje] });
    camila = await profesionales.save({
      nombre: 'Camila',
      servicios: [masaje],
    });
    await agenda.guardarHorarios(paula.id, todosLosDias('09:00', '12:00'));
    await agenda.guardarHorarios(camila.id, todosLosDias('10:00', '12:00'));
  });

  describe('horarios libres', () => {
    it('junta a las profesionales y cubre 30 días desde hoy', async () => {
      const r = await agenda.disponibles({ servicioId: masaje.id });
      expect(r.profesionales.map((p) => p.nombre)).toEqual(['Paula', 'Camila']);
      expect(r.dias).toHaveLength(31);
      expect(r.dias[0].fecha).toBe(HOY());

      const dia = r.dias.find((d) => d.fecha === DIA())!;
      expect(dia.horarios.map((h) => h.hora)).toEqual([
        '09:00',
        '09:30',
        '10:00',
        '10:30',
        '11:00',
      ]);
      expect(dia.horarios[0].profesionalIds).toEqual([paula.id]);
      expect(dia.horarios[2].profesionalIds).toEqual([paula.id, camila.id]);
    });

    it('no ofrece inactivas, ocultas ni quienes no hacen el servicio', async () => {
      const repo = ds.getRepository(Profesional);
      await repo.update(paula.id, { activo: false });
      await repo.update(camila.id, { mostrarEnSitio: false });
      await repo.save({ nombre: 'Otra' });
      const r = await agenda.disponibles({ servicioId: masaje.id });
      expect(r.profesionales).toEqual([]);
      expect(r.dias.every((d) => d.horarios.length === 0)).toBe(true);
    });

    it('descuenta turnos con su margen, clases y bloqueos', async () => {
      await ds.getRepository(Servicio).update(masaje.id, { margenMin: 15 });
      await reservar(1, '09:00', paula.id);
      // 09:00–10:00 más 15 min: el siguiente posible es 10:30.
      expect(await libres(paula.id)).toEqual(['10:30', '11:00']);

      // El margen queda fijo en la reserva aunque cambie el servicio.
      await ds.getRepository(Servicio).update(masaje.id, { margenMin: 0 });
      expect(await libres(paula.id)).toEqual(['10:30', '11:00']);

      await agenda.crearBloqueo({
        profesionalId: paula.id,
        desde: DIA(),
        hasta: DIA(),
        horaDesde: '11:30',
        horaHasta: '13:00',
      });
      expect(await libres(paula.id)).toEqual(['10:30']);
      expect(await libres(camila.id)).toHaveLength(3);

      await agenda.crearBloqueo({ desde: DIA(), hasta: DIA() });
      expect(await libres(camila.id)).toEqual([]);
    });

    it('respeta la anticipación mínima del servicio', async () => {
      await ds
        .getRepository(Servicio)
        .update(masaje.id, { anticipacionMinHoras: 24 * 5 });
      expect(await libres(paula.id)).toEqual([]);
      await expect(reservar(1, '09:00')).rejects.toThrow('ya no está');
    });

    it('por HTTP es público, y un servicio CLASE da 404', async () => {
      const http = request(app.getHttpServer());
      const res = await http
        .get('/api/public/turnos')
        .query({ servicioId: masaje.id, desde: DIA(), hasta: DIA() })
        .expect(200);
      expect(res.body.dias).toHaveLength(1);
      await ds
        .getRepository(Servicio)
        .update(masaje.id, { tipo: TipoServicio.CLASE });
      await http
        .get('/api/public/turnos')
        .query({ servicioId: masaje.id })
        .expect(404);
      await http.get('/api/admin/bloqueos').expect(401);
    });
  });

  describe('reservar', () => {
    it('queda pendiente, avisa y se confirma como una clase', async () => {
      const r = await reservar(1, '09:30', paula.id);
      expect(r).toMatchObject({
        estado: 'PENDIENTE',
        servicio: 'Masaje relajante',
        profesional: 'Paula',
        fecha: DIA(),
        hora: '09:30',
        horaFin: '10:30',
      });
      const c = await reservas.confirmar(
        notificador.ultimo().tokens.confirmacion,
      );
      expect(c.estado).toBe('CONFIRMADA');
      expect(await libres(paula.id)).toEqual(['10:30', '11:00']);

      await reservas.cancelar(notificador.ultimo().tokens.cancelacion);
      expect(await libres(paula.id)).toHaveLength(5);
    });

    it('sin preferencia atiende quien tiene menos turnos ese día', async () => {
      await reservar(1, '09:00', paula.id);
      expect((await reservar(2, '11:00')).profesional).toBe('Camila');
      // Empatan 1 a 1: decide el orden del panel.
      expect((await reservar(3, '10:00')).profesional).toBe('Paula');
    });

    it('carrera por el mismo horario: entra una sola reserva', async () => {
      const r = await Promise.allSettled(
        [1, 2, 3, 4, 5].map((n) => reservar(n, '09:00', paula.id)),
      );
      expect(r.filter((x) => x.status === 'fulfilled')).toHaveLength(1);
      expect(await ds.getRepository(Reserva).count()).toBe(1);
    });

    it('carrera sin preferencia: una por cada profesional libre', async () => {
      const r = await Promise.allSettled(
        [1, 2, 3, 4].map((n) => reservar(n, '10:00')),
      );
      const ok = r.flatMap((x) => (x.status === 'fulfilled' ? [x.value] : []));
      expect(ok.map((x) => x.profesional).sort()).toEqual(['Camila', 'Paula']);
    });

    it('una pendiente vencida libera el horario', async () => {
      await reservar(1, '09:00', paula.id);
      await ds.query(
        `UPDATE reservas SET vence_en = now() - interval '1 minute'`,
      );
      await expect(reservar(2, '09:00', paula.id)).resolves.toBeDefined();
    });

    it('rechaza horarios inventados, fechas lejanas y reservas dobles', async () => {
      await expect(reservar(1, '09:15')).rejects.toThrow('ya no está');
      await expect(
        reservar(1, '09:00', undefined, sumarDias(HOY(), 31)),
      ).rejects.toThrow('esa fecha');
      await reservar(1, '10:00', paula.id);
      await expect(reservar(1, '10:30', camila.id)).rejects.toThrow(
        'ese email en ese horario',
      );
    });
  });

  describe('clases y turnos comparten la agenda', () => {
    const crearClase = async (hora: string) => {
      const yoga = await ds.getRepository(Servicio).save({
        categoriaId: masaje.categoriaId,
        nombre: 'Yoga',
        tipo: TipoServicio.CLASE,
        duracionMin: 60,
      });
      await ds.query(
        `INSERT INTO profesional_servicios (profesional_id, servicio_id) VALUES ($1, $2)`,
        [paula.id, yoga.id],
      );
      return clases.crear({
        servicioId: yoga.id,
        profesionalId: paula.id,
        fecha: DIA(),
        hora,
      });
    };

    it('una clase ocupa el horario de los turnos', async () => {
      await crearClase('10:00');
      expect(await libres(paula.id)).toEqual(['09:00', '11:00']);
    });

    it('no se puede crear una clase sobre un turno', async () => {
      await reservar(1, '10:00', paula.id);
      await expect(crearClase('10:30')).rejects.toThrow('un turno en ese');
    });

    it('clase y turno a la vez: gana uno solo', async () => {
      const r = await Promise.allSettled([
        crearClase('10:00'),
        reservar(1, '10:00', paula.id),
      ]);
      expect(r.filter((x) => x.status === 'fulfilled')).toHaveLength(1);
    });
  });

  describe('horarios y bloqueos', () => {
    it('reemplaza la semana y valida las franjas', async () => {
      const martes = { diaSemana: 2, desde: '15:00', hasta: '19:00' };
      const manana = { diaSemana: 2, desde: '09:00', hasta: '13:00' };
      expect(await agenda.guardarHorarios(paula.id, [martes, manana])).toEqual([
        manana,
        martes,
      ]);
      await expect(
        agenda.guardarHorarios(paula.id, [
          manana,
          { ...martes, desde: '12:00' },
        ]),
      ).rejects.toThrow('se superponen');
      await expect(
        agenda.guardarHorarios(paula.id, [{ ...martes, hasta: '15:00' }]),
      ).rejects.toThrow('después de empezar');
      expect(await agenda.horarios(paula.id)).toHaveLength(2);
      expect(await agenda.guardarHorarios(paula.id, [])).toEqual([]);
    });

    it('un bloqueo avisa lo ya reservado y no lo cancela', async () => {
      await reservar(1, '10:00', paula.id);
      const b = await agenda.crearBloqueo({
        profesionalId: paula.id,
        desde: DIA(),
        hasta: sumarDias(DIA(), 7),
        motivo: 'Vacaciones',
      });
      expect(b).toMatchObject({
        profesional: { nombre: 'Paula' },
        motivo: 'Vacaciones',
        afectados: { turnos: 1, clases: 0 },
      });
      expect((await ds.getRepository(Reserva).find())[0].estado).toBe(
        'PENDIENTE',
      );
      expect(await agenda.bloqueos({})).toHaveLength(1);
      expect(await agenda.bloqueos({ profesionalId: camila.id })).toEqual([]);
      await agenda.borrarBloqueo(b.id);
      expect(await agenda.bloqueos({})).toEqual([]);
    });

    it('rechaza períodos inválidos', async () => {
      const base = { desde: DIA(), hasta: DIA() };
      const casos = [
        { desde: DIA(), hasta: HOY() },
        { desde: '2020-01-01', hasta: '2020-01-02' },
        { ...base, horaDesde: '10:00' },
        { ...base, horaDesde: '10:00', horaHasta: '09:00' },
        {
          desde: HOY(),
          hasta: DIA(),
          horaDesde: '10:00',
          horaHasta: '11:00',
        },
      ];
      for (const c of casos) {
        await expect(agenda.crearBloqueo(c)).rejects.toThrow();
      }
      expect(await agenda.bloqueos({})).toEqual([]);
    });
  });
});
