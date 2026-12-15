import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { Public, RequirePermissions } from '../auth/decorators/auth.decorators';
import { PERMISSIONS } from '../roles/roles.constants';
import { AgendaService } from './agenda.service';
import {
  CrearBloqueoDto,
  GuardarHorariosDto,
  HorariosDelDiaQuery,
  ListarBloqueosQuery,
  TurnosDisponiblesQuery,
} from './dto/agenda.dto';

@Public()
@Controller('public/turnos')
export class AgendaPublicController {
  constructor(private readonly agenda: AgendaService) {}

  @Get()
  disponibles(@Query() q: TurnosDisponiblesQuery) {
    return this.agenda.disponibles(q);
  }
}

@Controller('admin')
export class AgendaAdminController {
  constructor(private readonly agenda: AgendaService) {}

  @RequirePermissions(PERMISSIONS.PROFESIONALES_READ)
  @Get('profesionales/:id/horarios')
  horarios(@Param('id', ParseIntPipe) id: number) {
    return this.agenda.horarios(id);
  }

  @RequirePermissions(PERMISSIONS.PROFESIONALES_WRITE)
  @Put('profesionales/:id/horarios')
  guardarHorarios(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: GuardarHorariosDto,
  ) {
    return this.agenda.guardarHorarios(id, dto.franjas);
  }

  @RequirePermissions(PERMISSIONS.RESERVAS_WRITE)
  @Get('turnos/disponibles')
  disponibles(@Query() q: HorariosDelDiaQuery) {
    return this.agenda.disponiblesAdmin(q);
  }

  @RequirePermissions(PERMISSIONS.PROFESIONALES_READ)
  @Get('bloqueos')
  bloqueos(@Query() q: ListarBloqueosQuery) {
    return this.agenda.bloqueos(q);
  }

  @RequirePermissions(PERMISSIONS.PROFESIONALES_WRITE)
  @Post('bloqueos')
  crearBloqueo(@Body() dto: CrearBloqueoDto) {
    return this.agenda.crearBloqueo(dto);
  }

  @RequirePermissions(PERMISSIONS.PROFESIONALES_WRITE)
  @Delete('bloqueos/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  borrarBloqueo(@Param('id', ParseIntPipe) id: number) {
    return this.agenda.borrarBloqueo(id);
  }
}
