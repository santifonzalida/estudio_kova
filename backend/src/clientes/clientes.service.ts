import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { DataSource, QueryFailedError, Repository } from 'typeorm';
import { DEFAULT_TZ, fechaLocal, horaLocal } from '../common/fecha';
import { EstadoReserva } from '../reservas/entities/reserva.entity';
import {
  CreateClienteDto,
  FiltroEstado,
  ListarClientesQuery,
  UpdateClienteDto,
} from './dto/cliente.dto';
import { Cliente } from './entities/cliente.entity';

/**
 * Estado que se muestra en el panel (docs/ESPECIFICACION.md, "Alumnos"):
 * inactivo si se dio de baja; activo si alguna vez confirmó una reserva;
 * invitado si todavía no confirmó ninguna.
 */
export type EstadoCliente = 'ACTIVO' | 'INVITADO' | 'INACTIVO';

const ESTADO_POR_FILTRO: Record<FiltroEstado, EstadoCliente> = {
  activos: 'ACTIVO',
  invitados: 'INVITADO',
  inactivos: 'INACTIVO',
};

const LIMITE_LISTADO = 500;

export interface ClienteAdmin {
  id: string;
  nombre: string;
  apellido: string;
  email: string;
  telefono: string;
  activo: boolean;
  estado: EstadoCliente;
  createdAt: Date;
  proximaClase: {
    inicio: Date;
    fecha: string;
    hora: string;
    servicio: string;
  } | null;
}

export interface ListadoClientes {
  items: ClienteAdmin[];
  /** Cantidades por pestaña (con la búsqueda aplicada). */
  totales: {
    todos: number;
    activos: number;
    invitados: number;
    inactivos: number;
  };
}

export interface FichaCliente extends ClienteAdmin {
  reservas: {
    id: string;
    estado: EstadoReserva;
    servicio: string;
    profesional: string;
    inicio: Date;
    fecha: string;
    hora: string;
  }[];
}

interface FilaCliente {
  id: string;
  nombre: string;
  apellido: string;
  email: string;
  telefono: string;
  activo: boolean;
  estado: EstadoCliente;
  created_at: Date;
  proxima_inicio: Date | null;
  proxima_servicio: string | null;
}

/** Clientes con su estado calculado. $1 = patrón de búsqueda (o null). */
const BASE_SQL = `
  SELECT c.id, c.nombre, c.apellido, c.email, c.telefono, c.activo, c.created_at,
    CASE
      WHEN NOT c.activo THEN 'INACTIVO'
      WHEN EXISTS (
        SELECT 1 FROM reservas r
        WHERE r.cliente_id = c.id AND r.confirmada_en IS NOT NULL
      ) THEN 'ACTIVO'
      ELSE 'INVITADO'
    END AS estado
  FROM clientes c
  WHERE ($1::text IS NULL
     OR (c.nombre || ' ' || c.apellido) ILIKE $1
     OR c.email ILIKE $1)`;

/** Próxima reserva vigente de cada cliente. */
const PROXIMA_SQL = `
  LEFT JOIN LATERAL (
    SELECT r.inicio, r.servicio_id FROM reservas r
    WHERE r.cliente_id = b.id AND r.inicio > now()
      AND (r.estado = 'CONFIRMADA' OR (r.estado = 'PENDIENTE' AND r.vence_en > now()))
    ORDER BY r.inicio
    LIMIT 1
  ) p ON true
  LEFT JOIN servicios s ON s.id = p.servicio_id`;

