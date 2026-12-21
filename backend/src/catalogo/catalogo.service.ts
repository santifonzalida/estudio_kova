import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import {
  EntityManager,
  In,
  IsNull,
  MoreThanOrEqual,
  Or,
  QueryFailedError,
  Repository,
} from 'typeorm';
import { Clase, EstadoClase } from '../clases/entities/clase.entity';
import { SerieClase } from '../clases/entities/serie-clase.entity';
import { DEFAULT_TZ, fechaLocal } from '../common/fecha';
import { Profesional } from '../profesionales/entities/profesional.entity';
import { EstadoReserva, Reserva } from '../reservas/entities/reserva.entity';
import {
  CreateCategoriaDto,
  CreateServicioDto,
  DatosClasePilatesDto,
  PreciosPlanesDto,
  UpdateCategoriaDto,
  UpdateServicioDto,
} from './dto/catalogo.dto';
import { Categoria } from './entities/categoria.entity';
import { PlanPilates } from './entities/plan-pilates.entity';
import { Servicio, TipoServicio } from './entities/servicio.entity';

export interface ServicioPublico {
  id: number;
  categoriaId: number;
  categoria: string;
  nombre: string;
  tipo: TipoServicio;
  duracionMin: number;
  precioEfectivo: number | null;
  precioTransferencia: number | null;
  descripcion: string;
  descripcionLarga: string;
  incluye: string | null;
  indicaciones: string | null;
  profesionales: { id: number; nombre: string }[];
  /** Solo la clase de Pilates: los planes mensuales que tienen precio. */
  planes: PlanPublico[];
}

export interface PlanPublico {
  clasesSemanales: number;
  precioEfectivo: number | null;
  precioTransferencia: number | null;
}

export interface CategoriaPublica {
  id: number;
  nombre: string;
  servicios: ServicioPublico[];
}

/** Lo que sigue en pie si se desactiva un servicio, para avisar antes. */
export interface ImpactoDesactivar {
  /** Clases activas que todavía no empezaron: se mantienen. */
  clasesFuturas: number;
  /** Reservas confirmadas o pendientes en esas clases: se mantienen. */
  reservasActivas: number;
  /** Fecha local de la última de esas clases. */
  ultimaClase: string | null;
  /** Series semanales que dejan de generar clases nuevas. */
  seriesActivas: number;
}

const SERVICIO_REPETIDO =
  'Ya existe un servicio con ese nombre en la categoría';
const PG_UNIQUE_VIOLATION = '23505';

@Injectable()
export class CatalogoService {
  private readonly tz: string;

  constructor(
    @InjectRepository(Categoria)
    private readonly categorias: Repository<Categoria>,
    @InjectRepository(Servicio)
    private readonly servicios: Repository<Servicio>,
    @InjectRepository(PlanPilates)
    private readonly planes: Repository<PlanPilates>,
    config: ConfigService,
  ) {
    this.tz = config.get<string>('STUDIO_TIMEZONE', DEFAULT_TZ);
  }

  // ---------- Público ----------

  /** Categorías activas con sus servicios activos (paso 1 de la landing). */
  async catalogoPublico(): Promise<CategoriaPublica[]> {
    const categorias = await this.categorias
      .createQueryBuilder('c')
      .innerJoinAndSelect('c.servicios', 's', 's.activo = true')
      .leftJoinAndSelect(
        's.profesionales',
        'p',
        'p.activo = true AND p.mostrar_en_sitio = true',
      )
      .where('c.activa = true')
      .orderBy('c.orden', 'ASC')
      .addOrderBy('c.id', 'ASC')
      .addOrderBy('s.orden', 'ASC')
      .addOrderBy('s.id', 'ASC')
      .addOrderBy('p.orden', 'ASC')
      .getMany();
    const planes = await this.planesPublicos();

    return categorias.map((c) => ({
      id: c.id,
      nombre: c.nombre,
      servicios: c.servicios.map((s) => this.toPublico(s, c, planes)),
    }));
  }

