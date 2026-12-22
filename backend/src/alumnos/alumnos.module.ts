import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ClasesModule } from '../clases/clases.module';
import { ReservasModule } from '../reservas/reservas.module';
import { AlumnosAdminController } from './alumnos.controller';
import { AlumnosService } from './alumnos.service';
import { CuotasService } from './cuotas.service';
import { Cuota } from './entities/cuota.entity';
import { Inscripcion } from './entities/inscripcion.entity';
import { SeriesService } from './series.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([Inscripcion, Cuota]),
    ClasesModule,
    ReservasModule,
  ],
  controllers: [AlumnosAdminController],
  providers: [AlumnosService, SeriesService, CuotasService],
})
export class AlumnosModule {}
