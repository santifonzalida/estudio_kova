import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

/**
 * Persona que reserva (alumna de Pilates o clienta de estética). No tiene
 * cuenta: se identifica por email. En el panel se muestra como "Alumnos".
 * El estado "Invitado" se calcula: no tiene ninguna reserva confirmada.
 */
@Entity('clientes')
export class Cliente {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ length: 100 })
  nombre: string;

  @Column({ length: 100 })
  apellido: string;

  /** Normalizado a minúsculas. */
  @Column({ unique: true, length: 255 })
  email: string;

  @Column({ length: 50 })
  telefono: string;

  @Column({ default: true })
  activo: boolean;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}
