import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
} from '@nestjs/common';
import { AuthUser } from '../auth/auth.types';
import {
  CurrentUser,
  RequirePermissions,
} from '../auth/decorators/auth.decorators';
import { PERMISSIONS } from '../roles/roles.constants';
import { CrearUsuarioDto, EditarUsuarioDto } from './dto/usuario-admin.dto';
import { UsuariosAdminService } from './usuarios-admin.service';

@Controller('admin/usuarios')
export class UsersController {
  constructor(private readonly usuarios: UsuariosAdminService) {}

  @RequirePermissions(PERMISSIONS.USERS_READ)
  @Get()
  listar() {
    return this.usuarios.listar();
  }

  @RequirePermissions(PERMISSIONS.USERS_WRITE)
  @Post()
  crear(@Body() dto: CrearUsuarioDto) {
    return this.usuarios.crear(dto);
  }

  @RequirePermissions(PERMISSIONS.USERS_WRITE)
  @Patch(':id')
  editar(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: EditarUsuarioDto,
    @CurrentUser() actor: AuthUser,
  ) {
    return this.usuarios.editar(id, dto, actor.id);
  }
}
