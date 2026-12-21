import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { ScheduleModule } from '@nestjs/schedule';
import { ThrottlerModule } from '@nestjs/throttler';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AgendaModule } from './agenda/agenda.module';
import { AlumnosModule } from './alumnos/alumnos.module';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { AuthModule } from './auth/auth.module';
import { CatalogoModule } from './catalogo/catalogo.module';
import { ClasesModule } from './clases/clases.module';
import { ClientesModule } from './clientes/clientes.module';
import { DashboardModule } from './dashboard/dashboard.module';
import { connectionOptions, MIGRATIONS_GLOB } from './database/data-source';
import { ProfesionalesModule } from './profesionales/profesionales.module';
import { ReservasModule } from './reservas/reservas.module';
import { RolesModule } from './roles/roles.module';
import { UsersModule } from './users/users.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        ...connectionOptions(),
        autoLoadEntities: true,
        // El esquema se maneja solo con migraciones (src/database/migrations).
        synchronize: false,
        migrations: [MIGRATIONS_GLOB],
        migrationsRun:
          config.get<string>('DB_MIGRATIONS_RUN', 'true') === 'true',
      }),
    }),
    // Límite global por IP: 100 requests por minuto (auth tiene uno más estricto)
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: 100 }]),
    ScheduleModule.forRoot(),
    UsersModule,
    RolesModule,
    AuthModule,
    CatalogoModule,
    ProfesionalesModule,
    ClasesModule,
    AgendaModule,
    ReservasModule,
    ClientesModule,
    AlumnosModule,
    DashboardModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
