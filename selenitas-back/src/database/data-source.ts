import { DataSource, type DataSourceOptions } from 'typeorm';
import configuration from '../config/configuration.js';
import { buildTypeOrmOptions } from './typeorm.config.js';

/**
 * DataSource autónomo para ejecutar migraciones TypeORM desde la CLI
 * (`npm run migration:run`), independiente del ciclo de vida de NestJS.
 *
 * Usa exactamente el mismo builder que `DatabaseModule` (`buildTypeOrmOptions`)
 * y mantiene `synchronize: false` y `migrationsRun: false` (las migraciones solo
 * se ejecutan de forma explícita con `npm run migration:run`).
 */
export function createAppDataSourceOptions(): DataSourceOptions {
  return {
    ...buildTypeOrmOptions(configuration()),
    synchronize: false,
    migrationsRun: false,
  };
}

export const AppDataSource = new DataSource(createAppDataSourceOptions());
