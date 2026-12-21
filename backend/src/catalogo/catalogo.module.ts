import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import {
  CatalogoAdminController,
  CatalogoPublicController,
} from './catalogo.controller';
import { CatalogoService } from './catalogo.service';
import { Categoria } from './entities/categoria.entity';
import { PlanPilates } from './entities/plan-pilates.entity';
import { Servicio } from './entities/servicio.entity';

@Module({
  imports: [TypeOrmModule.forFeature([Categoria, Servicio, PlanPilates])],
  controllers: [CatalogoPublicController, CatalogoAdminController],
  providers: [CatalogoService],
  exports: [CatalogoService],
})
export class CatalogoModule {}
