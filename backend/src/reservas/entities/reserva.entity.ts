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
import { Inscripcion } from '../../alumnos/entities/inscripcion.entity';
import { Servicio } from '../../catalogo/entities/servicio.entity';
import { Clase } from '../../clases/entities/clase.entity';
import { Cliente } from '../../clientes/entities/cliente.entity';
import { Profesional } from '../../profesionales/entities/profesional.entity';

export enum EstadoReserva {
  PENDIENTE = 'PENDIENTE',
  CONFIRMADA = 'CONFIRMADA',
  VENCIDA = 'VENCIDA',
  CANCELADA = 'CANCELADA',
}

/** Estados que ocupan lugar en una clase. */
export const ESTADOS_ACTIVOS = [
  EstadoReserva.PENDIENTE,
  EstadoReserva.CONFIRMADA,
] as const;

export enum OrigenAccion {
  CLIENTE = 'CLIENTE',
  ADMIN = 'ADMIN',
}

/**
 * Reserva individual. Para un servicio CLASE apunta a una clase; para un
 * TURNO (estética) usa servicio + profesional + inicio/fin sin clase. inicio/fin se copian de la clase para consultar ambos igual.
 */
@Entity('reservas')
@Index(['estado', 'venceEn'])
@Index(['profesionalId', 'inicio'])
@Index(['inscripcionId'])
@Index(['claseId', 'clienteId'], {
  unique: true,
  where: `"clase_id" IS NOT NULL AND "estado" IN ('PENDIENTE', 'CONFIRMADA')`,
})
export class Reserva {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'clase_id', type: 'int', nullable: true })
  claseId: number | null;

  @ManyToOne(() => Clase, { onDelete: 'RESTRICT', nullable: true })
  @JoinColumn({ name: 'clase_id' })
  clase: Clase | null;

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

  @Column({ name: 'cliente_id' })
  clienteId: string;

  @ManyToOne(() => Cliente, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'cliente_id' })
  cliente: Cliente;

  @Column({ type: 'timestamptz' })
  inicio: Date;

  @Column({ type: 'timestamptz' })
  fin: Date;

  /**
   * Solo turnos: minutos después de `fin` en que la profesional sigue ocupada.
   * Es una copia del servicio: cambiarlo no mueve lo ya reservado.
   */
  @Column({ name: 'margen_min', type: 'int', default: 0 })
  margenMin: number;

  @Column({
    type: 'enum',
    enum: EstadoReserva,
    enumName: 'estado_reserva',
    default: EstadoReserva.PENDIENTE,
  })
  estado: EstadoReserva;

  /**
   * Reserva fija de un alumno de Pilates: la creó su inscripción. Las demás
   * (sueltas, de prueba o turnos) no tienen.
   */
  @Column({ name: 'inscripcion_id', type: 'uuid', nullable: true })
  inscripcionId: string | null;

  @ManyToOne(() => Inscripcion, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'inscripcion_id' })
  inscripcion: Inscripcion | null;

  /** Casilla "Es mi primera clase en el estudio". */
  @Column({ name: 'primera_vez', default: false })
  primeraVez: boolean;

  /** SHA-256 de los tokens del correo (nunca el token en claro). */
  @Index({ unique: true })
  @Column({ name: 'token_confirmacion_hash', length: 64 })
  tokenConfirmacionHash: string;

  @Index({ unique: true })
  @Column({ name: 'token_cancelacion_hash', length: 64 })
  tokenCancelacionHash: string;

  /** Si sigue PENDIENTE a esta hora, vence y libera el lugar. */
  @Column({ name: 'vence_en', type: 'timestamptz' })
  venceEn: Date;

  @Column({ name: 'confirmada_en', type: 'timestamptz', nullable: true })
  confirmadaEn: Date | null;

  @Column({
    name: 'confirmada_por',
    type: 'enum',
    enum: OrigenAccion,
    enumName: 'origen_accion',
    nullable: true,
  })
  confirmadaPor: OrigenAccion | null;

  @Column({ name: 'cancelada_en', type: 'timestamptz', nullable: true })
  canceladaEn: Date | null;

  @Column({
    name: 'cancelada_por',
    type: 'enum',
    enum: OrigenAccion,
    enumName: 'origen_accion',
    nullable: true,
  })
  canceladaPor: OrigenAccion | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}
