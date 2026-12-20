import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  GoneException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Cron, CronExpression } from '@nestjs/schedule';
import { InjectDataSource } from '@nestjs/typeorm';
import {
  Between,
  DataSource,
  EntityManager,
  FindOptionsWhere,
  In,
  IsNull,
  LessThanOrEqual,
  MoreThan,
} from 'typeorm';
import { AgendaService } from '../agenda/agenda.service';
import { AuthUser } from '../auth/auth.types';
import {
  bloquearAgenda,
  bloqueosDe,
  clasesActivas,
  turnosVigentes,
} from '../agenda/ocupacion';
import { Servicio, TipoServicio } from '../catalogo/entities/servicio.entity';
import { ClasesService } from '../clases/clases.service';
import { Clase, EstadoClase } from '../clases/entities/clase.entity';
import { Cliente } from '../clientes/entities/cliente.entity';
import {
  DEFAULT_TZ,
  esFechaValida,
  fechaLocal,
  horaLocal,
  localToUtc,
  rangoDias,
} from '../common/fecha';
import { generarToken, hashToken } from '../common/token';
import { PERMISSIONS } from '../roles/roles.constants';
import {
  AgregarTurnoDto,
  CrearReservaDto,
  CrearTurnoDto,
  DatosClienteDto,
  ListarReservasQuery,
  ListarTurnosQuery,
} from './dto/reserva.dto';
import {
  EstadoReserva,
  OrigenAccion,
  Reserva,
} from './entities/reserva.entity';
import { AvisoReserva, Notificador } from './notificador';
import {
  calcularVencimiento,
  limiteCancelacion,
  REGLAS_DEFAULT,
  ReglasReserva,
} from './reglas';

/** Lo que ve el alumno en las pantallas de confirmación y cancelación. */
export interface DatosReserva {
  estado: EstadoReserva;
  cliente: { nombre: string; apellido: string; email: string };
  servicio: string;
  profesional: string;
  fecha: string;
  hora: string;
  horaFin: string;
  inicio: Date;
  fin: Date;
  sala: string | null;
  /** Indicaciones del servicio, ej: "Traé medias antideslizantes". */
  indicaciones: string | null;
  venceEn: Date;
  /** Hasta cuándo puede cancelar por su cuenta. */
  cancelableHasta: Date;
}

/** Respuesta al crear una reserva: sin tokens ni ids. */
export type ReservaCreada = Pick<
  DatosReserva,
  | 'estado'
  | 'servicio'
  | 'profesional'
  | 'fecha'
  | 'hora'
  | 'horaFin'
  | 'venceEn'
> & { email: string };

export interface ReservaAdmin {
  id: string;
  inicio: Date;
  profesionalId: number;
  estado: EstadoReserva;
  primeraVez: boolean;
  venceEn: Date;
  createdAt: Date;
  confirmadaEn: Date | null;
  confirmadaPor: OrigenAccion | null;
  canceladaPor: OrigenAccion | null;
  cliente: {
    id: string;
    nombre: string;
    apellido: string;
    email: string;
    telefono: string;
  };
  clase: {
    id: number | null;
    servicio: string;
    profesional: string;
    fecha: string;
    hora: string;
    horaFin: string;
  };
}

interface Tokens {
  confirmacion: string;
  cancelacion: string;
}

const ESTADOS_ACTIVOS = [EstadoReserva.PENDIENTE, EstadoReserva.CONFIRMADA];
const RELACIONES = {
  cliente: true,
  servicio: true,
  profesional: true,
} as const;

@Injectable()
export class ReservasService {
  private readonly logger = new Logger(ReservasService.name);
  private readonly tz: string;
  private readonly reglas: ReglasReserva;

  constructor(
    @InjectDataSource() private readonly ds: DataSource,
    private readonly clases: ClasesService,
    private readonly agenda: AgendaService,
    private readonly notificador: Notificador,
    config: ConfigService,
  ) {
    this.tz = config.get<string>('STUDIO_TIMEZONE', DEFAULT_TZ);
    this.reglas = {
      venceHorasAntes: Number(
        config.get('RESERVA_VENCE_HORAS_ANTES', REGLAS_DEFAULT.venceHorasAntes),
      ),
      plazoCortoMin: Number(
        config.get('RESERVA_PLAZO_CORTO_MIN', REGLAS_DEFAULT.plazoCortoMin),
      ),
      cancelacionHorasAntes: Number(
        config.get(
          'CANCELACION_HORAS_ANTES',
          REGLAS_DEFAULT.cancelacionHorasAntes,
        ),
      ),
    };
  }

