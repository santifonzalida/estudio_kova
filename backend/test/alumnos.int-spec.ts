import { INestApplication } from '@nestjs/common';
import { DataSource, In, IsNull } from 'typeorm';
import { AlumnosService } from '../src/alumnos/alumnos.service';
import { Categoria } from '../src/catalogo/entities/categoria.entity';
import {
  Servicio,
  TipoServicio,
} from '../src/catalogo/entities/servicio.entity';
import { ClasesService } from '../src/clases/clases.service';
import { Clase } from '../src/clases/entities/clase.entity';
import { SerieClase } from '../src/clases/entities/serie-clase.entity';
import {
  diaSemana,
  fechaLocal,
  horaLocal,
  sumarDias,
} from '../src/common/fecha';
import { Profesional } from '../src/profesionales/entities/profesional.entity';
import {
  EstadoReserva,
  Reserva,
} from '../src/reservas/entities/reserva.entity';
import { ReservasService } from '../src/reservas/reservas.service';
import { CuotasService } from '../src/alumnos/cuotas.service';
import { periodoDe, periodoSiguiente } from '../src/alumnos/cuotas.util';
import { Cuota, MedioPago } from '../src/alumnos/entities/cuota.entity';
import { SeriesService } from '../src/alumnos/series.service';
import { PlanPilates } from '../src/catalogo/entities/plan-pilates.entity';
import { User } from '../src/users/entities/user.entity';
import { UsersService } from '../src/users/users.service';
import { crearAppDePrueba, limpiar, NotificadorFalso } from './setup-int';

const TZ = 'America/Argentina/Buenos_Aires';

