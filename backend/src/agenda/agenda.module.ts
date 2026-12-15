import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import {
  AgendaAdminController,
  AgendaPublicController,
} from './agenda.controller';
import { AgendaService } from './agenda.service';
import { Bloqueo } from './entities/bloqueo.entity';
import { HorarioProfesional } from './entities/horario-profesional.entity';

/** Horarios de las profesionales, bloqueos y cálculo de turnos libres. */
@Module({
  imports: [TypeOrmModule.forFeature([HorarioProfesional, Bloqueo])],
  controllers: [AgendaPublicController, AgendaAdminController],
  providers: [AgendaService],
  exports: [AgendaService],
})
export class AgendaModule {}
