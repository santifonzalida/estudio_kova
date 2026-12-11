import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ClasesModule } from '../clases/clases.module';
import { Cliente } from '../clientes/entities/cliente.entity';
import { Reserva } from './entities/reserva.entity';
import { LogNotificador, Notificador } from './notificador';
import {
  ReservasAdminController,
  ReservasPublicController,
} from './reservas.controller';
import { ReservasService } from './reservas.service';

@Module({
  imports: [TypeOrmModule.forFeature([Reserva, Cliente]), ClasesModule],
  controllers: [ReservasPublicController, ReservasAdminController],
  providers: [
    ReservasService,
    // Para enviar correos de verdad, reemplazar por otra implementación.
    { provide: Notificador, useClass: LogNotificador },
  ],
  exports: [ReservasService],
})
export class ReservasModule {}