  // ---------- Público ----------

  /** Paso 3 de la landing: reserva como invitado; queda PENDIENTE. */
  crear(dto: CrearReservaDto): Promise<ReservaCreada> {
    return this.crearPendiente((m, tokens) =>
      this.reservar(m, dto.claseId, dto, {
        origen: OrigenAccion.CLIENTE,
        primeraVez: dto.primeraVez ?? false,
        tokens,
      }),
    );
  }

  /** Lo mismo para un servicio TURNO: una persona con una profesional. */
  crearTurno(dto: CrearTurnoDto): Promise<ReservaCreada> {
    return this.crearPendiente((m, tokens) =>
      this.reservarTurno(m, dto, tokens),
    );
  }

  private async crearPendiente(
    reservar: (m: EntityManager, tokens: Tokens) => Promise<string>,
  ): Promise<ReservaCreada> {
    const tokens: Tokens = {
      confirmacion: generarToken(),
      cancelacion: generarToken(),
    };
    const id = await this.ds.transaction((m) => reservar(m, tokens));
    const datos = await this.datos(id);
    await this.avisarCreada(datos, tokens);
    return {
      estado: datos.estado,
      email: datos.cliente.email,
      servicio: datos.servicio,
      profesional: datos.profesional,
      fecha: datos.fecha,
      hora: datos.hora,
      horaFin: datos.horaFin,
      venceEn: datos.venceEn,
    };
  }

  /** Botón "Confirmar mi lugar" del correo. Idempotente. */
  async confirmar(token: string): Promise<DatosReserva> {
    const id = await this.ds.transaction(async (m) => {
      const r = await m.findOne(Reserva, {
        where: { tokenConfirmacionHash: hashToken(token) },
        lock: { mode: 'pessimistic_write' },
      });
      if (!r) throw new NotFoundException('El enlace no es válido');
      if (r.estado === EstadoReserva.CONFIRMADA) return r.id;
      if (r.estado === EstadoReserva.CANCELADA) {
        throw new ConflictException('La reserva fue cancelada');
      }
      if (r.estado === EstadoReserva.VENCIDA || r.venceEn <= new Date()) {
        throw new GoneException(
          'La reserva venció y el lugar se liberó. Podés hacer una nueva reserva.',
        );
      }
      await m.update(Reserva, r.id, {
        estado: EstadoReserva.CONFIRMADA,
        confirmadaEn: new Date(),
        confirmadaPor: OrigenAccion.CLIENTE,
      });
      return r.id;
    });
    return this.datos(id);
  }

  /** Enlace "Cancelá acá" del correo. Hasta N horas antes. Idempotente. */
  async cancelar(token: string): Promise<DatosReserva> {
    const id = await this.ds.transaction(async (m) => {
      const r = await m.findOne(Reserva, {
        where: { tokenCancelacionHash: hashToken(token) },
        lock: { mode: 'pessimistic_write' },
      });
      if (!r) throw new NotFoundException('El enlace no es válido');
      if (r.estado === EstadoReserva.CANCELADA) return r.id;
      if (
        r.estado === EstadoReserva.VENCIDA ||
        (r.estado === EstadoReserva.PENDIENTE && r.venceEn <= new Date())
      ) {
        throw new ConflictException('La reserva ya había vencido');
      }
      if (new Date() > limiteCancelacion(r.inicio, this.reglas)) {
        throw new ConflictException(
          `Solo se puede cancelar hasta ${this.reglas.cancelacionHorasAntes} h antes. Comunicate con el estudio.`,
        );
      }
      await m.update(Reserva, r.id, {
        estado: EstadoReserva.CANCELADA,
        canceladaEn: new Date(),
        canceladaPor: OrigenAccion.CLIENTE,
      });
      return r.id;
    });
    return this.datos(id);
  }

  // ---------- Admin ----------

