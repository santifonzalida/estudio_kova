import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, In, IsNull, MoreThan } from 'typeorm';
import { ClasesService } from '../clases/clases.service';
import { Clase, EstadoClase } from '../clases/entities/clase.entity';
import { SerieClase } from '../clases/entities/serie-clase.entity';
import {
  DEFAULT_TZ,
  fechaLocal,
  horaLocal,
  localToUtc,
  sumarDias,
} from '../common/fecha';
import {
  ESTADOS_ACTIVOS,
  EstadoReserva,
  OrigenAccion,
  Reserva,
} from '../reservas/entities/reserva.entity';
import { AvisoReserva, Notificador } from '../reservas/notificador';
import { AlumnosService, HorarioPilates } from './alumnos.service';
import { EditarSerieDto } from './dto/alumno.dto';

export interface SeriePilates extends HorarioPilates {
  sala: string | null;
}

export interface SerieEditada {
  serie: SeriePilates;
  /** Clases futuras que se actualizaron. */
  clasesActualizadas: number;
  /** Reservas sueltas canceladas por el cambio de día u hora (se les avisa). */
  reservasCanceladas: number;
  /**
   * Clases de esta semana que no se movieron porque el horario nuevo ya
   * pasó: quedan en su día y hora de antes.
   */
  sinMover: { fecha: string; hora: string }[];
}

type AvisoCambio = AvisoReserva & { nuevaFecha: string; nuevaHora: string };

/**
 * Editar una serie semanal completa: día, hora, duración, cupo, instructor o
 * sala de todas sus clases que vienen. Los alumnos fijos se mueven con ella;
 * las reservas sueltas se cancelan y se avisa por correo (decisión 0017).
 */
@Injectable()
export class SeriesService {
  private readonly logger = new Logger(SeriesService.name);
  private readonly tz: string;

  constructor(
    @InjectDataSource() private readonly ds: DataSource,
    private readonly clases: ClasesService,
    private readonly alumnos: AlumnosService,
    private readonly notificador: Notificador,
    config: ConfigService,
  ) {
    this.tz = config.get<string>('STUDIO_TIMEZONE', DEFAULT_TZ);
  }

  async buscar(id: number): Promise<SeriePilates> {
    const s = await this.ds.getRepository(SerieClase).findOne({
      where: { id },
      relations: { profesional: true },
    });
    if (!s) throw new NotFoundException('Serie no encontrada');
    const inscriptos = await this.alumnos.contarInscriptos(this.ds.manager, [
      id,
    ]);
    return {
      serieId: s.id,
      diaSemana: s.diaSemana,
      hora: s.hora,
      duracionMin: s.duracionMin,
      cupo: s.cupo,
      inscriptos: inscriptos.get(id) ?? 0,
      profesional: { id: s.profesional.id, nombre: s.profesional.nombre },
      sala: s.sala,
    };
  }

