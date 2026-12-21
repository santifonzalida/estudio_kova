import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Put,
} from '@nestjs/common';
import { Public, RequirePermissions } from '../auth/decorators/auth.decorators';
import { PERMISSIONS } from '../roles/roles.constants';
import { CatalogoService } from './catalogo.service';
import {
  CreateCategoriaDto,
  CreateServicioDto,
  DatosClasePilatesDto,
  OrdenarCategoriasDto,
  PreciosPlanesDto,
  UpdateCategoriaDto,
  UpdateServicioDto,
} from './dto/catalogo.dto';

@Public()
@Controller('public')
export class CatalogoPublicController {
  constructor(private readonly catalogo: CatalogoService) {}

  @Get('categorias')
  categorias() {
    return this.catalogo.catalogoPublico();
  }

  @Get('servicios/:id')
  servicio(@Param('id', ParseIntPipe) id: number) {
    return this.catalogo.servicioPublico(id);
  }
}

@Controller('admin')
export class CatalogoAdminController {
  constructor(private readonly catalogo: CatalogoService) {}

  @RequirePermissions(PERMISSIONS.SERVICIOS_READ)
  @Get('categorias')
  categorias() {
    return this.catalogo.listarCategorias();
  }

  @RequirePermissions(PERMISSIONS.SERVICIOS_WRITE)
  @Post('categorias')
  crearCategoria(@Body() dto: CreateCategoriaDto) {
    return this.catalogo.crearCategoria(dto);
  }

  @RequirePermissions(PERMISSIONS.SERVICIOS_WRITE)
  @Put('categorias/orden')
  ordenarCategorias(@Body() dto: OrdenarCategoriasDto) {
    return this.catalogo.ordenarCategorias(dto.ids);
  }

  @RequirePermissions(PERMISSIONS.SERVICIOS_WRITE)
  @Patch('categorias/:id')
  actualizarCategoria(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateCategoriaDto,
  ) {
    return this.catalogo.actualizarCategoria(id, dto);
  }

  @RequirePermissions(PERMISSIONS.SERVICIOS_READ)
  @Get('servicios')
  servicios() {
    return this.catalogo.listarServicios();
  }

  @RequirePermissions(PERMISSIONS.SERVICIOS_READ)
  @Get('servicios/:id')
  servicio(@Param('id', ParseIntPipe) id: number) {
    return this.catalogo.buscarServicio(id);
  }

  /** Para avisar antes de desactivarlo. */
  @RequirePermissions(PERMISSIONS.SERVICIOS_READ)
  @Get('servicios/:id/impacto')
  impactoDesactivar(@Param('id', ParseIntPipe) id: number) {
    return this.catalogo.impactoDesactivar(id);
  }

  @RequirePermissions(PERMISSIONS.SERVICIOS_WRITE)
  @Post('servicios')
  crearServicio(@Body() dto: CreateServicioDto) {
    return this.catalogo.crearServicio(dto);
  }

  @RequirePermissions(PERMISSIONS.SERVICIOS_WRITE)
  @Patch('servicios/:id')
  actualizarServicio(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateServicioDto,
  ) {
    return this.catalogo.actualizarServicio(id, dto);
  }

  // ---------- La clase de Pilates (área Pilates) ----------

  @RequirePermissions(PERMISSIONS.CLASES_READ)
  @Get('pilates/clase')
  clasePilates() {
    return this.catalogo.clasePilates();
  }

  @RequirePermissions(PERMISSIONS.CLASES_WRITE)
  @Patch('pilates/clase')
  editarClasePilates(@Body() dto: DatosClasePilatesDto) {
    return this.catalogo.editarClasePilates(dto);
  }

  @RequirePermissions(PERMISSIONS.CLASES_READ)
  @Get('pilates/planes')
  planesPilates() {
    return this.catalogo.listarPlanes();
  }

  @RequirePermissions(PERMISSIONS.CLASES_WRITE)
  @Put('pilates/planes')
  editarPreciosPlanes(@Body() dto: PreciosPlanesDto) {
    return this.catalogo.editarPreciosPlanes(dto);
  }
}