  async listar(q: ListarReservasQuery): Promise<ReservaAdmin[]> {
    const where: FindOptionsWhere<Reserva> = {
      estado: q.estado,
      claseId: q.claseId,
    };
    if (q.desde || q.hasta) {
      const desde = q.desde ?? q.hasta!;
      const hasta = q.hasta ?? q.desde!;
      if (!esFechaValida(desde) || !esFechaValida(hasta) || hasta < desde) {
        throw new BadRequestException('Rango de fechas inválido');
      }
      const { inicio, fin } = rangoDias(desde, hasta, this.tz);
      where.inicio = Between(inicio, new Date(fin.getTime() - 1));
    }
    const reservas = await this.ds.getRepository(Reserva).find({
      where,
      relations: RELACIONES,
      order: { inicio: 'ASC', createdAt: 'ASC' },
      take: 500,
    });
    return reservas.map((r) => this.toAdmin(r));
  }

  /** Turnos vigentes para el calendario: confirmados y pendientes sin vencer. */
  async listarTurnos(q: ListarTurnosQuery): Promise<ReservaAdmin[]> {
    if (
      !esFechaValida(q.desde) ||
      !esFechaValida(q.hasta) ||
      q.hasta < q.desde
    ) {
      throw new BadRequestException('Rango de fechas inválido');
    }
    const { inicio, fin } = rangoDias(q.desde, q.hasta, this.tz);
    const base: FindOptionsWhere<Reserva> = {
      claseId: IsNull(),
      profesionalId: q.profesionalId,
      inicio: Between(inicio, new Date(fin.getTime() - 1)),
    };
    const turnos = await this.ds.getRepository(Reserva).find({
      where: [
        { ...base, estado: EstadoReserva.CONFIRMADA },
        {
          ...base,
          estado: EstadoReserva.PENDIENTE,
          venceEn: MoreThan(new Date()),
        },
      ],
      relations: RELACIONES,
      order: { inicio: 'ASC', createdAt: 'ASC' },
      take: 500,
    });
    return turnos.map((r) => this.toAdmin(r));
  }

  /** Una reserva de clase es del área Pilates; un turno, del área Turnos. */
  async exigirArea(id: string, user: AuthUser): Promise<void> {
    const r = await this.ds
      .getRepository(Reserva)
      .findOne({ select: { id: true, claseId: true }, where: { id } });
    if (!r) throw new NotFoundException('Reserva no encontrada');
    const permiso =
      r.claseId === null ? PERMISSIONS.TURNOS_WRITE : PERMISSIONS.CLASES_WRITE;
    if (!user.permissions.includes(permiso)) {
      throw new ForbiddenException(
        r.claseId === null
          ? 'Los turnos los maneja el área Turnos'
          : 'Las clases las maneja el área Pilates',
      );
    }
  }

  /** Confirmación manual desde el dashboard. */
  async confirmarAdmin(id: string): Promise<ReservaAdmin> {
    await this.ds.transaction(async (m) => {
      const r = await this.bloquear(m, id);
      if (r.estado === EstadoReserva.CONFIRMADA) return;
      if (r.estado !== EstadoReserva.PENDIENTE || r.venceEn <= new Date()) {
        throw new ConflictException(
          'Solo se pueden confirmar reservas pendientes que no vencieron',
        );
      }
      await m.update(Reserva, id, {
        estado: EstadoReserva.CONFIRMADA,
        confirmadaEn: new Date(),
        confirmadaPor: OrigenAccion.ADMIN,
      });
    });
    return this.admin(id);
  }

  /**
   * El admin cancela sin límite de horas (pero no lo que ya empezó). Si es un
   * turno, se le avisa a la persona.
   */
  async cancelarAdmin(id: string): Promise<ReservaAdmin> {
    const avisar = await this.ds.transaction(async (m) => {
      const r = await this.bloquear(m, id);
      if (r.estado === EstadoReserva.CANCELADA) return false;
      if (!ESTADOS_ACTIVOS.includes(r.estado)) {
        throw new ConflictException('La reserva no está activa');
      }
      if (r.inicio <= new Date()) {
        throw new ConflictException('El horario de la reserva ya pasó');
      }
      await m.update(Reserva, id, {
        estado: EstadoReserva.CANCELADA,
        canceladaEn: new Date(),
        canceladaPor: OrigenAccion.ADMIN,
      });
      return (
        r.claseId === null &&
        (r.estado === EstadoReserva.CONFIRMADA || r.venceEn > new Date())
      );
    });
    if (avisar) {
      await this.notificador
        .turnoCancelado(this.aviso(await this.cargar(id)))
        .catch((err) =>
          this.logger.error('No se pudo avisar la cancelación', err),
        );
    }
    return this.admin(id);
  }

