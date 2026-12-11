import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Cliente } from '../clientes/entities/cliente.entity';
import { Reserva } from './entities/reserva.entity';

/**
 * Por ahora solo registra las entidades. El flujo de reserva (crear, correo,
 * confirmar, cancelar, vencer) se implementa en la siguiente fase.
 */
@Module({
  imports: [TypeOrmModule.forFeature([Reserva, Cliente])],
  exports: [TypeOrmModule],
})
export class ReservasModule {}
