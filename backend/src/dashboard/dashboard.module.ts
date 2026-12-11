import { Module } from '@nestjs/common';
import { ClasesModule } from '../clases/clases.module';
import { ReservasModule } from '../reservas/reservas.module';
import { DashboardController } from './dashboard.controller';
import { DashboardService } from './dashboard.service';

@Module({
  imports: [ClasesModule, ReservasModule],
  controllers: [DashboardController],
  providers: [DashboardService],
})
export class DashboardModule {}
