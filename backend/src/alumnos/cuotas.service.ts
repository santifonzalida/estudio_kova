import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
  OnApplicationBootstrap,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Cron } from '@nestjs/schedule';
import { InjectDataSource } from '@nestjs/typeorm';
import { Brackets, DataSource, EntityManager, In } from 'typeorm';
import { DEFAULT_TZ, esFechaValida, fechaLocal } from '../common/fecha';
import {
  calcularCuota,
  finDePeriodo,
  periodoDe,
  periodoSiguiente,
} from './cuotas.util';
import { RegistrarPagoDto } from './dto/alumno.dto';
import { Cuota, MedioPago } from './entities/cuota.entity';
import { Inscripcion } from './entities/inscripcion.entity';

export type EstadoCuota = 'PAGADA' | 'PENDIENTE' | 'VENCIDA';

export interface CuotaAdmin {
  id: string;
  periodo: string;
  clasesSemanales: number;
  clasesMes: number;
  clasesCobradas: number;
  precioEfectivo: number | null;
  precioTransferencia: number | null;
  vence: string;
  estado: EstadoCuota;
  pago: {
    fecha: string;
    medio: MedioPago;
    monto: number;
    nota: string | null;
    registradoPor: string | null;
  } | null;
}

/** Lo que la lista de alumnos muestra de sus cuotas. */
export interface ResumenCuotas {
  /** La cuota del mes en curso (null si no tiene: por ejemplo, empieza después). */
  delMes: Pick<
    CuotaAdmin,
    | 'id'
    | 'periodo'
    | 'estado'
    | 'vence'
    | 'precioEfectivo'
    | 'precioTransferencia'
  > | null;
  /** Cuotas vencidas sin pagar, de cualquier mes. */
  vencidas: number;
}

/**
 * Cuotas mensuales de los alumnos de Pilates (decisión 0018): se crean al
 * inscribir y cada mes, con el plan y los precios de ese momento. El primer
 * mes es proporcional a las clases que le quedan. El estado se calcula.
 */
@Injectable()
export class CuotasService implements OnApplicationBootstrap {
  private readonly logger = new Logger(CuotasService.name);
  private readonly tz: string;

  constructor(
    @InjectDataSource() private readonly ds: DataSource,
    config: ConfigService,
  ) {
    this.tz = config.get<string>('STUDIO_TIMEZONE', DEFAULT_TZ);
  }

  // ---------- Generación ----------

  /**
   * Crea las cuotas que faltan, desde el mes en que empezó cada alumno hasta el
   * mes en curso, sin pasar de su baja. Las que ya existen no se tocan.
   */
  async generar(m: EntityManager, inscripcionIds?: string[]): Promise<number> {
    const actual = periodoDe(this.hoy());
    const qb = m
      .createQueryBuilder(Inscripcion, 'i')
      .innerJoinAndSelect('i.plan', 'pl')
      .leftJoinAndSelect('i.series', 's')
      .where('i.desde <= :fin', { fin: finDePeriodo(actual) })
      .andWhere(
        new Brackets((w) =>
          w.where('i.hasta IS NULL').orWhere('i.hasta >= :inicio', {
            inicio: actual,
          }),
        ),
      );
    if (inscripcionIds) {
      if (!inscripcionIds.length) return 0;
      qb.andWhere('i.id IN (:...ids)', { ids: inscripcionIds });
    }
    const inscripciones = await qb.getMany();
    if (!inscripciones.length) return 0;

    const existentes = await m.find(Cuota, {
      select: { inscripcionId: true, periodo: true },
      where: { inscripcionId: In(inscripciones.map((i) => i.id)) },
    });
    const ya = new Set(
      existentes.map((c) => `${c.inscripcionId}|${c.periodo}`),
    );

    const nuevas: Partial<Cuota>[] = [];
    for (const i of inscripciones) {
      const diasSemana = i.series.map((s) => s.diaSemana);
      if (!diasSemana.length) continue;
      for (
        let periodo = periodoDe(i.desde);
        periodo <= actual;
        periodo = periodoSiguiente(periodo)
      ) {
        if (i.hasta !== null && i.hasta < periodo) break;
        if (ya.has(`${i.id}|${periodo}`)) continue;
        const calculo = calcularCuota({
          periodo,
          desde: i.desde,
          diasSemana,
          precioEfectivo: i.plan.precioEfectivo,
          precioTransferencia: i.plan.precioTransferencia,
        });
        if (!calculo) continue;
        nuevas.push({
          inscripcionId: i.id,
          periodo,
          clasesSemanales: i.plan.clasesSemanales,
          ...calculo,
        });
      }
    }
    if (!nuevas.length) return 0;
    // Si dos procesos generan a la vez, el índice único descarta la repetida.
    await m
      .createQueryBuilder()
      .insert()
      .into(Cuota)
      .values(nuevas)
      .orIgnore()
      .execute();
    return nuevas.length;
  }

  /** Todos los días: el día 1 aparecen las cuotas del mes nuevo. */
  @Cron('15 3 * * *', { name: 'generar-cuotas' })
  async generarDelMes(): Promise<void> {
    const n = await this.generar(this.ds.manager);
    if (n) this.logger.log(`${n} cuota(s) nueva(s)`);
  }

  async onApplicationBootstrap(): Promise<void> {
    // Por si el servidor estuvo apagado a la hora del cron.
    await this.generarDelMes().catch((err) =>
      this.logger.error('No se pudieron generar las cuotas', err),
    );
  }

