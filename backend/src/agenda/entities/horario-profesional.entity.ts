import {
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { Profesional } from '../../profesionales/entities/profesional.entity';

/**
 * Franja semanal en la que una profesional atiende turnos, ej: martes de 09:00
 * a 13:00. Puede haber varias por día. No condiciona las clases, que tienen su
 * propio horario.
 */
@Entity('horarios_profesional')
@Index(['profesionalId', 'diaSemana'])
export class HorarioProfesional {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'profesional_id' })
  profesionalId: number;

  @ManyToOne(() => Profesional, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'profesional_id' })
  profesional: Profesional;

  /** 1 = lunes … 7 = domingo (ISO). */
  @Column({ name: 'dia_semana', type: 'smallint' })
  diaSemana: number;

  /** Horas locales del estudio, "HH:mm". */
  @Column({ type: 'varchar', length: 5 })
  desde: string;

  @Column({ type: 'varchar', length: 5 })
  hasta: string;
}