  async servicioPublico(id: number): Promise<ServicioPublico> {
    const servicio = await this.servicios
      .createQueryBuilder('s')
      .innerJoinAndSelect('s.categoria', 'c', 'c.activa = true')
      .leftJoinAndSelect(
        's.profesionales',
        'p',
        'p.activo = true AND p.mostrar_en_sitio = true',
      )
      .where('s.id = :id AND s.activo = true', { id })
      .orderBy('p.orden', 'ASC')
      .getOne();
    if (!servicio) throw new NotFoundException('Servicio no encontrado');
    return this.toPublico(
      servicio,
      servicio.categoria,
      await this.planesPublicos(),
    );
  }

  // ---------- Admin: categorías ----------

  listarCategorias(): Promise<Categoria[]> {
    return this.categorias.find({ order: { orden: 'ASC', id: 'ASC' } });
  }

  async crearCategoria(dto: CreateCategoriaDto): Promise<Categoria> {
    const orden =
      dto.orden ?? ((await this.categorias.maximum('orden')) ?? -1) + 1;
    return this.guardarUnico(
      () => this.categorias.save(this.categorias.create({ ...dto, orden })),
      'Ya existe una categoría con ese nombre',
    );
  }

  async actualizarCategoria(
    id: number,
    dto: UpdateCategoriaDto,
  ): Promise<Categoria> {
    const categoria = await this.categorias.findOneBy({ id });
    if (!categoria) throw new NotFoundException('Categoría no encontrada');
    Object.assign(categoria, dto);
    return this.guardarUnico(
      () => this.categorias.save(categoria),
      'Ya existe una categoría con ese nombre',
    );
  }

  /** Recibe la lista completa, para no dejar posiciones repetidas. */
  async ordenarCategorias(ids: number[]): Promise<Categoria[]> {
    await this.categorias.manager.transaction(async (m) => {
      const existentes = await m.find(Categoria, { select: { id: true } });
      if (
        existentes.length !== ids.length ||
        existentes.some((c) => !ids.includes(c.id))
      ) {
        throw new ConflictException(
          'Las categorías cambiaron. Recargá la página y volvé a ordenar.',
        );
      }
      for (const [orden, id] of ids.entries()) {
        await m.update(Categoria, id, { orden });
      }
    });
    return this.listarCategorias();
  }

  // ---------- Admin: servicios ----------

  listarServicios(): Promise<Servicio[]> {
    return this.servicios.find({
      relations: { categoria: true, profesionales: true },
      order: { categoria: { orden: 'ASC' }, orden: 'ASC', id: 'ASC' },
    });
  }

  async buscarServicio(id: number): Promise<Servicio> {
    const servicio = await this.servicios.findOne({
      where: { id },
      relations: { categoria: true, profesionales: true },
    });
    if (!servicio) throw new NotFoundException('Servicio no encontrado');
    return servicio;
  }

  /**
   * La clase de Pilates: el servicio de tipo CLASE (hay uno solo; lo crea la
   * migración ClaseDePilates). Si hubiera más, la primera según el orden.
   */
  async clasePilates(): Promise<Servicio> {
    const [clase] = await this.servicios.find({
      where: { tipo: TipoServicio.CLASE },
      order: { orden: 'ASC', id: 'ASC' },
      take: 1,
    });
    if (!clase) throw new NotFoundException('No hay una clase de Pilates');
    return this.buscarServicio(clase.id);
  }

  async editarClasePilates(dto: DatosClasePilatesDto): Promise<Servicio> {
    return this.actualizarServicio((await this.clasePilates()).id, dto);
  }

  // ---------- Planes mensuales de Pilates ----------

  listarPlanes(): Promise<PlanPilates[]> {
    return this.planes.find({ order: { clasesSemanales: 'ASC' } });
  }

  async editarPreciosPlanes(dto: PreciosPlanesDto): Promise<PlanPilates[]> {
    await this.planes.manager.transaction(async (m) => {
      const existentes = await m.find(PlanPilates);
      for (const p of dto.planes) {
        const plan = existentes.find(
          (e) => e.clasesSemanales === p.clasesSemanales,
        );
        if (!plan) {
          throw new BadRequestException(
            `No existe el plan de ${p.clasesSemanales} ${
              p.clasesSemanales === 1 ? 'clase semanal' : 'clases semanales'
            }`,
          );
        }
        await m.update(PlanPilates, plan.id, {
          precioEfectivo: p.precioEfectivo,
          precioTransferencia: p.precioTransferencia,
        });
      }
    });
    return this.listarPlanes();
  }

