import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
} from '@nestjs/common';
import { Public, RequirePermissions } from '../auth/decorators/auth.decorators';
import { PERMISSIONS } from '../roles/roles.constants';
import {
  CreateProfesionalDto,
  UpdateProfesionalDto,
} from './dto/profesional.dto';
import { ProfesionalesService } from './profesionales.service';

@Public()
@Controller('public/profesionales')
export class ProfesionalesPublicController {
  constructor(private readonly profesionales: ProfesionalesService) {}

  @Get()
  listar() {
    return this.profesionales.listarPublico();
  }
}

@Controller('admin/profesionales')
export class ProfesionalesAdminController {
  constructor(private readonly profesionales: ProfesionalesService) {}

  @RequirePermissions(PERMISSIONS.PROFESIONALES_READ)
  @Get()
  listar() {
    return this.profesionales.listarAdmin();
  }

  @RequirePermissions(PERMISSIONS.PROFESIONALES_READ)
  @Get(':id')
  detalle(@Param('id', ParseIntPipe) id: number) {
    return this.profesionales.detalleAdmin(id);
  }

  @RequirePermissions(PERMISSIONS.PROFESIONALES_WRITE)
  @Post()
  crear(@Body() dto: CreateProfesionalDto) {
    return this.profesionales.crear(dto);
  }

  @RequirePermissions(PERMISSIONS.PROFESIONALES_WRITE)
  @Patch(':id')
  actualizar(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateProfesionalDto,
  ) {
    return this.profesionales.actualizar(id, dto);
  }
}
