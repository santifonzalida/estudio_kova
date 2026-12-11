import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Servicio } from '../catalogo/entities/servicio.entity';
import { Profesional } from '../profesionales/entities/profesional.entity';
import { ReservasModule } from '../reservas/reservas.module';
import {
  ClasesAdminController,
  ClasesPublicController,
} from './clases.controller';
import { ClasesService } from './clases.service';
import { Clase } from './entities/clase.entity';
import { SerieClase } from './entities/serie-clase.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([Clase, SerieClase, Servicio, Profesional]),
    ReservasModule,
  ],
  controllers: [ClasesPublicController, ClasesAdminController],
  providers: [ClasesService],
  exports: [ClasesService],
})
export class ClasesModule {}
