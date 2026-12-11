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
import { Servicio } from '../../catalogo/entities/servicio.entity';
import { Profesional } from '../../profesionales/entities/profesional.entity';
import { SerieClase } from './serie-clase.entity';

export enum EstadoClase {
  ACTIVA = 'ACTIVA',
  CANCELADA = 'CANCELADA',
}

/** Una clase concreta (día y hora). Cada una se puede editar o cancelar sola. */
@Entity('clases')
@Index(['inicio'])
@Index(['serieId', 'inicio'], { unique: true, where: '"serie_id" IS NOT NULL' })
export class Clase {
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

  @Column({ type: 'timestamptz' })
  inicio: Date;

  @Column({ name: 'duracion_min', type: 'int' })
  duracionMin: number;

  @Column({ type: 'int' })
  cupo: number;

  @Column({ type: 'varchar', length: 100, nullable: true })
  sala: string | null;

  @Column({
    type: 'enum',
    enum: EstadoClase,
    enumName: 'estado_clase',
    default: EstadoClase.ACTIVA,
  })
  estado: EstadoClase;

  @Column({ name: 'cancelada_en', type: 'timestamptz', nullable: true })
  canceladaEn: Date | null;

  @Column({ name: 'serie_id', type: 'int', nullable: true })
  serieId: number | null;

  @ManyToOne(() => SerieClase, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'serie_id' })
  serie: SerieClase | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;

  get fin(): Date {
    return new Date(this.inicio.getTime() + this.duracionMin * 60_000);
  }
}
