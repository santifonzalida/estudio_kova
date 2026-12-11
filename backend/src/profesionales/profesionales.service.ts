import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { In, QueryFailedError, Repository } from 'typeorm';
import { Servicio } from '../catalogo/entities/servicio.entity';
import { EstadoClase } from '../clases/entities/clase.entity';
import {
  DEFAULT_TZ,
  fechaLocal,
  lunesDeSemana,
  rangoDias,
  sumarDias,
} from '../common/fecha';
import { EstadoReserva } from '../reservas/entities/reserva.entity';
import {
  CreateProfesionalDto,
  UpdateProfesionalDto,
} from './dto/profesional.dto';
import { Profesional } from './entities/profesional.entity';

export interface ProfesionalPublico {
  id: number;
  nombre: string;
  especialidad: string;
}

export interface ProfesionalAdmin {
  id: number;
  nombre: string;
  especialidad: string;
  email: string | null;
  telefono: string | null;
  activo: boolean;
  mostrarEnSitio: boolean;
  orden: number;
  servicios: { id: number; nombre: string }[];
  /** Clases activas en la semana actual. */
  clasesSemana: number;
  /** Personas distintas con al menos una reserva confirmada con esta profesional. */
  alumnos: number;
}

@Injectable()
export class ProfesionalesService {
  private readonly tz: string;

  constructor(
    @InjectRepository(Profesional)
    private readonly profesionales: Repository<Profesional>,
    @InjectRepository(Servicio)
    private readonly servicios: Repository<Servicio>,
    config: ConfigService,
  ) {
    this.tz = config.get<string>('STUDIO_TIMEZONE', DEFAULT_TZ);
  }

  listarPublico(): Promise<ProfesionalPublico[]> {
    return this.profesionales.find({
      select: { id: true, nombre: true, especialidad: true },
      where: { activo: true, mostrarEnSitio: true },
      order: { orden: 'ASC', id: 'ASC' },
    });
  }

  async listarAdmin(): Promise<ProfesionalAdmin[]> {
    const lista = await this.profesionales.find({
      relations: { servicios: true },
      order: { orden: 'ASC', id: 'ASC' },
    });
    const [clases, alumnos] = await Promise.all([
      this.clasesDeLaSemana(),
      this.alumnosPorProfesional(),
    ]);
    return lista.map((p) => this.toAdmin(p, clases, alumnos));
  }

  async detalleAdmin(id: number): Promise<ProfesionalAdmin> {
    const p = await this.buscar(id);
    const [clases, alumnos] = await Promise.all([
      this.clasesDeLaSemana(id),
      this.alumnosPorProfesional(id),
    ]);
    return this.toAdmin(p, clases, alumnos);
  }

  async crear(dto: CreateProfesionalDto): Promise<ProfesionalAdmin> {
    const { servicioIds, ...data } = dto;
    const profesional = this.profesionales.create({
      ...data,
      email: normalizarEmail(data.email),
      servicios: await this.resolverServicios(servicioIds ?? []),
    });
    const saved = await this.guardar(profesional);
    return this.detalleAdmin(saved.id);
  }

  async actualizar(
    id: number,
    dto: UpdateProfesionalDto,
  ): Promise<ProfesionalAdmin> {
    const profesional = await this.buscar(id);
    const { servicioIds, ...data } = dto;
    Object.assign(profesional, data);
    if (data.email !== undefined) {
      profesional.email = normalizarEmail(data.email);
    }
    if (servicioIds) {
      profesional.servicios = await this.resolverServicios(servicioIds);
    }
    await this.guardar(profesional);
    return this.detalleAdmin(id);
  }

  async buscar(id: number): Promise<Profesional> {
    const p = await this.profesionales.findOne({
      where: { id },
      relations: { servicios: true },
    });
    if (!p) throw new NotFoundException('Profesional no encontrado');
    return p;
  }

  private async resolverServicios(ids: number[]): Promise<Servicio[]> {
    if (!ids.length) return [];
    const servicios = await this.servicios.findBy({ id: In(ids) });
    if (servicios.length !== ids.length) {
      throw new BadRequestException('Algún servicio no existe');
    }
    return servicios;
  }

  private async guardar(p: Profesional): Promise<Profesional> {
    try {
      return await this.profesionales.save(p);
    } catch (err) {
      if (
        err instanceof QueryFailedError &&
        (err.driverError as { code?: string })?.code === '23505'
      ) {
        throw new ConflictException('Ya existe un profesional con ese email');
      }
      throw err;
    }
  }

  private async clasesDeLaSemana(id?: number): Promise<Map<number, number>> {
    const lunes = lunesDeSemana(fechaLocal(new Date(), this.tz));
    const { inicio, fin } = rangoDias(lunes, sumarDias(lunes, 6), this.tz);
    const qb = this.profesionales.manager
      .createQueryBuilder()
      .select('c.profesional_id', 'id')
      .addSelect('COUNT(*)', 'total')
      .from('clases', 'c')
      .where('c.estado = :estado', { estado: EstadoClase.ACTIVA })
      .andWhere('c.inicio >= :inicio AND c.inicio < :fin', { inicio, fin })
      .groupBy('c.profesional_id');
    if (id !== undefined) qb.andWhere('c.profesional_id = :id', { id });
    return toMap(await qb.getRawMany());
  }

  private async alumnosPorProfesional(
    id?: number,
  ): Promise<Map<number, number>> {
    const qb = this.profesionales.manager
      .createQueryBuilder()
      .select('r.profesional_id', 'id')
      .addSelect('COUNT(DISTINCT r.cliente_id)', 'total')
      .from('reservas', 'r')
      .where('r.estado = :estado', { estado: EstadoReserva.CONFIRMADA })
      .groupBy('r.profesional_id');
    if (id !== undefined) qb.andWhere('r.profesional_id = :id', { id });
    return toMap(await qb.getRawMany());
  }

  private toAdmin(
    p: Profesional,
    clases: Map<number, number>,
    alumnos: Map<number, number>,
  ): ProfesionalAdmin {
    return {
      id: p.id,
      nombre: p.nombre,
      especialidad: p.especialidad,
      email: p.email,
      telefono: p.telefono,
      activo: p.activo,
      mostrarEnSitio: p.mostrarEnSitio,
      orden: p.orden,
      servicios: (p.servicios ?? []).map((s) => ({
        id: s.id,
        nombre: s.nombre,
      })),
      clasesSemana: clases.get(p.id) ?? 0,
      alumnos: alumnos.get(p.id) ?? 0,
    };
  }
}

function normalizarEmail(email?: string | null): string | null {
  const e = email?.trim().toLowerCase();
  return e ? e : null;
}

function toMap(
  rows: { id: number | string; total: string }[],
): Map<number, number> {
  return new Map(rows.map((r) => [Number(r.id), Number(r.total)]));
}
