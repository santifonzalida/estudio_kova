import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { Public, RequirePermissions } from '../auth/decorators/auth.decorators';
import { PERMISSIONS } from '../roles/roles.constants';
import { ClasesService } from './clases.service';
import {
  CreateClaseDto,
  ListarClasesPublicQuery,
  ListarClasesQuery,
  UpdateClaseDto,
} from './dto/clase.dto';

@Public()
@Controller('public/clases')
export class ClasesPublicController {
  constructor(private readonly clases: ClasesService) {}

  @Get()
  listar(@Query() q: ListarClasesPublicQuery) {
    return this.clases.listarPublico(q);
  }
}

@Controller('admin/clases')
export class ClasesAdminController {
  constructor(private readonly clases: ClasesService) {}

  @RequirePermissions(PERMISSIONS.CLASES_READ)
  @Get()
  listar(@Query() q: ListarClasesQuery) {
    return this.clases.listarAdmin(q);
  }

  @RequirePermissions(PERMISSIONS.CLASES_READ)
  @Get(':id')
  detalle(@Param('id', ParseIntPipe) id: number) {
    return this.clases.detalle(id);
  }

  @RequirePermissions(PERMISSIONS.CLASES_WRITE)
  @Post()
  crear(@Body() dto: CreateClaseDto) {
    return this.clases.crear(dto);
  }

  @RequirePermissions(PERMISSIONS.CLASES_WRITE)
  @Patch(':id')
  actualizar(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateClaseDto,
  ) {
    return this.clases.actualizar(id, dto);
  }
}