describe('Alumnos de Pilates (integración con Postgres)', () => {
  let app: INestApplication;
  let ds: DataSource;
  let alumnos: AlumnosService;
  let clases: ClasesService;
  let reservas: ReservasService;
  let series: SeriesService;
  let cuotas: CuotasService;
  let notificador: NotificadorFalso;
  let servicioId: number;
  let profesionalId: number;

  const hoy = () => fechaLocal(new Date(), TZ);
  const persona = (n: number) => ({
    nombre: `Alumna${n}`,
    apellido: 'Prueba',
    email: `alumna${n}@test.com`,
    telefono: '1122334455',
  });

  /** Serie semanal que empieza dentro de `dias` días, a la hora dada. */
  async function serie(opts: { dias?: number; hora?: string; cupo?: number }) {
    const [primera] = await clases.crear({
      servicioId,
      profesionalId,
      fecha: sumarDias(hoy(), opts.dias ?? 1),
      hora: opts.hora ?? '18:00',
      cupo: opts.cupo ?? 6,
      repetirSemanal: true,
    });
    return primera.serieId!;
  }

  const clasesDe = (serieId: number) =>
    ds
      .getRepository(Clase)
      .find({ where: { serieId }, order: { inicio: 'ASC' } });

  const fijas = (inscripcionId: string, estado = EstadoReserva.CONFIRMADA) =>
    ds.getRepository(Reserva).find({
      where: { inscripcionId, estado },
      order: { inicio: 'ASC' },
    });

  beforeAll(async () => {
    ({ app, ds, notificador } = await crearAppDePrueba());
    series = app.get(SeriesService);
    cuotas = app.get(CuotasService);
    alumnos = app.get(AlumnosService);
    clases = app.get(ClasesService);
    reservas = app.get(ReservasService);
  });

  afterAll(async () => {
    await app?.close();
  });

  beforeEach(async () => {
    await limpiar(ds);
    notificador.reset();
    const categoria = await ds
      .getRepository(Categoria)
      .save({ nombre: 'Pilates', permiteClases: true });
    const servicio = await ds.getRepository(Servicio).save({
      categoriaId: categoria.id,
      nombre: 'Clase de Pilates',
      tipo: TipoServicio.CLASE,
      duracionMin: 50,
    });
    const profesional = await ds.getRepository(Profesional).save({
      nombre: 'Lucía',
      servicios: [servicio],
    });
    servicioId = servicio.id;
    profesionalId = profesional.id;
  });

  it('inscribe con un horario fijo: tiene lugar en todas las clases de la serie', async () => {
    const lunes = await serie({ hora: '18:00' });
    const { alumno, sinLugar } = await alumnos.crear({
      ...persona(1),
      email: ' Alumna1@Test.com ',
      clasesSemanales: 1,
      serieIds: [lunes],
    });

    expect(sinLugar).toEqual([]);
    expect(alumno).toMatchObject({
      cliente: { email: 'alumna1@test.com', nombre: 'Alumna1' },
      plan: { clasesSemanales: 1 },
      desde: hoy(),
      hasta: null,
      horarios: [
        { serieId: lunes, hora: '18:00', profesional: { nombre: 'Lucía' } },
      ],
    });
    const deLaSerie = await clasesDe(lunes);
    const suyas = await fijas(alumno.id);
    expect(suyas.map((r) => r.claseId)).toEqual(deLaSerie.map((c) => c.id));
    expect(suyas[0]).toMatchObject({
      confirmadaPor: 'ADMIN',
      primeraVez: false,
    });

    const detalle = await clases.detalle(deLaSerie[0].id);
    expect(detalle).toMatchObject({ ocupados: 1, confirmados: 1 });
    expect(detalle.reservas[0].fija).toBe(true);

    expect(await alumnos.horarios()).toMatchObject([
      { serieId: lunes, inscriptos: 1, cupo: 6 },
    ]);
    expect(await alumnos.listar()).toHaveLength(1);
  });

  it('valida el plan, los horarios y que no esté inscripta dos veces', async () => {
    const a = await serie({ hora: '18:00' });
    const b = await serie({ hora: '19:00' });

    await expect(
      alumnos.crear({ ...persona(1), clasesSemanales: 2, serieIds: [a] }),
    ).rejects.toMatchObject({ status: 400 });
    await expect(
      alumnos.crear({ ...persona(1), clasesSemanales: 5, serieIds: [a] }),
    ).rejects.toMatchObject({ status: 400 });
    await expect(
      alumnos.crear({ ...persona(1), clasesSemanales: 1, serieIds: [9999] }),
    ).rejects.toMatchObject({ status: 400 });
    await ds.getRepository(SerieClase).update(b, { activa: false });
    await expect(
      alumnos.crear({ ...persona(1), clasesSemanales: 1, serieIds: [b] }),
    ).rejects.toMatchObject({ status: 400 });

    await alumnos.crear({ ...persona(1), clasesSemanales: 1, serieIds: [a] });
    await expect(
      alumnos.crear({ ...persona(1), clasesSemanales: 1, serieIds: [a] }),
    ).rejects.toMatchObject({ status: 409 });
    // Nada de lo que falló dejó rastro.
    expect(await ds.getRepository(Reserva).count()).toBe(
      (await clasesDe(a)).length,
    );
  });

  it('usa a la persona que ya había reservado y no le duplica la clase', async () => {
    const a = await serie({});
    const [primera] = await clasesDe(a);
    await reservas.agregarAlumno(primera.id, {
      ...persona(1),
      nombre: 'Viejo',
    });

    const { alumno } = await alumnos.crear({
      ...persona(1),
      clasesSemanales: 1,
      serieIds: [a],
    });
    expect(alumno.cliente.nombre).toBe('Alumna1');
    expect((await clases.detalle(primera.id)).ocupados).toBe(1);
    // En la primera ya tenía lugar (reserva suelta): la fija empieza después.
    expect((await fijas(alumno.id))[0].claseId).not.toBe(primera.id);
  });

  it('respeta el cupo: de la serie para los fijos y de cada clase', async () => {
    const a = await serie({ cupo: 2 });
    await alumnos.crear({ ...persona(1), clasesSemanales: 1, serieIds: [a] });
    // Una clase puntual queda llena con una reserva suelta.
    const [, segunda] = await clasesDe(a);
    await reservas.agregarAlumno(segunda.id, persona(9));

    const { alumno, sinLugar } = await alumnos.crear({
      ...persona(2),
      clasesSemanales: 1,
      serieIds: [a],
    });
    expect(sinLugar).toEqual([
      { fecha: fechaLocal(segunda.inicio, TZ), hora: '18:00' },
    ]);
    expect((await fijas(alumno.id)).map((r) => r.claseId)).not.toContain(
      segunda.id,
    );

    await expect(
      alumnos.crear({ ...persona(3), clasesSemanales: 1, serieIds: [a] }),
    ).rejects.toMatchObject({
      status: 409,
      message: expect.stringContaining('completo'),
    });
  });

  it('las clases nuevas de la serie traen la reserva de sus alumnos', async () => {
    const a = await serie({});
    const { alumno } = await alumnos.crear({
      ...persona(1),
      clasesSemanales: 1,
      serieIds: [a],
    });
    const todas = await clasesDe(a);
    // Faltó a la primera: no se la vuelve a crear.
    const primera = (await fijas(alumno.id))[0];
    await reservas.cancelarAdmin(primera.id);

    // Simula que la última clase todavía no se había generado.
    const ultima = todas[todas.length - 1];
    await ds.getRepository(Reserva).delete({ claseId: ultima.id });
    await ds.getRepository(Clase).delete(ultima.id);
    await ds.getRepository(SerieClase).update(a, {
      generadaHasta: sumarDias(fechaLocal(ultima.inicio, TZ), -1),
    });

    await clases.extenderSeries();
    const despues = await clasesDe(a);
    expect(despues).toHaveLength(todas.length);
    const suyas = await fijas(alumno.id);
    expect(suyas.map((r) => r.claseId)).toEqual(
      despues.slice(1).map((c) => c.id),
    );
  });

  it('cambia el plan y los horarios, y da de baja', async () => {
    const a = await serie({ dias: 1, hora: '18:00' });
    const b = await serie({ dias: 3, hora: '10:00' });
    const c = await serie({ dias: 3, hora: '11:00' });
    const { alumno } = await alumnos.crear({
      ...persona(1),
      clasesSemanales: 1,
      serieIds: [a],
    });

    // Sin la cantidad justa de horarios, no.
    await expect(
      alumnos.editar(alumno.id, { clasesSemanales: 2 }),
    ).rejects.toMatchObject({ status: 400 });

    const r = await alumnos.editar(alumno.id, {
      clasesSemanales: 2,
      serieIds: [b, c],
      telefono: ' 1199998888 ',
    });
    expect(r.alumno).toMatchObject({
      plan: { clasesSemanales: 2 },
      cliente: { telefono: '1199998888' },
    });
    expect(r.alumno.horarios.map((h) => h.serieId)).toEqual([b, c]);
    const activas = await fijas(alumno.id);
    const deBC = (
      await ds.getRepository(Clase).find({
        where: { serieId: In([b, c]) },
      })
    ).map((x) => x.id);
    expect(activas.map((x) => x.claseId).sort()).toEqual(deBC.sort());
    expect(
      (await fijas(alumno.id, EstadoReserva.CANCELADA)).every(
        (x) => x.canceladaPor === 'ADMIN',
      ),
    ).toBe(true);
    expect(await alumnos.horarios()).toMatchObject([
      { serieId: a, inscriptos: 0 },
      { serieId: b, inscriptos: 1 },
      { serieId: c, inscriptos: 1 },
    ]);

    // Baja dentro de 7 días: conserva las clases hasta ese día.
    const hasta = sumarDias(hoy(), 7);
    const baja = await alumnos.baja(alumno.id, { hasta });
    expect(baja.hasta).toBe(hasta);
    const quedan = await fijas(alumno.id);
    expect(quedan.length).toBeGreaterThan(0);
    expect(quedan.every((x) => fechaLocal(x.inicio, TZ) <= hasta)).toBe(true);
    await expect(alumnos.baja(alumno.id, {})).rejects.toMatchObject({
      status: 409,
    });
    await expect(
      alumnos.editar(alumno.id, { telefono: '1100001111' }),
    ).rejects.toMatchObject({ status: 409 });

    // Puede volver a inscribirse después de la baja.
    await alumnos.crear({
      ...persona(1),
      clasesSemanales: 1,
      serieIds: [a],
      desde: sumarDias(hasta, 1),
    });
  });

  describe('editar una serie completa', () => {
    it('mueve la hora: los fijos se mueven y las sueltas se cancelan con aviso', async () => {
      const a = await serie({ hora: '18:00' });
      const { alumno } = await alumnos.crear({
        ...persona(1),
        clasesSemanales: 1,
        serieIds: [a],
      });
      const [primera, segunda] = await clasesDe(a);
      await reservas.agregarAlumno(segunda.id, persona(9));

      const r = await series.editar(a, { hora: '19:30' });
      expect(r).toMatchObject({
        serie: { hora: '19:30', inscriptos: 1 },
        reservasCanceladas: 1,
        sinMover: [],
      });
      const movidas = await clasesDe(a);
      expect(movidas.map((c) => horaLocal(c.inicio, TZ))).toEqual(
        movidas.map(() => '19:30'),
      );
      expect(fechaLocal(movidas[0].inicio, TZ)).toBe(
        fechaLocal(primera.inicio, TZ),
      );
      // El alumno fijo sigue en todas, con el horario nuevo.
      const suyas = await fijas(alumno.id);
      expect(suyas).toHaveLength(movidas.length);
      expect(suyas.every((x) => horaLocal(x.inicio, TZ) === '19:30')).toBe(
        true,
      );
      // La suelta se canceló y se avisó con el horario nuevo.
      expect(notificador.horariosCambiados).toEqual([
        expect.objectContaining({
          email: 'alumna9@test.com',
          hora: '18:00',
          nuevaHora: '19:30',
          nuevaFecha: fechaLocal(segunda.inicio, TZ),
        }),
      ]);
      expect((await clases.detalle(segunda.id)).ocupados).toBe(1);

      // Las semanas que se generan después ya salen con el horario nuevo.
      const ultima = movidas[movidas.length - 1];
      await ds.getRepository(Reserva).delete({ claseId: ultima.id });
      await ds.getRepository(Clase).delete(ultima.id);
      await ds.getRepository(SerieClase).update(a, {
        generadaHasta: sumarDias(fechaLocal(ultima.inicio, TZ), -1),
      });
      await clases.extenderSeries();
      const despues = await clasesDe(a);
      expect(horaLocal(despues[despues.length - 1].inicio, TZ)).toBe('19:30');
      expect(await fijas(alumno.id)).toHaveLength(despues.length);
    });

    it('cambia el día dentro de la semana de cada clase', async () => {
      // Empieza en 8 días: moverla un día antes nunca cae en el pasado.
      const a = await serie({ dias: 8, hora: '18:00' });
      const antes = await clasesDe(a);
      const viejo = diaSemana(fechaLocal(antes[0].inicio, TZ));
      const nuevo = viejo === 1 ? 2 : viejo - 1;
      const r = await series.editar(a, { diaSemana: nuevo });
      expect(r).toMatchObject({ sinMover: [], serie: { diaSemana: nuevo } });
      const despues = await clasesDe(a);
      expect(despues.map((c) => fechaLocal(c.inicio, TZ))).toEqual(
        antes.map((c) => sumarDias(fechaLocal(c.inicio, TZ), nuevo - viejo)),
      );
    });

    it('la clase de hoy cuyo horario nuevo ya pasó queda como estaba', async () => {
      const a = await serie({ dias: 0, hora: '23:59' });
      const [deHoy, siguiente] = await clasesDe(a);
      const r = await series.editar(a, { hora: '00:00' });
      expect(r.sinMover).toEqual([{ fecha: hoy(), hora: '23:59' }]);
      const despues = await clasesDe(a);
      expect(despues[0].inicio).toEqual(deHoy.inicio);
      expect(fechaLocal(despues[1].inicio, TZ)).toBe(
        fechaLocal(siguiente.inicio, TZ),
      );
      expect(horaLocal(despues[1].inicio, TZ)).toBe('00:00');
    });

    it('valida el cupo y el instructor', async () => {
      const a = await serie({ hora: '18:00' });
      await alumnos.crear({ ...persona(1), clasesSemanales: 1, serieIds: [a] });
      await alumnos.crear({ ...persona(2), clasesSemanales: 1, serieIds: [a] });
      await expect(series.editar(a, { cupo: 1 })).rejects.toMatchObject({
        status: 400,
        message: expect.stringContaining('2 alumnos fijos'),
      });
      const [primera] = await clasesDe(a);
      await reservas.agregarAlumno(primera.id, persona(9));
      await expect(series.editar(a, { cupo: 2 })).rejects.toMatchObject({
        status: 400,
        message: expect.stringContaining('3 anotados'),
      });

      const otra = await ds
        .getRepository(Profesional)
        .save({ nombre: 'Paula' });
      await expect(
        series.editar(a, { profesionalId: otra.id }),
      ).rejects.toMatchObject({ status: 400 });

      // Paula ya da una clase a esa hora: no puede tomar la serie.
      const servicio = await ds
        .getRepository(Servicio)
        .findOneByOrFail({ id: servicioId });
      await ds
        .getRepository(Profesional)
        .save({ ...otra, servicios: [servicio] });
      await ds.getRepository(Clase).save({
        servicioId,
        profesionalId: otra.id,
        inicio: primera.inicio,
        duracionMin: 50,
        cupo: 6,
      });
      await expect(
        series.editar(a, { profesionalId: otra.id }),
      ).rejects.toMatchObject({ status: 409 });

      // Sin ese choque, pasa a Paula con sus reservas.
      await ds
        .getRepository(Clase)
        .delete({ profesionalId: otra.id, serieId: IsNull() });
      const r = await series.editar(a, { profesionalId: otra.id, cupo: 4 });
      expect(r.serie).toMatchObject({
        profesional: { nombre: 'Paula' },
        cupo: 4,
      });
      expect(r.reservasCanceladas).toBe(0);
      const deLaSerie = await clasesDe(a);
      expect(
        deLaSerie.every((c) => c.profesionalId === otra.id && c.cupo === 4),
      ).toBe(true);
      const activas = await ds.getRepository(Reserva).find({
        where: {
          claseId: In(deLaSerie.map((c) => c.id)),
          estado: EstadoReserva.CONFIRMADA,
        },
      });
      expect(activas.every((x) => x.profesionalId === otra.id)).toBe(true);
    });
  });

  describe('cuotas', () => {
    const EMAIL = 'cobra@cuotas.test';
    let usuarioId: string;

    beforeAll(async () => {
      await ds.getRepository(User).delete({ email: EMAIL });
      usuarioId = (
        await app.get(UsersService).create(
          {
            email: EMAIL,
            password: 'clave-de-prueba-123',
            nombre: 'Caja',
            apellido: 'Estudio',
          },
          [],
        )
      ).id;
    });

    afterAll(async () => {
      await ds.getRepository(User).delete({ email: EMAIL });
    });

    const precios = (
      clases: number,
      efectivo: number | null,
      transferencia: number | null,
    ) =>
      ds
        .getRepository(PlanPilates)
        .update(
          { clasesSemanales: clases },
          { precioEfectivo: efectivo, precioTransferencia: transferencia },
        );

    /**
     * Alumno que empezó hace 31 días (siempre en el mes anterior), con un
     * horario en el mismo día de la semana en que empezó: ese mes le queda al
     * menos una clase.
     */
    async function alumnoDeHaceUnMes() {
      await precios(1, 30000, 33000);
      // hoy - 31 cae el mismo día de la semana que hoy + 4.
      const a = await serie({ dias: 4 });
      const desde = sumarDias(hoy(), -31);
      const { alumno } = await alumnos.crear({
        ...persona(1),
        clasesSemanales: 1,
        serieIds: [a],
        desde,
      });
      return { alumno, desde, serieId: a };
    }

    it('al inscribir crea las cuotas desde que empezó: el primer mes proporcional', async () => {
      const { alumno, desde } = await alumnoDeHaceUnMes();
      const lista = await cuotas.deAlumno(alumno.id);
      expect(lista.map((c) => c.periodo)).toEqual([
        periodoDe(hoy()),
        periodoDe(desde),
      ]);
      const [actual, primera] = lista;

      // El mes en curso es completo: el precio del plan y vence el 10.
      expect(actual).toMatchObject({
        clasesSemanales: 1,
        precioEfectivo: 30000,
        precioTransferencia: 33000,
        vence: `${hoy().slice(0, 8)}10`,
        pago: null,
      });
      expect(actual.clasesCobradas).toBe(actual.clasesMes);
      expect(actual.estado).toBe(
        hoy() > actual.vence ? 'VENCIDA' : 'PENDIENTE',
      );

      // El primero es proporcional y ya venció.
      expect(primera.clasesCobradas).toBeGreaterThan(0);
      expect(primera.clasesCobradas).toBeLessThanOrEqual(primera.clasesMes);
      expect(primera.precioEfectivo).toBe(
        Math.round((30000 * primera.clasesCobradas) / primera.clasesMes),
      );
      expect(primera.vence).toBe(
        desde.slice(8) > '10' ? desde : `${desde.slice(0, 8)}10`,
      );
      expect(primera.estado).toBe('VENCIDA');

      const [enLista] = await alumnos.listar();
      expect(enLista.cuotas).toMatchObject({
        delMes: { id: actual.id, estado: actual.estado },
        vencidas: actual.estado === 'VENCIDA' ? 2 : 1,
      });
    });

    it('registra el pago con el monto que se cobró y lo puede deshacer', async () => {
      const { alumno } = await alumnoDeHaceUnMes();
      const [, primera] = await cuotas.deAlumno(alumno.id);

      const paga = await cuotas.registrarPago(
        primera.id,
        { medio: MedioPago.EFECTIVO, monto: 1000, nota: ' Descuento hermana ' },
        usuarioId,
      );
      expect(paga).toMatchObject({
        estado: 'PAGADA',
        pago: {
          fecha: hoy(),
          medio: 'EFECTIVO',
          monto: 1000,
          nota: 'Descuento hermana',
          registradoPor: 'Caja Estudio',
        },
      });
      await expect(
        cuotas.registrarPago(
          primera.id,
          { medio: MedioPago.EFECTIVO, monto: 1 },
          usuarioId,
        ),
      ).rejects.toMatchObject({ status: 409 });
      await expect(
        cuotas.registrarPago(
          (await cuotas.deAlumno(alumno.id))[0].id,
          {
            medio: MedioPago.TRANSFERENCIA,
            monto: 1,
            fecha: sumarDias(hoy(), 1),
          },
          usuarioId,
        ),
      ).rejects.toMatchObject({ status: 400 });

      const deshecha = await cuotas.deshacerPago(primera.id);
      expect(deshecha).toMatchObject({ estado: 'VENCIDA', pago: null });
      await expect(cuotas.deshacerPago(primera.id)).rejects.toMatchObject({
        status: 409,
      });
    });

    it('los cambios de precio o de plan no cambian las cuotas ya creadas', async () => {
      const { alumno } = await alumnoDeHaceUnMes();
      const antes = await cuotas.deAlumno(alumno.id);

      await precios(1, 99999, 99999);
      await precios(2, 50000, 55000);
      const otra = await serie({ dias: 5, hora: '10:00' });
      await alumnos.editar(alumno.id, {
        clasesSemanales: 2,
        serieIds: [alumno.horarios[0].serieId, otra],
      });
      await cuotas.generarDelMes();

      expect(await cuotas.deAlumno(alumno.id)).toEqual(antes);
      expect(await ds.getRepository(Cuota).count()).toBe(2);
    });

    it('la baja borra las cuotas sin pagar de los meses siguientes', async () => {
      const { alumno } = await alumnoDeHaceUnMes();
      // Una cuota del mes que viene (como si ya se hubiera generado).
      await ds.getRepository(Cuota).insert({
        inscripcionId: alumno.id,
        periodo: periodoSiguiente(periodoDe(hoy())),
        clasesSemanales: 1,
        clasesMes: 4,
        clasesCobradas: 4,
        precioEfectivo: 30000,
        precioTransferencia: 33000,
        vence: `${periodoSiguiente(periodoDe(hoy())).slice(0, 8)}10`,
      });
      await alumnos.baja(alumno.id, {});
      const quedan = await cuotas.deAlumno(alumno.id);
      expect(quedan.map((c) => c.periodo)).toEqual([
        periodoDe(hoy()),
        periodoDe(sumarDias(hoy(), -31)),
      ]);
    });
  });
});
