import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  ParseUUIDPipe,
  Patch,
  Post,
} from '@nestjs/common';
import { RequirePermissions } from '../auth/decorators/auth.decorators';
import { PERMISSIONS } from '../roles/roles.constants';
import { AlumnosService } from './alumnos.service';
import {
  BajaAlumnoDto,
  CrearAlumnoDto,
  EditarAlumnoDto,
  EditarSerieDto,
} from './dto/alumno.dto';
import { SeriesService } from './series.service';

/** Alumnos de Pilates: plan mensual y horarios fijos (área Pilates). */
@Controller('admin/pilates')
export class AlumnosAdminController {
  constructor(
    private readonly alumnos: AlumnosService,
    private readonly series: SeriesService,
  ) {}

  @RequirePermissions(PERMISSIONS.CLASES_READ)
  @Get('series/:id')
  serie(@Param('id', ParseIntPipe) id: number) {
    return this.series.buscar(id);
  }

  /** Cambia todas las clases que vienen de una serie semanal. */
  @RequirePermissions(PERMISSIONS.CLASES_WRITE)
  @Patch('series/:id')
  editarSerie(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: EditarSerieDto,
  ) {
    return this.series.editar(id, dto);
  }

  @RequirePermissions(PERMISSIONS.CLASES_READ)
  @Get('horarios')
  horarios() {
    return this.alumnos.horarios();
  }

  @RequirePermissions(PERMISSIONS.CLASES_READ)
  @Get('alumnos')
  listar() {
    return this.alumnos.listar();
  }

  @RequirePermissions(PERMISSIONS.CLASES_WRITE)
  @Post('alumnos')
  crear(@Body() dto: CrearAlumnoDto) {
    return this.alumnos.crear(dto);
  }

  @RequirePermissions(PERMISSIONS.CLASES_WRITE)
  @Patch('alumnos/:id')
  editar(@Param('id', ParseUUIDPipe) id: string, @Body() dto: EditarAlumnoDto) {
    return this.alumnos.editar(id, dto);
  }

  @RequirePermissions(PERMISSIONS.CLASES_WRITE)
  @Post('alumnos/:id/baja')
  @HttpCode(HttpStatus.OK)
  baja(@Param('id', ParseUUIDPipe) id: string, @Body() dto: BajaAlumnoDto) {
    return this.alumnos.baja(id, dto);
  }
}