  /** Los que tienen algún precio: sin precio no tiene sentido mostrarlos. */
  private async planesPublicos(): Promise<PlanPublico[]> {
    return (await this.listarPlanes())
      .filter(
        (p) => p.precioEfectivo !== null || p.precioTransferencia !== null,
      )
      .map((p) => ({
        clasesSemanales: p.clasesSemanales,
        precioEfectivo: p.precioEfectivo,
        precioTransferencia: p.precioTransferencia,
      }));
  }

  async crearServicio(dto: CreateServicioDto): Promise<Servicio> {
    const { profesionalIds, ...datos } = dto;
    await this.validarCategoria(dto.categoriaId, dto.tipo);
    const orden = dto.orden ?? (await this.siguienteOrden(dto.categoriaId));

    const id = await this.guardarUnico(
      () =>
        this.servicios.manager.transaction(async (m) => {
          const nuevo = await m.save(m.create(Servicio, { ...datos, orden }));
          if (profesionalIds?.length) {
            await this.asignarProfesionales(m, nuevo.id, profesionalIds, []);
          }
          return nuevo.id;
        }),
      SERVICIO_REPETIDO,
    );
    return this.buscarServicio(id);
  }

  async actualizarServicio(
    id: number,
    dto: UpdateServicioDto,
  ): Promise<Servicio> {
    const servicio = await this.buscarServicio(id);
    if (dto.categoriaId !== undefined || dto.tipo !== undefined) {
      await this.validarCategoria(
        dto.categoriaId ?? servicio.categoriaId,
        dto.tipo ?? servicio.tipo,
      );
    }
    const cambiaTipo = dto.tipo !== undefined && dto.tipo !== servicio.tipo;
    if (cambiaTipo) await this.exigirSinAgenda(servicio);
    const { profesionalIds, ...datos } = dto;
    if (
      datos.orden === undefined &&
      datos.categoriaId !== undefined &&
      datos.categoriaId !== servicio.categoriaId
    ) {
      // Al cambiar de categoría va al final de la nueva.
      datos.orden = await this.siguienteOrden(datos.categoriaId);
    }

    await this.guardarUnico(
      () =>
        this.servicios.manager.transaction(async (m) => {
          // Se actualizan solo las columnas, sin pisar las relaciones cargadas.
          if (Object.values(datos).some((v) => v !== undefined)) {
            await m.update(Servicio, id, datos);
          }
          if (cambiaTipo) {
            // Si no, una serie con sus clases canceladas seguiría generando.
            await m.update(
              SerieClase,
              { servicioId: id, activa: true },
              { activa: false },
            );
          }
          if (profesionalIds) {
            await this.asignarProfesionales(
              m,
              id,
              profesionalIds,
              servicio.profesionales.map((p) => p.id),
            );
          }
        }),
      SERVICIO_REPETIDO,
    );
    return this.buscarServicio(id);
  }

