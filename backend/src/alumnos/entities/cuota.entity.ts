import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { numericTransformer } from '../../common/numeric.transformer';
import { User } from '../../users/entities/user.entity';
import { Inscripcion } from './inscripcion.entity';

export enum MedioPago {
  EFECTIVO = 'EFECTIVO',
  TRANSFERENCIA = 'TRANSFERENCIA',
}

const PRECIO = {
  type: 'numeric' as const,
  precision: 12,
  scale: 2,
  nullable: true,
  transformer: numericTransformer,
};

/**
 * La cuota de un mes de un alumno de Pilates. Copia el plan y sus precios del
 * momento en que se crea: si después cambian, esta cuota no cambia. El pago se
 * registra en la misma fila. El estado (pagada, pendiente, vencida) se calcula.
 * Ver docs/decisiones/0018.
 */
@Entity('cuotas')
@Index(['inscripcionId', 'periodo'], { unique: true })
@Index(['periodo'])
export class Cuota {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'inscripcion_id' })
  inscripcionId: string;

  @ManyToOne(() => Inscripcion, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'inscripcion_id' })
  inscripcion: Inscripcion;

  /** Primer día del mes (YYYY-MM-01). */
  @Column({ type: 'date' })
  periodo: string;

  @Column({ name: 'clases_semanales', type: 'smallint' })
  clasesSemanales: number;

  /** Clases del mes completo y las que se cobran (menos, el primer mes). */
  @Column({ name: 'clases_mes', type: 'smallint' })
  clasesMes: number;

  @Column({ name: 'clases_cobradas', type: 'smallint' })
  clasesCobradas: number;

  /** Lo que corresponde pagar según la forma de pago; null = sin precio. */
  @Column({ name: 'precio_efectivo', ...PRECIO })
  precioEfectivo: number | null;

  @Column({ name: 'precio_transferencia', ...PRECIO })
  precioTransferencia: number | null;

  @Column({ type: 'date' })
  vence: string;

  // ---------- Pago ----------

  /** Fecha del pago; null = no está paga. */
  @Column({ name: 'pagada_el', type: 'date', nullable: true })
  pagadaEl: string | null;

  @Column({
    name: 'medio_pago',
    type: 'enum',
    enum: MedioPago,
    enumName: 'medio_pago',
    nullable: true,
  })
  medioPago: MedioPago | null;

  /** Lo que se cobró (puede diferir del precio: descuentos, redondeos). */
  @Column({ name: 'monto_pagado', ...PRECIO })
  montoPagado: number | null;

  @Column({ name: 'nota_pago', type: 'varchar', length: 200, nullable: true })
  notaPago: string | null;

  @Column({ name: 'pago_registrado_por', type: 'uuid', nullable: true })
  pagoRegistradoPor: string | null;

  @ManyToOne(() => User, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'pago_registrado_por' })
  usuarioPago: User | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}