  /**
   * "Reenviar correo": genera enlaces nuevos (los anteriores dejan de servir,
   * porque solo se guarda el hash) y vuelve a avisar. No cambia el vencimiento.
   */
  async reenviar(id: string): Promise<ReservaAdmin> {
    const tokens = {
      confirmacion: generarToken(),
      cancelacion: generarToken(),
    };
    await this.ds.transaction(async (m) => {
      const r = await this.bloquear(m, id);
      if (r.estado !== EstadoReserva.PENDIENTE || r.venceEn <= new Date()) {
        throw new ConflictException(
          'Solo se reenvía a reservas pendientes vigentes',
        );
      }
      await m.update(Reserva, id, {
        tokenConfirmacionHash: hashToken(tokens.confirmacion),
        tokenCancelacionHash: hashToken(tokens.cancelacion),
      });
    });
    await this.avisarCreada(await this.datos(id), tokens);
    return this.admin(id);
  }

  /** "Agregar alumno" desde el detalle de una clase: queda CONFIRMADA. */
  async agregarAlumno(
    claseId: number,
    dto: DatosClienteDto,
  ): Promise<ReservaAdmin> {
    const id = await this.ds.transaction((m) =>
      this.reservar(m, claseId, dto, {
        origen: OrigenAccion.ADMIN,
        primeraVez: false,
        tokens: { confirmacion: generarToken(), cancelacion: generarToken() },
      }),
    );
    return this.admin(id);
  }

  /**
   * Turno cargado desde el panel: queda CONFIRMADO. El estudio puede darlo
   * fuera del horario de atención y sin anticipación, pero no encima de otro
   * turno, una clase o un bloqueo.
   */
  async agregarTurno(dto: AgregarTurnoDto): Promise<ReservaAdmin> {
    if (!esFechaValida(dto.fecha)) {
      throw new BadRequestException('fecha no es una fecha válida');
    }
    const ahora = new Date();
    const inicio = localToUtc(dto.fecha, dto.hora, this.tz);
    if (inicio <= ahora) {
      throw new BadRequestException('No se puede cargar un turno en el pasado');
    }
    const id = await this.ds.transaction(async (m) => {
      const servicio = await m.findOneBy(Servicio, {
        id: dto.servicioId,
        tipo: TipoServicio.TURNO,
        activo: true,
      });
      if (!servicio) {
        throw new BadRequestException('El servicio no está disponible');
      }
      const [profesional] = await this.agenda.candidatas(
        m,
        servicio.id,
        dto.profesionalId,
        { ocultas: true },
      );
      if (!profesional) {
        throw new BadRequestException(
          'La profesional no está activa o no realiza este servicio',
        );
      }

      const ids = [profesional.id];
      const fin = new Date(inicio.getTime() + servicio.duracionMin * 60_000);
      const finConMargen = new Date(
        fin.getTime() + servicio.margenMin * 60_000,
      );
      await bloquearAgenda(m, ids);
      if (
        (await turnosVigentes(m, ids, inicio, finConMargen)).length ||
        (await clasesActivas(m, ids, inicio, finConMargen)).length
      ) {
        throw new ConflictException(
          `${profesional.nombre} ya tiene un turno o una clase en ese horario`,
        );
      }
      if ((await bloqueosDe(m, ids, inicio, finConMargen)).length) {
        throw new ConflictException(
          `${profesional.nombre} tiene ese horario bloqueado`,
        );
      }

      const cliente = await this.obtenerCliente(m, dto);
      const reserva = await m.save(
        m.create(Reserva, {
          claseId: null,
          servicioId: servicio.id,
          profesionalId: profesional.id,
          clienteId: cliente.id,
          inicio,
          fin,
          margenMin: servicio.margenMin,
          estado: EstadoReserva.CONFIRMADA,
          tokenConfirmacionHash: hashToken(generarToken()),
          tokenCancelacionHash: hashToken(generarToken()),
          venceEn: inicio,
          confirmadaEn: ahora,
          confirmadaPor: OrigenAccion.ADMIN,
        }),
      );
      return reserva.id;
    });
    return this.admin(id);
  }

