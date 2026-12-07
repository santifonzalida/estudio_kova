import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';

@Entity('permissions')
export class Permission {
  @PrimaryGeneratedColumn()
  id: number;

  /** Identificador estable, ej: "users.read" */
  @Column({ unique: true })
  name: string;

  @Column({ nullable: true })
  description?: string;
}
