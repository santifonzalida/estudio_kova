import { Controller, Get } from '@nestjs/common';
import { RequirePermissions } from '../auth/decorators/auth.decorators';
import { PERMISSIONS } from '../roles/roles.constants';
import { DashboardService } from './dashboard.service';

@Controller('admin/dashboard')
export class DashboardController {
  constructor(private readonly dashboard: DashboardService) {}

  @RequirePermissions(PERMISSIONS.CLASES_READ, PERMISSIONS.RESERVAS_READ)
  @Get()
  resumen() {
    return this.dashboard.resumen();
  }
}
