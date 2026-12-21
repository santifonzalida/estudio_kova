import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { numericTransformer } from '../../common/numeric.transformer';

/**
 * Plan mensual de Pilates: cuántas clases por semana y cuánto se paga por mes.
 * Los planes son fijos (1, 2 y 3 clases semanales, los crea la migración
 * PlanesPilates): desde el panel solo se cambian los precios.
 */
@Entity('planes_pilates')
export class PlanPilates {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'clases_semanales', type: 'smallint', unique: true })
  clasesSemanales: number;

  /** Cuota mensual; null = sin definir ("A consultar"). */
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

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}
