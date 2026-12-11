import 'dotenv/config';
import { join } from 'path';
import { DataSource, DataSourceOptions } from 'typeorm';

/** Conexión compartida por la app y por el CLI de migraciones. */
export function connectionOptions(env: NodeJS.ProcessEnv = process.env) {
  return {
    type: 'postgres' as const,
    host: env.DB_HOST ?? 'localhost',
    port: Number(env.DB_PORT ?? 5432),
    username: env.DB_USERNAME,
    password: env.DB_PASSWORD,
    database: env.DB_NAME ?? 'estudio_kova',
  };
}

export const MIGRATIONS_GLOB = join(__dirname, 'migrations', '*.{ts,js}');

/**
 * Usado por el CLI de TypeORM:
 *   npm run migration:generate -- src/database/migrations/NombreDelCambio
 *   npm run migration:run
 *   npm run migration:revert
 */
export default new DataSource({
  ...connectionOptions(),
  entities: [join(__dirname, '..', '**', '*.entity.{ts,js}')],
  migrations: [MIGRATIONS_GLOB],
} satisfies DataSourceOptions);
