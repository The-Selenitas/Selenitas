import type { DataSourceOptions } from 'typeorm';
import type { ConfigService } from '@nestjs/config';
import type {
  AppConfiguration,
  DatabaseConfig,
} from '../config/configuration.js';
import { TenantEntity } from '../modules/tenants/entities/tenant.entity.js';
import { UserEntity } from '../modules/auth/entities/user.entity.js';
import { BranchEntity } from '../modules/branches/entities/branch.entity.js';
import { InitialArkadSchema1766700000000 } from '../migrations/1766700000000-InitialArkadSchema.js';

/**
 * Registro explícito de entidades y migraciones (fuente única de verdad).
 *
 * Se listan por clase en lugar de globs sobre `dist` porque:
 * - funcionan igual en `dist` (Node ESM) y en `src` (Vitest / scripts TS sin build previo);
 * - evitan fallos de rutas con `\` en Windows frente a `/` en Linux;
 * - `AppDataSource` (CLI) y `DatabaseModule` (runtime) cargan exactamente lo mismo.
 *
 * Al crear una entidad o migración nueva, añádela a estos arrays.
 */
export const APP_ENTITIES = [TenantEntity, UserEntity, BranchEntity];

export const APP_MIGRATIONS = [InitialArkadSchema1766700000000];

/**
 * Construye las opciones de TypeORM compartidas por la aplicación NestJS y la CLI
 * de migraciones (`data-source.ts`).
 *
 * `synchronize` está fijado en `false` siempre (ADR-001 §3 / contratos).
 */
export function buildTypeOrmOptions(
  config: Pick<AppConfiguration, 'database' | 'typeorm'>,
): DataSourceOptions {
  const { database, typeorm } = config;
  return {
    type: 'postgres',
    ...(database.url ? { url: database.url } : {}),
    host: database.host,
    port: database.port,
    username: database.username,
    password: database.password,
    database: database.database,
    ssl: database.ssl,
    entities: [...APP_ENTITIES],
    migrations: [...APP_MIGRATIONS],
    synchronize: false,
    logging: typeorm.logging,
    migrationsRun: typeorm.migrationsRun,
  };
}

function readDatabaseConfig(configService: ConfigService): DatabaseConfig {
  return {
    url: configService.get<string>('database.url') || undefined,
    host: configService.get<string>('database.host', 'localhost'),
    port: configService.get<number>('database.port', 5432),
    username: configService.get<string>('database.username', 'postgres'),
    password: configService.get<string>('database.password', 'postgres'),
    database: configService.get<string>('database.database', 'arkad'),
    ssl: configService.get<boolean>('database.ssl', false),
  };
}

/** Factoría de `TypeOrmModule.forRootAsync` (misma configuración que la CLI). */
export function typeormConfig(configService: ConfigService): DataSourceOptions {
  return buildTypeOrmOptions({
    database: readDatabaseConfig(configService),
    typeorm: {
      migrationsRun: configService.get<boolean>('typeorm.migrationsRun', false),
      synchronize: false,
      logging: configService.get<boolean>('typeorm.logging', false),
    },
  });
}
