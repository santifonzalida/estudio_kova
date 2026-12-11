import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { DataSource } from 'typeorm';
import { AppModule } from '../app.module';
import { ROLE_ADMIN } from '../roles/roles.constants';
import { RolesService } from '../roles/roles.service';
import { UsersService } from '../users/users.service';
import { seedCatalogo } from './seed-catalogo';

/**
 * Sincroniza roles/permisos por defecto, crea el primer admin y carga el
 * catálogo base (categorías y la Clase de Pilates).
 * Idempotente: se puede correr varias veces sin duplicar datos.
 *   npm run seed
 */
async function seed() {
  const logger = new Logger('Seed');
  const app = await NestFactory.createApplicationContext(AppModule, {
    logger: ['error', 'warn'],
  });
  // El logger del contexto filtra "log"; se reactiva para los mensajes del seed.
  Logger.overrideLogger(['log', 'error', 'warn']);

  try {
    const config = app.get(ConfigService);
    const roles = app.get(RolesService);
    const users = app.get(UsersService);

    await roles.syncDefaults();
    logger.log('Roles y permisos sincronizados');

    const email = config.get<string>('ADMIN_EMAIL');
    const password = config.get<string>('ADMIN_PASSWORD');
    if (!email || !password) {
      throw new Error('Faltan ADMIN_EMAIL y/o ADMIN_PASSWORD en el .env');
    }

    if (await users.findByEmail(email)) {
      logger.log(`El admin ${email} ya existe, no se modifica`);
    } else {
      await users.create(
        {
          email,
          password,
          nombre: config.get<string>('ADMIN_NOMBRE', 'Admin'),
          apellido: config.get<string>('ADMIN_APELLIDO', 'Estudio Kova'),
        },
        [await roles.findByName(ROLE_ADMIN)],
      );
      logger.log(`Admin ${email} creado`);
    }

    const creados = await seedCatalogo(app.get(DataSource));
    logger.log(
      creados.length
        ? `Catálogo: creado ${creados.join(', ')}`
        : 'Catálogo base ya cargado',
    );
  } finally {
    await app.close();
  }
}

seed().catch((err) => {
  console.error(err);
  process.exit(1);
});
