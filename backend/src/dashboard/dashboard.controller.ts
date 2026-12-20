import { Controller, Get, Query } from '@nestjs/common';
import { RequirePermissions } from '../auth/decorators/auth.decorators';
import { PERMISSIONS } from '../roles/roles.constants';
import { AgendaDiaQuery } from './dashboard.dto';
import { DashboardService } from './dashboard.service';

@Controller('admin')
export class DashboardController {
  constructor(private readonly dashboard: DashboardService) {}

  @RequirePermissions(PERMISSIONS.CLASES_READ)
  @Get('dashboard/pilates')
  pilates() {
    return this.dashboard.pilates();
  }

  @RequirePermissions(PERMISSIONS.TURNOS_READ)
  @Get('dashboard/turnos')
  turnos() {
    return this.dashboard.turnos();
  }

  @RequirePermissions(PERMISSIONS.TURNOS_READ)
  @Get('agenda')
  agenda(@Query() q: AgendaDiaQuery) {
    return this.dashboard.agenda(q.fecha);
  }
}