  /** "Cancelar clase y avisar por correo". */
  async cancelarClase(
    claseId: number,
  ): Promise<{ reservasCanceladas: number }> {
    const afectadas = await this.ds.transaction(async (m) => {
      const clase = await m.findOne(Clase, {
        where: { id: claseId },
        lock: { mode: 'pessimistic_write' },
      });
      if (!clase) throw new NotFoundException('Clase no encontrada');
      if (clase.estado === EstadoClase.CANCELADA) {
        throw new ConflictException('La clase ya estaba cancelada');
      }
      if (clase.inicio <= new Date()) {
        throw new ConflictException('La clase ya empezó o terminó');
      }
      const activas = await m.find(Reserva, {
        where: { claseId, estado: In(ESTADOS_ACTIVOS) },
        relations: RELACIONES,
      });
      await m.update(Clase, claseId, {
        estado: EstadoClase.CANCELADA,
        canceladaEn: new Date(),
      });
      if (activas.length) {
        await m.update(
          Reserva,
          { id: In(activas.map((r) => r.id)) },
          {
            estado: EstadoReserva.CANCELADA,
            canceladaEn: new Date(),
            canceladaPor: OrigenAccion.ADMIN,
          },
        );
      }
      // Se avisa solo a quienes tenían el lugar vigente.
      return activas.filter(
        (r) => r.estado === EstadoReserva.CONFIRMADA || r.venceEn > new Date(),
      );
    });
    await this.notificador
      .claseCancelada(afectadas.map((r) => this.aviso(r)))
      .catch((err) =>
        this.logger.error('No se pudo avisar la cancelación', err),
      );
    return { reservasCanceladas: afectadas.length };
  }

  // ---------- Vencimiento ----------

  /** Libera los lugares de las reservas pendientes que no se confirmaron a tiempo. */
  @Cron(CronExpression.EVERY_MINUTE, { name: 'vencer-reservas' })
  async vencerPendientes(): Promise<number> {
    const { affected } = await this.ds.getRepository(Reserva).update(
      {
        estado: EstadoReserva.PENDIENTE,
        venceEn: LessThanOrEqual(new Date()),
      },
      { estado: EstadoReserva.VENCIDA },
    );
    if (affected) this.logger.log(`${affected} reserva(s) vencida(s)`);
    return affected ?? 0;
  }

  // ---------- Internos ----------

  /**
   * Toma un lugar en la clase. La fila de la clase queda bloqueada hasta el
   * final de la transacción: dos reservas simultáneas por el último lugar se
   * atienden de a una, y la segunda ve la clase completa.
   */
  private async reservar(
    m: EntityManager,
    claseId: number,
    datos: DatosClienteDto,
    opts: {
      origen: OrigenAccion;
      primeraVez: boolean;
      tokens: { confirmacion: string; cancelacion: string };
    },
  ): Promise<string> {
    const ahora = new Date();
    const clase = await m.findOne(Clase, {
      where: { id: claseId },
      lock: { mode: 'pessimistic_write' },
    });
    if (!clase) throw new NotFoundException('La clase no existe');
    if (clase.estado !== EstadoClase.ACTIVA) {
      throw new ConflictException('La clase fue cancelada');
    }
    if (clase.inicio <= ahora) {
      throw new ConflictException('La clase ya empezó');
    }
    const servicio = await m.findOneByOrFail(Servicio, {
      id: clase.servicioId,
    });
    if (servicio.tipo !== TipoServicio.CLASE || !servicio.activo) {
      throw new BadRequestException('El servicio no está disponible');
    }

    // Las pendientes vencidas que el cron todavía no marcó liberan su lugar ya.
    await m.update(
      Reserva,
      {
        claseId,
        estado: EstadoReserva.PENDIENTE,
        venceEn: LessThanOrEqual(ahora),
      },
      { estado: EstadoReserva.VENCIDA },
    );

    const ocupados =
      (await this.clases.contarOcupados(m, [claseId])).get(claseId) ?? 0;
    if (ocupados >= clase.cupo) {
      throw new ConflictException('La clase está completa');
    }

    const cliente = await this.obtenerCliente(m, datos);
    const duplicada = await m.exists(Reserva, {
      where: { claseId, clienteId: cliente.id, estado: In(ESTADOS_ACTIVOS) },
    });
    if (duplicada) {
      throw new ConflictException(
        'Ya hay una reserva con ese email para esta clase',
      );
    }

    const esAdmin = opts.origen === OrigenAccion.ADMIN;
    const reserva = await m.save(
      m.create(Reserva, {
        claseId,
        servicioId: clase.servicioId,
        profesionalId: clase.profesionalId,
        clienteId: cliente.id,
        inicio: clase.inicio,
        fin: new Date(clase.inicio.getTime() + clase.duracionMin * 60_000),
        estado: esAdmin ? EstadoReserva.CONFIRMADA : EstadoReserva.PENDIENTE,
        primeraVez: opts.primeraVez,
        tokenConfirmacionHash: hashToken(opts.tokens.confirmacion),
        tokenCancelacionHash: hashToken(opts.tokens.cancelacion),
        venceEn: esAdmin
          ? clase.inicio
          : calcularVencimiento(clase.inicio, ahora, this.reglas),
        confirmadaEn: esAdmin ? ahora : null,
        confirmadaPor: esAdmin ? OrigenAccion.ADMIN : null,
      }),
    );
    return reserva.id;
  }