  /**
   * Desactivar un servicio no cancela nada: las clases creadas y sus reservas
   * siguen, y solo se dejan de generar nuevas. El panel usa estos números para
   * avisar antes de hacerlo.
   */
  async impactoDesactivar(id: number): Promise<ImpactoDesactivar> {
    if (!(await this.servicios.existsBy({ id }))) {
      throw new NotFoundException('Servicio no encontrado');
    }
    const m = this.servicios.manager;
    const ahora = new Date();

    const [clases, reservasActivas, seriesActivas] = await Promise.all([
      m
        .createQueryBuilder(Clase, 'c')
        .select('COUNT(*)', 'total')
        .addSelect('MAX(c.inicio)', 'ultima')
        .where('c.servicio_id = :id', { id })
        .andWhere('c.estado = :estado', { estado: EstadoClase.ACTIVA })
        .andWhere('c.inicio > :ahora', { ahora })
        .getRawOne<{ total: string; ultima: Date | null }>(),
      m
        .createQueryBuilder(Reserva, 'r')
        .where('r.servicio_id = :id AND r.inicio > :ahora', { id, ahora })
        .andWhere(
          '(r.estado = :confirmada OR (r.estado = :pendiente AND r.vence_en > :ahora))',
          {
            confirmada: EstadoReserva.CONFIRMADA,
            pendiente: EstadoReserva.PENDIENTE,
          },
        )
        .getCount(),
      m.countBy(SerieClase, {
        servicioId: id,
        activa: true,
        hasta: Or(IsNull(), MoreThanOrEqual(fechaLocal(ahora, this.tz))),
      }),
    ]);

    return {
      clasesFuturas: Number(clases?.total ?? 0),
      reservasActivas,
      ultimaClase: clases?.ultima ? fechaLocal(clases.ultima, this.tz) : null,
      seriesActivas,
    };
  }

  /**
   * El tipo solo cambia si no queda nada por venir: una clase no puede ser de
   * un servicio de turnos, ni al revés. Lo pasado no molesta, porque cada
   * reserva sabe si fue de una clase o un turno.
   */
  private async exigirSinAgenda(s: Servicio): Promise<void> {
    const { clasesFuturas, reservasActivas } = await this.impactoDesactivar(
      s.id,
    );
    if (clasesFuturas || reservasActivas) {
      throw new ConflictException(
        `Para cambiar el tipo, primero cancelá desde el calendario ${
          s.tipo === TipoServicio.CLASE
            ? 'las clases programadas'
            : 'los turnos reservados'
        } de este servicio (${clasesFuturas || reservasActivas})`,
      );
    }
  }

  private async siguienteOrden(categoriaId: number): Promise<number> {
    return ((await this.servicios.maximum('orden', { categoriaId })) ?? -1) + 1;
  }

  /** Deja exactamente `ids` como profesionales del servicio. */
  private async asignarProfesionales(
    m: EntityManager,
    servicioId: number,
    ids: number[],
    actuales: number[],
  ): Promise<void> {
    if ((await m.countBy(Profesional, { id: In(ids) })) !== ids.length) {
      throw new BadRequestException('Algún profesional no existe');
    }
    await m
      .createQueryBuilder()
      .relation(Servicio, 'profesionales')
      .of(servicioId)
      .addAndRemove(
        ids.filter((id) => !actuales.includes(id)),
        actuales.filter((id) => !ids.includes(id)),
      );
  }

  private async validarCategoria(
    id: number,
    tipo: TipoServicio,
  ): Promise<void> {
    const categoria = await this.categorias.findOneBy({ id });
    if (!categoria) throw new BadRequestException('La categoría no existe');
    if (tipo === TipoServicio.CLASE && !categoria.permiteClases) {
      throw new BadRequestException(
        `Los servicios de ${categoria.nombre} solo pueden ser de tipo turno`,
      );
    }
  }

  private toPublico(
    s: Servicio,
    c: Categoria,
    planes: PlanPublico[],
  ): ServicioPublico {
    return {
      id: s.id,
      categoriaId: c.id,
      categoria: c.nombre,
      nombre: s.nombre,
      tipo: s.tipo,
      duracionMin: s.duracionMin,
      precioEfectivo: s.precioEfectivo,
      precioTransferencia: s.precioTransferencia,
      descripcion: s.descripcion,
      descripcionLarga: s.descripcionLarga,
      incluye: s.incluye,
      indicaciones: s.indicaciones,
      profesionales: (s.profesionales ?? []).map((p) => ({
        id: p.id,
        nombre: p.nombre,
      })),
      planes: s.tipo === TipoServicio.CLASE ? planes : [],
    };
  }

  private async guardarUnico<T>(op: () => Promise<T>, msg: string): Promise<T> {
    try {
      return await op();
    } catch (err) {
      if (
        err instanceof QueryFailedError &&
        (err.driverError as { code?: string })?.code === PG_UNIQUE_VIOLATION
      ) {
        throw new ConflictException(msg);
      }
      throw err;
    }
  }
}
