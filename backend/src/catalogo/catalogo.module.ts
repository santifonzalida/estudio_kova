import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import {
  CatalogoAdminController,
  CatalogoPublicController,
} from './catalogo.controller';
import { CatalogoService } from './catalogo.service';
import { Categoria } from './entities/categoria.entity';
import { Servicio } from './entities/servicio.entity';

@Module({
  imports: [TypeOrmModule.forFeature([Categoria, Servicio])],
  controllers: [CatalogoPublicController, CatalogoAdminController],
  providers: [CatalogoService],
  exports: [CatalogoService],
})
export class CatalogoModule {}
