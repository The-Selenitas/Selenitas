import { DataSource, type DataSourceOptions } from 'typeorm';
import configuration from '../config/configuration.js';

/**
 * DataSource autónomo para ejecutar migraciones TypeORM desde la CLI
 * (`npm run migration:run`), independiente del ciclo de vida de NestJS.
 *
 * Usa exactamente la misma configuración que `DatabaseModule` y mantiene
 * `synchronize: false` en todos los entornos (ADR-001 / en-002).
 */
export function createAppDataSourceOptions(): DataSourceOptions {
  const config = configuration();
  return {
    type: 'postgres',
    host: config.database.host,
    port: config.database.port,
    username: config.database.username,
    password: config.database.password,
    database: config.database.database,
    entities: ['dist/**/*.entity{.ts,.js}'],
    migrations: ['dist/migrations/*{.ts,.js}'],
    synchronize: false,
    logging: config.typeorm.logging,
  };
}

export const AppDataSource = new DataSource(createAppDataSourceOptions());
