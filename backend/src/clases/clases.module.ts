import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Servicio } from '../catalogo/entities/servicio.entity';
import { Profesional } from '../profesionales/entities/profesional.entity';
import {
  ClasesAdminController,
  ClasesPublicController,
} from './clases.controller';
import { ClasesService } from './clases.service';
import { Clase } from './entities/clase.entity';
import { SerieClase } from './entities/serie-clase.entity';
import { Reserva } from '../reservas/entities/reserva.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Clase,
      SerieClase,
      Servicio,
      Profesional,
      Reserva,
    ]),
  ],
  controllers: [ClasesPublicController, ClasesAdminController],
  providers: [ClasesService],
  exports: [ClasesService],
})
export class ClasesModule {}