  async editar(id: number, dto: EditarSerieDto): Promise<SerieEditada> {
    const ahora = new Date();
    const hoy = fechaLocal(ahora, this.tz);

    const resultado = await this.ds.transaction(async (m) => {
      const serie = await m.findOne(SerieClase, {
        where: { id },
        lock: { mode: 'pessimistic_write' },
      });
      if (!serie) throw new NotFoundException('Serie no encontrada');
      if (!serie.activa || (serie.hasta !== null && serie.hasta < hoy)) {
        throw new ConflictException('La serie ya no tiene clases por venir');
      }

      const nuevo = {
        diaSemana: dto.diaSemana ?? serie.diaSemana,
        hora: dto.hora ?? serie.hora,
        duracionMin: dto.duracionMin ?? serie.duracionMin,
        cupo: dto.cupo ?? serie.cupo,
        profesionalId: dto.profesionalId ?? serie.profesionalId,
        sala: dto.sala === undefined ? serie.sala : dto.sala,
      };
      const mueve =
        nuevo.diaSemana !== serie.diaSemana || nuevo.hora !== serie.hora;

      if (nuevo.profesionalId !== serie.profesionalId) {
        await this.clases.validarProfesional(
          nuevo.profesionalId,
          serie.servicioId,
        );
      }
      const inscriptos =
        (await this.alumnos.contarInscriptos(m, [id])).get(id) ?? 0;
      if (nuevo.cupo < inscriptos) {
        throw new BadRequestException(
          `El cupo no puede ser menor a los ${inscriptos} alumnos fijos de este horario`,
        );
      }

      const futuras = await m.find(Clase, {
        where: {
          serieId: id,
          estado: EstadoClase.ACTIVA,
          inicio: MoreThan(ahora),
        },
        order: { inicio: 'ASC' },
        lock: { mode: 'pessimistic_write' },
      });

      // Dónde cae cada clase: el mismo día de su semana que pide la serie.
      const destinos = futuras.map((c) => {
        if (!mueve) return { clase: c, inicio: c.inicio, movida: false };
        const fecha = sumarDias(
          fechaLocal(c.inicio, this.tz),
          nuevo.diaSemana - serie.diaSemana,
        );
        const inicio = localToUtc(fecha, nuevo.hora, this.tz);
        // Si el horario nuevo ya pasó, esa clase queda donde estaba.
        return inicio > ahora
          ? { clase: c, inicio, movida: true }
          : { clase: c, inicio: c.inicio, movida: false };
      });
      const sinMover = mueve ? destinos.filter((d) => !d.movida) : [];
      const movidas = destinos.filter((d) => d.movida);

      await this.clases.exigirSinSuperposicion(
        m,
        nuevo.profesionalId,
        destinos.map((d) => ({
          inicio: d.inicio,
          fin: new Date(d.inicio.getTime() + nuevo.duracionMin * 60_000),
        })),
        futuras.map((c) => c.id),
      );

      // Las reservas sueltas de las clases que se mueven se cancelan.
      const sueltas = movidas.length
        ? await m.find(Reserva, {
            where: {
              claseId: In(movidas.map((d) => d.clase.id)),
              estado: In(ESTADOS_ACTIVOS),
              inscripcionId: IsNull(),
            },
            relations: { cliente: true, servicio: true, profesional: true },
          })
        : [];
      if (sueltas.length) {
        await m.update(
          Reserva,
          { id: In(sueltas.map((r) => r.id)) },
          {
            estado: EstadoReserva.CANCELADA,
            canceladaEn: ahora,
            canceladaPor: OrigenAccion.ADMIN,
          },
        );
      }

      // El cupo nuevo tiene que alcanzar para quienes quedan en cada clase.
      const ocupados = await this.clases.contarOcupados(
        m,
        futuras.map((c) => c.id),
      );
      const llena = futuras.find((c) => (ocupados.get(c.id) ?? 0) > nuevo.cupo);
      if (llena) {
        throw new BadRequestException(
          `La clase del ${this.cuando(llena.inicio)} tiene ${ocupados.get(llena.id)} anotados: el cupo no puede ser menor`,
        );
      }

      for (const d of destinos) {
        const fin = new Date(d.inicio.getTime() + nuevo.duracionMin * 60_000);
        await m.update(Clase, d.clase.id, {
          inicio: d.inicio,
          duracionMin: nuevo.duracionMin,
          cupo: nuevo.cupo,
          profesionalId: nuevo.profesionalId,
          sala: nuevo.sala,
        });
        await m.update(
          Reserva,
          { claseId: d.clase.id, estado: In(ESTADOS_ACTIVOS) },
          { inicio: d.inicio, fin, profesionalId: nuevo.profesionalId },
        );
      }
      await m.update(SerieClase, id, nuevo);

      const nuevoInicio = new Map(
        movidas.map((d) => [d.clase.id, d.inicio] as const),
      );
      const avisos: AvisoCambio[] = sueltas.map((r) => {
        const inicio = nuevoInicio.get(r.claseId!)!;
        return {
          email: r.cliente.email,
          nombre: r.cliente.nombre,
          servicio: r.servicio.nombre,
          profesional: r.profesional.nombre,
          fecha: fechaLocal(r.inicio, this.tz),
          hora: horaLocal(r.inicio, this.tz),
          horaFin: horaLocal(r.fin, this.tz),
          nuevaFecha: fechaLocal(inicio, this.tz),
          nuevaHora: horaLocal(inicio, this.tz),
        };
      });
      return {
        clasesActualizadas: futuras.length,
        avisos,
        sinMover: sinMover.map((d) => ({
          fecha: fechaLocal(d.clase.inicio, this.tz),
          hora: horaLocal(d.clase.inicio, this.tz),
        })),
      };
    });

    if (resultado.avisos.length) {
      await this.notificador
        .horarioCambiado(resultado.avisos)
        .catch((err) =>
          this.logger.error('No se pudo avisar el cambio de horario', err),
        );
    }
    return {
      serie: await this.buscar(id),
      clasesActualizadas: resultado.clasesActualizadas,
      reservasCanceladas: resultado.avisos.length,
      sinMover: resultado.sinMover,
    };
  }

  private cuando(d: Date): string {
    return `${fechaLocal(d, this.tz)} ${horaLocal(d, this.tz)}`;
  }
}
