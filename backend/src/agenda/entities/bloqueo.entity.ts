import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { Profesional } from '../../profesionales/entities/profesional.entity';

/** Período sin turnos: vacaciones, un feriado o un trámite. */
@Entity('bloqueos')
@Index(['inicio', 'fin'])
export class Bloqueo {
  @PrimaryGeneratedColumn()
  id: number;

  /** null = todo el estudio. */
  @Column({ name: 'profesional_id', type: 'int', nullable: true })
  profesionalId: number | null;

  @ManyToOne(() => Profesional, { onDelete: 'CASCADE', nullable: true })
  @JoinColumn({ name: 'profesional_id' })
  profesional: Profesional | null;

  @Column({ type: 'timestamptz' })
  inicio: Date;

  /** Exclusivo. */
  @Column({ type: 'timestamptz' })
  fin: Date;

  /** Solo para el panel: nunca se muestra en el sitio. */
  @Column({ type: 'varchar', length: 150, nullable: true })
  motivo: string | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;
}
