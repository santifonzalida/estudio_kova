import { Column, Entity, OneToMany, PrimaryGeneratedColumn } from 'typeorm';
import { Servicio } from './servicio.entity';

@Entity('categorias')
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
