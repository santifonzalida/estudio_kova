import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AlumnosAdminController } from './alumnos.controller';
import { AlumnosService } from './alumnos.service';
import { Inscripcion } from './entities/inscripcion.entity';

@Module({
  imports: [TypeOrmModule.forFeature([Inscripcion])],
  controllers: [AlumnosAdminController],
  providers: [AlumnosService],
})
export class AlumnosModule {}
