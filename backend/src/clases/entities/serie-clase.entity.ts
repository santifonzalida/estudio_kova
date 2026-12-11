import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { Servicio } from '../../catalogo/entities/servicio.entity';
import { Profesional } from '../../profesionales/entities/profesional.entity';

/**
 * Clase que se repite todas las semanas ("Repetir todas las semanas").
 * Las clases concretas se generan como filas de `clases` hasta un horizonte
 * de semanas, que una tarea diaria va extendiendo.
 */
@Entity('series_clase')
export class SerieClase {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'servicio_id' })
  servicioId: number;

  @ManyToOne(() => Servicio, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'servicio_id' })
  servicio: Servicio;

  @Column({ name: 'profesional_id' })
  profesionalId: number;

  @ManyToOne(() => Profesional, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'profesional_id' })
  profesional: Profesional;

  /** 1 = lunes … 7 = domingo (ISO). */
  @Column({ name: 'dia_semana', type: 'smallint' })
  diaSemana: number;

  /** Hora local del estudio, "HH:mm". */
  @Column({ type: 'varchar', length: 5 })
  hora: string;

  @Column({ name: 'duracion_min', type: 'int' })
  duracionMin: number;

  @Column({ type: 'int' })
  cupo: number;

  @Column({ type: 'varchar', length: 100, nullable: true })
  sala: string | null;

  /** Primer día (fecha local, YYYY-MM-DD). */
  @Column({ type: 'date' })
  desde: string;

  /** Último día inclusive; null = sin fin. */
  @Column({ type: 'date', nullable: true })
  hasta: string | null;

  /** Última fecha local hasta la que ya se generaron clases. */
  @Column({ name: 'generada_hasta', type: 'date', nullable: true })
  generadaHasta: string | null;

  @Column({ default: true })
  activa: boolean;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;
}
