import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  JoinTable,
  ManyToMany,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { PlanPilates } from '../../catalogo/entities/plan-pilates.entity';
import { SerieClase } from '../../clases/entities/serie-clase.entity';
import { Cliente } from '../../clientes/entities/cliente.entity';

/**
 * Un alumno de Pilates: una persona con un plan mensual y sus horarios fijos
 * (series semanales). Mientras está vigente, tiene una reserva confirmada en
 * cada clase de esas series. Ver docs/decisiones/0016.
 */
@Entity('inscripciones')
// Una sola inscripción abierta por persona.
@Index(['clienteId'], { unique: true, where: '"hasta" IS NULL' })
export class Inscripcion {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'cliente_id' })
  clienteId: string;

  @ManyToOne(() => Cliente, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'cliente_id' })
  cliente: Cliente;

  @Column({ name: 'plan_id' })
  planId: number;

  @ManyToOne(() => PlanPilates, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'plan_id' })
  plan: PlanPilates;

  /** Primer día (fecha local, YYYY-MM-DD). */
  @Column({ type: 'date' })
  desde: string;

  /** Último día inclusive; null = sigue. Se completa al dar de baja. */
  @Column({ type: 'date', nullable: true })
  hasta: string | null;

  @ManyToMany(() => SerieClase)
  @JoinTable({
    name: 'inscripcion_series',
    joinColumn: { name: 'inscripcion_id' },
    inverseJoinColumn: { name: 'serie_id' },
  })
  series: SerieClase[];

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}
