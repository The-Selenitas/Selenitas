import type { ConfigService } from '@nestjs/config';
import { DataSource } from 'typeorm';
import configuration from '../config/configuration.js';
import { BranchEntity } from '../modules/branches/entities/branch.entity.js';
import { TenantEntity } from '../modules/tenants/entities/tenant.entity.js';
import { UserEntity } from '../modules/auth/entities/user.entity.js';
import { InitialArkadSchema1766700000000 } from '../migrations/1766700000000-InitialArkadSchema.js';
import {
  APP_ENTITIES,
  APP_MIGRATIONS,
  buildTypeOrmOptions,
  typeormConfig,
} from './typeorm.config.js';
import { createAppDataSourceOptions } from './data-source.js';

describe('Configuración unificada de TypeORM y metadata de entidades (en-002)', () => {
  const makeConfigService = (
    values: Record<string, unknown> = {},
  ): ConfigService =>
    ({
      get: (key: string, defaultValue?: unknown) =>
        key in values ? values[key] : defaultValue,
    }) as ConfigService;

  it('fuerza synchronize=false en runtime aunque alguien inyecte true', () => {
    const opts = typeormConfig(
      makeConfigService({ 'typeorm.synchronize': true }),
    );
    expect(opts.synchronize).toBe(false);
    expect(opts.migrationsRun).toBe(false);
  });

  it('comparte entidades, migraciones y conexión entre runtime y CLI', () => {
    const runtimeOpts = typeormConfig(makeConfigService());
    const cliOpts = createAppDataSourceOptions();

    expect(APP_ENTITIES).toEqual([TenantEntity, UserEntity, BranchEntity]);
    expect(APP_MIGRATIONS).toEqual([InitialArkadSchema1766700000000]);
    expect(runtimeOpts.entities).toEqual(cliOpts.entities);
    expect(runtimeOpts.migrations).toEqual(cliOpts.migrations);
    expect(cliOpts.synchronize).toBe(false);
    expect(cliOpts.migrationsRun).toBe(false);
    expect(cliOpts.host).toBe(runtimeOpts.host);
    expect(cliOpts.port).toBe(runtimeOpts.port);
  });

  it('soporta DATABASE_URL y DATABASE_SSL para RDS/Aurora sin romper el builder', () => {
    const opts = buildTypeOrmOptions({
      database: {
        url: 'postgresql://user:pass@aurora-cluster.cluster-xyz.us-east-1.rds.amazonaws.com:5432/postgres',
        host: 'localhost',
        port: 5432,
        username: 'ignored',
        password: 'ignored',
        database: 'ignored',
        ssl: true,
      },
      typeorm: {
        synchronize: false,
        logging: false,
        migrationsRun: false,
      },
    });
    expect(opts).toMatchObject({
      url: 'postgresql://user:pass@aurora-cluster.cluster-xyz.us-east-1.rds.amazonaws.com:5432/postgres',
      ssl: true,
      synchronize: false,
    });
    expect(configuration().database.url).toBeUndefined();
  });

  it('construye metadata válida solo con tablas reales (sin tabla base_entity)', async () => {
    const dataSource = new DataSource(createAppDataSourceOptions());
    await dataSource.buildMetadatas();

    const tables = dataSource.entityMetadatas.map((m) => m.tableName).sort();
    expect(tables).toEqual(['branches', 'tenants', 'users']);

    for (const table of tables) {
      const meta = dataSource.entityMetadatas.find(
        (m) => m.tableName === table,
      )!;
      const columnNames = meta.columns.map((c) => c.databaseName);
      expect(columnNames).toEqual(
        expect.arrayContaining([
          'id',
          'tenant_id',
          'created_at',
          'updated_at',
          'deleted_at',
        ]),
      );
      for (const prop of ['createdAt', 'updatedAt', 'deletedAt']) {
        const col = meta.columns.find((c) => c.propertyName === prop)!;
        expect(col.type).toMatch(/timestamp/);
      }
    }
  });

  it('mapea relaciones tenant sin auto-referencias rotas y con FK de la migración', async () => {
    const dataSource = new DataSource(createAppDataSourceOptions());
    await dataSource.buildMetadatas();

    const tenantMeta = dataSource.entityMetadatas.find(
      (m) => m.target === TenantEntity,
    )!;
    const userMeta = dataSource.entityMetadatas.find(
      (m) => m.target === UserEntity,
    )!;
    const branchMeta = dataSource.entityMetadatas.find(
      (m) => m.target === BranchEntity,
    )!;

    // No existe la antigua relación autorreferencial locations -> tenant.id
    expect(tenantMeta.relations).toHaveLength(0);

    expect(userMeta.relations).toHaveLength(1);
    expect(userMeta.relations[0].propertyName).toBe('tenant');
    expect(userMeta.relations[0].inverseEntityMetadata.target).toBe(
      TenantEntity,
    );
    expect(
      userMeta.foreignKeys.some((fk) => fk.name === 'FK_users_tenant'),
    ).toBe(true);

    expect(branchMeta.relations).toHaveLength(1);
    expect(branchMeta.relations[0].propertyName).toBe('tenant');
    expect(branchMeta.relations[0].inverseEntityMetadata.target).toBe(
      TenantEntity,
    );
    expect(
      branchMeta.foreignKeys.some(
        (fk) =>
          fk.name === 'FK_branches_tenant' &&
          fk.columns.some((c) => c.databaseName === 'tenant_id'),
      ),
    ).toBe(true);
  });
});