  /** Al dar de baja: las cuotas sin pagar de los meses siguientes se borran. */
  async borrarPosteriores(
    m: EntityManager,
    inscripcionId: string,
    hasta: string,
  ): Promise<void> {
    await m
      .createQueryBuilder()
      .delete()
      .from(Cuota)
      .where('inscripcion_id = :inscripcionId', { inscripcionId })
      .andWhere('periodo > :periodo', { periodo: periodoDe(hasta) })
      .andWhere('pagada_el IS NULL')
      .execute();
  }

  // ---------- Consultas ----------

  async deAlumno(inscripcionId: string): Promise<CuotaAdmin[]> {
    if (
      !(await this.ds
        .getRepository(Inscripcion)
        .existsBy({ id: inscripcionId }))
    ) {
      throw new NotFoundException('Alumno no encontrado');
    }
    const cuotas = await this.ds.getRepository(Cuota).find({
      where: { inscripcionId },
      relations: { usuarioPago: true },
      order: { periodo: 'DESC' },
    });
    return cuotas.map((c) => this.toAdmin(c));
  }

  async resumen(inscripcionIds: string[]): Promise<Map<string, ResumenCuotas>> {
    const out = new Map<string, ResumenCuotas>(
      inscripcionIds.map((id) => [id, { delMes: null, vencidas: 0 }]),
    );
    if (!inscripcionIds.length) return out;
    const hoy = this.hoy();
    const actual = periodoDe(hoy);
    const cuotas = await this.ds.getRepository(Cuota).find({
      where: { inscripcionId: In(inscripcionIds) },
    });
    for (const c of cuotas) {
      const r = out.get(c.inscripcionId)!;
      const estado = this.estado(c, hoy);
      if (estado === 'VENCIDA') r.vencidas++;
      if (c.periodo === actual) {
        r.delMes = {
          id: c.id,
          periodo: c.periodo,
          estado,
          vence: c.vence,
          precioEfectivo: c.precioEfectivo,
          precioTransferencia: c.precioTransferencia,
        };
      }
    }
    return out;
  }

  // ---------- Pagos ----------

  async registrarPago(
    id: string,
    dto: RegistrarPagoDto,
    usuarioId: string,
  ): Promise<CuotaAdmin> {
    const fecha = dto.fecha ?? this.hoy();
    if (!esFechaValida(fecha)) {
      throw new BadRequestException('fecha no es una fecha válida');
    }
    if (fecha > this.hoy()) {
      throw new BadRequestException('El pago no puede tener una fecha futura');
    }
    await this.ds.transaction(async (m) => {
      const cuota = await m.findOne(Cuota, {
        where: { id },
        lock: { mode: 'pessimistic_write' },
      });
      if (!cuota) throw new NotFoundException('Cuota no encontrada');
      if (cuota.pagadaEl !== null) {
        throw new ConflictException('La cuota ya estaba paga');
      }
      await m.update(Cuota, id, {
        pagadaEl: fecha,
        medioPago: dto.medio,
        montoPagado: dto.monto,
        notaPago: dto.nota?.trim() || null,
        pagoRegistradoPor: usuarioId,
      });
    });
    return this.buscar(id);
  }

  /** Para corregir un pago cargado por error: la cuota vuelve a estar sin pagar. */
  async deshacerPago(id: string): Promise<CuotaAdmin> {
    await this.ds.transaction(async (m) => {
      const cuota = await m.findOne(Cuota, {
        where: { id },
        lock: { mode: 'pessimistic_write' },
      });
      if (!cuota) throw new NotFoundException('Cuota no encontrada');
      if (cuota.pagadaEl === null) {
        throw new ConflictException('La cuota no está paga');
      }
      await m.update(Cuota, id, {
        pagadaEl: null,
        medioPago: null,
        montoPagado: null,
        notaPago: null,
        pagoRegistradoPor: null,
      });
    });
    return this.buscar(id);
  }

  // ---------- Internos ----------

  private async buscar(id: string): Promise<CuotaAdmin> {
    const c = await this.ds.getRepository(Cuota).findOneOrFail({
      where: { id },
      relations: { usuarioPago: true },
    });
    return this.toAdmin(c);
  }

  estado(c: Pick<Cuota, 'pagadaEl' | 'vence'>, hoy = this.hoy()): EstadoCuota {
    if (c.pagadaEl !== null) return 'PAGADA';
    return hoy > c.vence ? 'VENCIDA' : 'PENDIENTE';
  }

  private toAdmin(c: Cuota): CuotaAdmin {
    return {
      id: c.id,
      periodo: c.periodo,
      clasesSemanales: c.clasesSemanales,
      clasesMes: c.clasesMes,
      clasesCobradas: c.clasesCobradas,
      precioEfectivo: c.precioEfectivo,
      precioTransferencia: c.precioTransferencia,
      vence: c.vence,
      estado: this.estado(c),
      pago:
        c.pagadaEl === null
          ? null
          : {
              fecha: c.pagadaEl,
              medio: c.medioPago!,
              monto: c.montoPagado!,
              nota: c.notaPago,
              registradoPor: c.usuarioPago
                ? `${c.usuarioPago.nombre} ${c.usuarioPago.apellido}`
                : null,
            },
    };
  }

  private hoy(): string {
    return fechaLocal(new Date(), this.tz);
  }
}