  /**
   * Toma un horario en la agenda de una profesional. Su agenda queda bloqueada
   * hasta el final de la transacción, y recién ahí se calcula qué está libre:
   * dos personas no pueden quedarse con el mismo horario.
   */
  private async reservarTurno(
    m: EntityManager,
    dto: CrearTurnoDto,
    tokens: Tokens,
  ): Promise<string> {
    const servicio = await m.findOne(Servicio, {
      where: {
        id: dto.servicioId,
        tipo: TipoServicio.TURNO,
        activo: true,
        categoria: { activa: true },
      },
    });
    if (!servicio) {
      throw new BadRequestException('El servicio no está disponible');
    }
    const { hoy, ultimo } = this.agenda.periodo();
    if (!esFechaValida(dto.fecha) || dto.fecha < hoy || dto.fecha > ultimo) {
      throw new BadRequestException('No se puede reservar para esa fecha');
    }

    const candidatas = await this.agenda.candidatas(
      m,
      servicio.id,
      dto.profesionalId,
    );
    await bloquearAgenda(
      m,
      candidatas.map((p) => p.id),
    );
    const [dia] = await this.agenda.calcular(
      m,
      servicio,
      candidatas,
      dto.fecha,
      dto.fecha,
    );
    const horario = dia.horarios.find((h) => h.hora === dto.hora);
    if (!horario) {
      throw new ConflictException(
        'Ese horario ya no está disponible. Elegí otro.',
      );
    }

    const { inicio } = horario;
    const fin = new Date(inicio.getTime() + servicio.duracionMin * 60_000);
    const ahora = new Date();
    const cliente = await this.obtenerCliente(m, dto);
    const ocupado = await m
      .createQueryBuilder(Reserva, 'r')
      .where('r.cliente_id = :id', { id: cliente.id })
      .andWhere('r.inicio < :fin AND r.fin > :inicio', { inicio, fin })
      .andWhere(
        '(r.estado = :confirmada OR (r.estado = :pendiente AND r.vence_en > :ahora))',
        {
          confirmada: EstadoReserva.CONFIRMADA,
          pendiente: EstadoReserva.PENDIENTE,
          ahora,
        },
      )
      .getExists();
    if (ocupado) {
      throw new ConflictException(
        'Ya hay una reserva con ese email en ese horario',
      );
    }

    const reserva = await m.save(
      m.create(Reserva, {
        claseId: null,
        servicioId: servicio.id,
        profesionalId: horario.profesionalIds[0],
        clienteId: cliente.id,
        inicio,
        fin,
        margenMin: servicio.margenMin,
        estado: EstadoReserva.PENDIENTE,
        primeraVez: dto.primeraVez ?? false,
        tokenConfirmacionHash: hashToken(tokens.confirmacion),
        tokenCancelacionHash: hashToken(tokens.cancelacion),
        venceEn: calcularVencimiento(inicio, ahora, this.reglas),
      }),
    );
    return reserva.id;
  }

