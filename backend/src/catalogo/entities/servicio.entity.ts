import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToMany,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { numericTransformer } from '../../common/numeric.transformer';
import { Profesional } from '../../profesionales/entities/profesional.entity';
import { Categoria } from './categoria.entity';

/**
 * CLASE: horario fijo con cupo para varias personas (Pilates).
 * TURNO: una persona con una profesional (estética).
 */
export enum TipoServicio {
  CLASE = 'CLASE',
  TURNO = 'TURNO',
}

/**
 * El nombre no se repite dentro de una categoría, sin distinguir mayúsculas.
 * Es un índice sobre lower(nombre), que TypeORM no sabe expresar: lo crea la
 * migración CatalogoServicios y `synchronize: false` evita que lo borre.
 */
@Entity('servicios')
@Index('UQ_servicios_categoria_nombre', { synchronize: false })
export class Servicio {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'categoria_id' })
  categoriaId: number;

  @ManyToOne(() => Categoria, (c) => c.servicios, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'categoria_id' })
  categoria: Categoria;

  @Column({ length: 150 })
  nombre: string;

  @Column({ type: 'enum', enum: TipoServicio, enumName: 'tipo_servicio' })
  tipo: TipoServicio;

  @Column({ name: 'duracion_min', type: 'int' })
  duracionMin: number;

  /** null = precio sin definir (la landing muestra "Consultar"). */
  @Column({
    name: 'precio_efectivo',
    type: 'numeric',
    precision: 12,
    scale: 2,
    nullable: true,
    transformer: numericTransformer,
  })
  precioEfectivo: number | null;

  @Column({
    name: 'precio_transferencia',
    type: 'numeric',
    precision: 12,
    scale: 2,
    nullable: true,
    transformer: numericTransformer,
  })
  precioTransferencia: number | null;

  /** Texto corto de la tarjeta (se corta en 2 líneas). */
  @Column({ type: 'text', default: '' })
  descripcion: string;

  /** Texto completo de la ventana "más información". */
  @Column({ name: 'descripcion_larga', type: 'text', default: '' })
  descripcionLarga: string;

  /** Recuadro opcional "Este servicio incluye". */
  @Column({ type: 'text', nullable: true })
  incluye: string | null;

  /** Qué tiene que saber quien reserva; se muestra al confirmar. */
  @Column({ type: 'text', nullable: true })
  indicaciones: string | null;

  /** Solo TURNO: minutos libres después de cada turno (limpiar, preparar). */
  @Column({ name: 'margen_min', type: 'int', default: 0 })
  margenMin: number;

  /** Solo TURNO: con cuántas horas de anticipación, como mínimo, se reserva. */
  @Column({ name: 'anticipacion_min_horas', type: 'int', default: 2 })
  anticipacionMinHoras: number;

  @Column({ default: true })
  activo: boolean;

  @Column({ default: 0 })
  orden: number;

  @ManyToMany(() => Profesional, (p) => p.servicios)
  profesionales: Profesional[];

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}
