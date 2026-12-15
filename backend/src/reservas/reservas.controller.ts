import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  ParseUUIDPipe,
  Post,
  Query,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { Public, RequirePermissions } from '../auth/decorators/auth.decorators';
import { PERMISSIONS } from '../roles/roles.constants';
import {
  AgregarTurnoDto,
  CrearReservaDto,
  CrearTurnoDto,
  DatosClienteDto,
  ListarReservasQuery,
  ListarTurnosQuery,
  TokenDto,
} from './dto/reserva.dto';
import { ReservasService } from './reservas.service';

/** Endpoints públicos con datos personales o tokens: 10 por minuto por IP. */
const PUBLIC_THROTTLE = { default: { limit: 10, ttl: 60_000 } };

@Public()
@Throttle(PUBLIC_THROTTLE)
@Controller('public/reservas')
export class ReservasPublicController {
  constructor(private readonly reservas: ReservasService) {}

  @Post()
  crear(@Body() dto: CrearReservaDto) {
    return this.reservas.crear(dto);
  }

  /** Reserva de un servicio TURNO, sin clase. */
  @Post('turnos')
  crearTurno(@Body() dto: CrearTurnoDto) {
    return this.reservas.crearTurno(dto);
  }

  /**
   * POST y no GET: los antivirus de correo abren los enlaces para revisarlos;
   * con GET confirmarían reservas solos. El enlace abre una página del
   * frontend, que es la que hace este POST.
   */
  @Post('confirmar')
  @HttpCode(HttpStatus.OK)
  confirmar(@Body() dto: TokenDto) {
    return this.reservas.confirmar(dto.token);
  }

  @Post('cancelar')
  @HttpCode(HttpStatus.OK)
  cancelar(@Body() dto: TokenDto) {
    return this.reservas.cancelar(dto.token);
  }
}

@Controller('admin')
export class ReservasAdminController {
  constructor(private readonly reservas: ReservasService) {}

  @RequirePermissions(PERMISSIONS.RESERVAS_READ)
  @Get('reservas')
  listar(@Query() q: ListarReservasQuery) {
    return this.reservas.listar(q);
  }

  @RequirePermissions(PERMISSIONS.RESERVAS_WRITE)
  @Post('reservas/:id/confirmar')
  @HttpCode(HttpStatus.OK)
  confirmar(@Param('id', ParseUUIDPipe) id: string) {
    return this.reservas.confirmarAdmin(id);
  }

  @RequirePermissions(PERMISSIONS.RESERVAS_WRITE)
  @Post('reservas/:id/cancelar')
  @HttpCode(HttpStatus.OK)
  cancelar(@Param('id', ParseUUIDPipe) id: string) {
    return this.reservas.cancelarAdmin(id);
  }

  @RequirePermissions(PERMISSIONS.RESERVAS_WRITE)
  @Post('reservas/:id/reenviar')
  @HttpCode(HttpStatus.OK)
  reenviar(@Param('id', ParseUUIDPipe) id: string) {
    return this.reservas.reenviar(id);
  }

  @RequirePermissions(PERMISSIONS.RESERVAS_READ)
  @Get('turnos')
  listarTurnos(@Query() q: ListarTurnosQuery) {
    return this.reservas.listarTurnos(q);
  }

  @RequirePermissions(PERMISSIONS.RESERVAS_WRITE)
  @Post('turnos')
  agregarTurno(@Body() dto: AgregarTurnoDto) {
    return this.reservas.agregarTurno(dto);
  }

  @RequirePermissions(PERMISSIONS.RESERVAS_WRITE)
  @Post('clases/:id/reservas')
  agregarAlumno(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: DatosClienteDto,
  ) {
    return this.reservas.agregarAlumno(id, dto);
  }

  @RequirePermissions(PERMISSIONS.CLASES_WRITE, PERMISSIONS.RESERVAS_WRITE)
  @Post('clases/:id/cancelar')
  @HttpCode(HttpStatus.OK)
  cancelarClase(@Param('id', ParseIntPipe) id: number) {
    return this.reservas.cancelarClase(id);
  }
}