  /**
   * Busca al cliente por email o lo crea. Si ya existe, NO se pisan sus datos
   * con los del formulario (cualquiera podría escribir un email ajeno).
   */
  private async obtenerCliente(
    m: EntityManager,
    datos: DatosClienteDto,
  ): Promise<Cliente> {
    const email = datos.email.trim().toLowerCase();
    await m
      .createQueryBuilder()
      .insert()
      .into(Cliente)
      .values({
        email,
        nombre: datos.nombre.trim(),
        apellido: datos.apellido.trim(),
        telefono: datos.telefono.trim(),
      })
      .orIgnore()
      .execute();
    return m.findOneByOrFail(Cliente, { email });
  }

  private async bloquear(m: EntityManager, id: string): Promise<Reserva> {
    const r = await m.findOne(Reserva, {
      where: { id },
      lock: { mode: 'pessimistic_write' },
    });
    if (!r) throw new NotFoundException('Reserva no encontrada');
    return r;
  }

  private async cargar(id: string): Promise<Reserva> {
    return this.ds.getRepository(Reserva).findOneOrFail({
      where: { id },
      relations: { ...RELACIONES, clase: true },
    });
  }

  private async datos(id: string): Promise<DatosReserva> {
    const r = await this.cargar(id);
    return {
      estado: r.estado,
      cliente: {
        nombre: r.cliente.nombre,
        apellido: r.cliente.apellido,
        email: r.cliente.email,
      },
      servicio: r.servicio.nombre,
      profesional: r.profesional.nombre,
      fecha: fechaLocal(r.inicio, this.tz),
      hora: horaLocal(r.inicio, this.tz),
      horaFin: horaLocal(r.fin, this.tz),
      inicio: r.inicio,
      fin: r.fin,
      sala: r.clase?.sala ?? null,
      indicaciones: r.servicio.indicaciones,
      venceEn: r.venceEn,
      cancelableHasta: limiteCancelacion(r.inicio, this.reglas),
    };
  }

  private async admin(id: string): Promise<ReservaAdmin> {
    return this.toAdmin(await this.cargar(id));
  }

  private toAdmin(r: Reserva): ReservaAdmin {
    return {
      id: r.id,
      inicio: r.inicio,
      profesionalId: r.profesionalId,
      estado: r.estado,
      primeraVez: r.primeraVez,
      venceEn: r.venceEn,
      createdAt: r.createdAt,
      confirmadaEn: r.confirmadaEn,
      confirmadaPor: r.confirmadaPor,
      canceladaPor: r.canceladaPor,
      cliente: {
        id: r.cliente.id,
        nombre: r.cliente.nombre,
        apellido: r.cliente.apellido,
        email: r.cliente.email,
        telefono: r.cliente.telefono,
      },
      clase: {
        id: r.claseId,
        servicio: r.servicio.nombre,
        profesional: r.profesional.nombre,
        fecha: fechaLocal(r.inicio, this.tz),
        hora: horaLocal(r.inicio, this.tz),
        horaFin: horaLocal(r.fin, this.tz),
      },
    };
  }

  private aviso(r: Reserva): AvisoReserva {
    return {
      email: r.cliente.email,
      nombre: r.cliente.nombre,
      servicio: r.servicio.nombre,
      profesional: r.profesional.nombre,
      fecha: fechaLocal(r.inicio, this.tz),
      hora: horaLocal(r.inicio, this.tz),
      horaFin: horaLocal(r.fin, this.tz),
    };
  }

  private async avisarCreada(
    d: DatosReserva,
    tokens: { confirmacion: string; cancelacion: string },
  ): Promise<void> {
    // Un fallo al avisar no deshace la reserva: el admin puede reenviar.
    await this.notificador
      .reservaCreada(
        {
          email: d.cliente.email,
          nombre: d.cliente.nombre,
          servicio: d.servicio,
          profesional: d.profesional,
          fecha: d.fecha,
          hora: d.hora,
          horaFin: d.horaFin,
          venceEn: d.venceEn,
        },
        tokens,
      )
      .catch((err) => this.logger.error('No se pudo avisar la reserva', err));
  }
}
