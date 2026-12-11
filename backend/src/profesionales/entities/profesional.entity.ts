import {
  Column,
  CreateDateColumn,
  Entity,
  JoinTable,
  ManyToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { Servicio } from '../../catalogo/entities/servicio.entity';

@Entity('profesionales')
export class Profesional {
  @PrimaryGeneratedColumn()
  id: number;

  /** Nombre y apellido, tal como se muestra en el sitio. */
  @Column({ length: 150 })
  nombre: string;

  /** Rol visible en la landing, ej: "Instructora de pilates". */
  @Column({ length: 150, default: '' })
  especialidad: string;

  @Column({ type: 'varchar', length: 255, nullable: true, unique: true })
  email: string | null;

  @Column({ type: 'varchar', length: 50, nullable: true })
  telefono: string | null;

  @Column({ default: true })
  activo: boolean;

  @Column({ name: 'mostrar_en_sitio', default: true })
  mostrarEnSitio: boolean;

  @Column({ default: 0 })
  orden: number;

  /** Servicios que realiza ("Clases que dicta" / "Quiénes lo realizan"). */
  @ManyToMany(() => Servicio, (s) => s.profesionales)
  @JoinTable({
    name: 'profesional_servicios',
    joinColumn: { name: 'profesional_id' },
    inverseJoinColumn: { name: 'servicio_id' },
  })
  servicios: Servicio[];

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}
