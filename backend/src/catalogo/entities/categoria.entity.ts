import {
  Column,
  Entity,
  Index,
  OneToMany,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { Servicio } from './servicio.entity';

/** Índice único sobre lower(nombre); ver el comentario en Servicio. */
@Entity('categorias')
@Index('UQ_categorias_nombre_lower', { synchronize: false })
export class Categoria {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ unique: true, length: 100 })
  nombre: string;

  @Column({ default: 0 })
  orden: number;

  @Column({ default: true })
  activa: boolean;

  @OneToMany(() => Servicio, (s) => s.categoria)
  servicios: Servicio[];
}
