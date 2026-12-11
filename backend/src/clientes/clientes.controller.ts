import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { RequirePermissions } from '../auth/decorators/auth.decorators';
import { PERMISSIONS } from '../roles/roles.constants';
import { ClientesService } from './clientes.service';
import {
  CreateClienteDto,
  ListarClientesQuery,
  UpdateClienteDto,
} from './dto/cliente.dto';

/** Pantalla "Alumnos" del panel. */
@Controller('admin/clientes')
export class ClientesAdminController {
  constructor(private readonly clientes: ClientesService) {}

  @RequirePermissions(PERMISSIONS.CLIENTES_READ)
  @Get()
  listar(@Query() q: ListarClientesQuery) {
    return this.clientes.listar(q);
  }

  @RequirePermissions(PERMISSIONS.CLIENTES_READ)
  @Get(':id')
  ficha(@Param('id', ParseUUIDPipe) id: string) {
    return this.clientes.ficha(id);
  }

  @RequirePermissions(PERMISSIONS.CLIENTES_WRITE)
  @Post()
  crear(@Body() dto: CreateClienteDto) {
    return this.clientes.crear(dto);
  }

  @RequirePermissions(PERMISSIONS.CLIENTES_WRITE)
  @Patch(':id')
  actualizar(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateClienteDto,
  ) {
    return this.clientes.actualizar(id, dto);
  }
}