/** Para ILIKE: los comodines que escribe la persona se buscan literalmente. */
function patronBusqueda(q?: string): string | null {
  if (!q) return null;
  return `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
}

@Injectable()
export class ClientesService {
  private readonly tz: string;

  constructor(
    @InjectRepository(Cliente) private readonly clientes: Repository<Cliente>,
    @InjectDataSource() private readonly ds: DataSource,
    config: ConfigService,
  ) {
    this.tz = config.get<string>('STUDIO_TIMEZONE', DEFAULT_TZ);
  }

  async listar(q: ListarClientesQuery): Promise<ListadoClientes> {
    const patron = patronBusqueda(q.q);
    const estado = q.estado ? ESTADO_POR_FILTRO[q.estado] : null;

    const [filas, conteos] = await Promise.all([
      this.ds.query<FilaCliente[]>(
        `WITH base AS (${BASE_SQL})
         SELECT b.*, p.inicio AS proxima_inicio, s.nombre AS proxima_servicio
         FROM base b ${PROXIMA_SQL}
         WHERE $2::text IS NULL OR b.estado = $2
         ORDER BY b.apellido, b.nombre, b.email
         LIMIT ${LIMITE_LISTADO}`,
        [patron, estado],
      ),
      this.ds.query<{ estado: EstadoCliente; total: string }[]>(
        `WITH base AS (${BASE_SQL})
         SELECT estado, COUNT(*) AS total FROM base GROUP BY estado`,
        [patron],
      ),
    ]);

    const total = (e: EstadoCliente) =>
      Number(conteos.find((c) => c.estado === e)?.total ?? 0);
    const totales = {
      activos: total('ACTIVO'),
      invitados: total('INVITADO'),
      inactivos: total('INACTIVO'),
    };
    return {
      items: filas.map((f) => this.toAdmin(f)),
      totales: {
        todos: totales.activos + totales.invitados + totales.inactivos,
        ...totales,
      },
    };
  }

  async ficha(id: string): Promise<FichaCliente> {
    const [fila] = await this.ds.query<FilaCliente[]>(
      `WITH base AS (${BASE_SQL} AND c.id = $2)
       SELECT b.*, p.inicio AS proxima_inicio, s.nombre AS proxima_servicio
       FROM base b ${PROXIMA_SQL}`,
      [null, id],
    );
    if (!fila) throw new NotFoundException('Alumno no encontrado');

    const reservas = await this.ds.query<
      {
        id: string;
        estado: EstadoReserva;
        inicio: Date;
        servicio: string;
        profesional: string;
      }[]
    >(
      `SELECT r.id, r.estado, r.inicio, s.nombre AS servicio, p.nombre AS profesional
       FROM reservas r
       JOIN servicios s ON s.id = r.servicio_id
       JOIN profesionales p ON p.id = r.profesional_id
       WHERE r.cliente_id = $1
       ORDER BY r.inicio DESC
       LIMIT 50`,
      [id],
    );
    return {
      ...this.toAdmin(fila),
      reservas: reservas.map((r) => ({
        ...r,
        fecha: fechaLocal(r.inicio, this.tz),
        hora: horaLocal(r.inicio, this.tz),
      })),
    };
  }

  /** "+ Nuevo alumno". Queda como invitado hasta su primera reserva confirmada. */
  async crear(dto: CreateClienteDto): Promise<FichaCliente> {
    const cliente = await this.guardar(
      this.clientes.create({ ...this.normalizar(dto), activo: true }),
    );
    return this.ficha(cliente.id);
  }

  async actualizar(id: string, dto: UpdateClienteDto): Promise<FichaCliente> {
    const cliente = await this.clientes.findOneBy({ id });
    if (!cliente) throw new NotFoundException('Alumno no encontrado');
    Object.assign(cliente, this.normalizar(dto));
    await this.guardar(cliente);
    return this.ficha(id);
  }

  private normalizar<T extends Partial<CreateClienteDto>>(dto: T): T {
    const out = { ...dto };
    for (const k of ['nombre', 'apellido', 'telefono'] as const) {
      if (typeof out[k] === 'string') out[k] = out[k].trim() as T[typeof k];
    }
    if (typeof out.email === 'string') {
      out.email = out.email.trim().toLowerCase() as T['email'];
    }
    return out;
  }

  private async guardar(c: Cliente): Promise<Cliente> {
    try {
      return await this.clientes.save(c);
    } catch (err) {
      if (
        err instanceof QueryFailedError &&
        (err.driverError as { code?: string })?.code === '23505'
      ) {
        throw new ConflictException('Ya existe un alumno con ese correo');
      }
      throw err;
    }
  }

  private toAdmin(f: FilaCliente): ClienteAdmin {
    return {
      id: f.id,
      nombre: f.nombre,
      apellido: f.apellido,
      email: f.email,
      telefono: f.telefono,
      activo: f.activo,
      estado: f.estado,
      createdAt: f.created_at,
      proximaClase: f.proxima_inicio
        ? {
            inicio: f.proxima_inicio,
            fecha: fechaLocal(f.proxima_inicio, this.tz),
            hora: horaLocal(f.proxima_inicio, this.tz),
            servicio: f.proxima_servicio ?? '',
          }
        : null,
    };
  }
}
