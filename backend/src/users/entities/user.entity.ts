import { Exclude } from 'class-transformer';
import {
  Column,
  CreateDateColumn,
  Entity,
  JoinTable,
  ManyToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { Role } from '../../roles/entities/role.entity';

@Entity('users')
export class User {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ unique: true })
  email: string;

  /** Nunca se selecciona por defecto ni se serializa en respuestas. */
  @Exclude()
  @Column({ name: 'password_hash', select: false })
  passwordHash: string;

  @Column()
  nombre: string;

  @Column()
  apellido: string;

  @Column({ default: true })
  activo: boolean;

  /** Tiene una contraseña que puso otro (al crearlo o al cambiársela). */
  @Column({ name: 'debe_cambiar_password', default: false })
  debeCambiarPassword: boolean;

  /**
   * Va dentro de cada access token. Al incrementarlo, todos los access
   * tokens emitidos antes dejan de valer al instante (ver JwtStrategy).
   */
  @Exclude()
  @Column({ name: 'token_version', default: 0 })
  tokenVersion: number;

  @ManyToMany(() => Role, { eager: true })
  @JoinTable({
    name: 'user_roles',
    joinColumn: { name: 'user_id' },
    inverseJoinColumn: { name: 'role_id' },
  })
  roles: Role[];

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;
}
