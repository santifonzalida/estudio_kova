import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { QueryFailedError, Repository } from 'typeorm';
import {
  CreateCategoriaDto,
  CreateServicioDto,
  UpdateCategoriaDto,
  UpdateServicioDto,
} from './dto/catalogo.dto';
import { Categoria } from './entities/categoria.entity';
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
  profesionales: { id: number; nombre: string }[];
}

export interface CategoriaPublica {
  id: number;
  nombre: string;
  servicios: ServicioPublico[];
}

const PG_UNIQUE_VIOLATION = '23505';

@Injectable()
export class CatalogoService {
  constructor(
    @InjectRepository(Categoria)
    private readonly categorias: Repository<Categoria>,
    @InjectRepository(Servicio)
    private readonly servicios: Repository<Servicio>,
  ) {}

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

    return categorias.map((c) => ({
      id: c.id,
      nombre: c.nombre,
      servicios: c.servicios.map((s) => this.toPublico(s, c)),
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
    return this.toPublico(servicio, servicio.categoria);
  }

  // ---------- Admin: categorías ----------

  listarCategorias(): Promise<Categoria[]> {
    return this.categorias.find({ order: { orden: 'ASC', id: 'ASC' } });
  }

  async crearCategoria(dto: CreateCategoriaDto): Promise<Categoria> {
    return this.guardarUnico(
      () => this.categorias.save(this.categorias.create(dto)),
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

  async crearServicio(dto: CreateServicioDto): Promise<Servicio> {
    await this.validarCategoria(dto.categoriaId);
    const saved = await this.servicios.save(this.servicios.create(dto));
    return this.buscarServicio(saved.id);
  }

  async actualizarServicio(
    id: number,
    dto: UpdateServicioDto,
  ): Promise<Servicio> {
    const servicio = await this.buscarServicio(id);
    if (dto.categoriaId !== undefined) {
      await this.validarCategoria(dto.categoriaId);
    }
    if (dto.tipo !== undefined && dto.tipo !== servicio.tipo) {
      // Cambiar el tipo rompería las clases o turnos ya creados.
      throw new BadRequestException(
        'No se puede cambiar el tipo de un servicio',
      );
    }
    // Se asignan las columnas por separado para no pisar relaciones cargadas.
    await this.servicios.update(id, dto);
    return this.buscarServicio(id);
  }

  private async validarCategoria(id: number): Promise<void> {
    if (!(await this.categorias.existsBy({ id }))) {
      throw new BadRequestException('La categoría no existe');
    }
  }

  private toPublico(s: Servicio, c: Categoria): ServicioPublico {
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
      profesionales: (s.profesionales ?? []).map((p) => ({
        id: p.id,
        nombre: p.nombre,
      })),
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
