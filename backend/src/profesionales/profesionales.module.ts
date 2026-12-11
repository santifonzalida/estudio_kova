import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Servicio } from '../catalogo/entities/servicio.entity';
import { Profesional } from './entities/profesional.entity';
import {
  ProfesionalesAdminController,
  ProfesionalesPublicController,
} from './profesionales.controller';
import { ProfesionalesService } from './profesionales.service';

@Module({
  imports: [TypeOrmModule.forFeature([Profesional, Servicio])],
  controllers: [ProfesionalesPublicController, ProfesionalesAdminController],
  providers: [ProfesionalesService],
  exports: [ProfesionalesService],
})
export class ProfesionalesModule {}
