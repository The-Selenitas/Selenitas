import type { INestApplication } from '@nestjs/common';
import { Test, type TestingModule } from '@nestjs/testing';
import { DataSource } from 'typeorm';
import type { Mock } from 'vitest';
import { AppModule } from '../../src/app.module.js';
import { configureHttpApp } from '../../src/config/app-setup.js';

export interface MockRepository {
  find: Mock;
  findOne: Mock;
  findAndCount: Mock;
  count: Mock;
  create: Mock;
  save: Mock;
  softRemove: Mock;
  update: Mock;
  delete: Mock;
  createQueryBuilder: Mock;
}

export interface TestDataSourceStub {
  isInitialized: boolean;
  options: { type: 'postgres' };
  entityMetadatas: Array<{ target: unknown }>;
  manager: Record<string, unknown>;
  query: Mock;
  getRepository: Mock;
  getTreeRepository: Mock;
  getMongoRepository: Mock;
  transaction: Mock;
  destroy: Mock;
  initialize: Mock;
}

export interface TestAppContext {
  app: INestApplication;
  dataSource: TestDataSourceStub;
  moduleRef: TestingModule;
  close: () => Promise<void>;
}

export function createMockRepository(): MockRepository {
  const repo: MockRepository = {
    find: vi.fn(async () => []),
    findOne: vi.fn(async () => null),
    findAndCount: vi.fn(async () => [[], 0]),
    count: vi.fn(async () => 0),
    create: vi.fn((value: unknown) => value),
    save: vi.fn(async (value: object) => ({
      id: '00000000-0000-4000-8000-000000000001',
      ...value,
    })),
    softRemove: vi.fn(async (value: unknown) => value),
    update: vi.fn(async () => ({ affected: 1 })),
    delete: vi.fn(async () => ({ affected: 1 })),
    createQueryBuilder: vi.fn(),
  };
  return repo;
}

export function createMockDataSource(): TestDataSourceStub {
  const repositories = new Map<unknown, MockRepository>();
  const manager: Record<string, unknown> = {};

  const stub: TestDataSourceStub = {
    isInitialized: false,
    options: { type: 'postgres' },
    entityMetadatas: [],
    manager,
    query: vi.fn(async () => [{ '?column?': 1 }]),
    getRepository: vi.fn((target: unknown) => {
      const existing = repositories.get(target);
      if (existing) return existing;
      const repo = createMockRepository();
      repositories.set(target, repo);
      return repo;
    }),
    getTreeRepository: vi.fn(),
    getMongoRepository: vi.fn(),
    transaction: vi.fn(async (cb: (m: Record<string, unknown>) => unknown) =>
      cb(manager),
    ),
    destroy: vi.fn(async () => undefined),
    initialize: vi.fn(async () => stub),
  };
  manager.query = stub.query;
  manager.getRepository = stub.getRepository;
  return stub;
}

/**
 * Levanta `AppModule` completo (guards, interceptor de tenant, filtro de errores,
 * prefijo `/api/v1` y Swagger) sin conectar a PostgreSQL.
 *
 * Útil para pruebas e2e de contratos HTTP y validación RBAC en CI local/remoto
 * sin servicios externos.
 */
export async function createTestApp(
  envOverrides: Record<string, string> = {},
): Promise<TestAppContext> {
  const baseEnv: Record<string, string> = {
    NODE_ENV: 'test',
    PORT: '3001',
    DATABASE_HOST: 'localhost',
    DATABASE_PORT: '5432',
    DATABASE_USERNAME: 'postgres',
    DATABASE_PASSWORD: 'postgres',
    DATABASE_DATABASE: 'arkad',
    DATABASE_URL: '',
    DATABASE_SSL: 'false',
    TYPEORM_MIGRATIONS_RUN: 'false',
    TYPEORM_SYNCHRONIZE: 'false',
    TYPEORM_LOGGING: 'false',
    JWT_SECRET: 'test-access-secret-key-0123456789abcdef',
    JWT_EXPIRES_IN: '7d',
    JWT_REFRESH_SECRET: 'test-refresh-secret-key-9876543210',
    JWT_REFRESH_EXPIRES_IN: '30d',
    BCRYPT_SALT_ROUNDS: '4',
    CORS_ORIGIN: 'http://localhost:3000',
    SWAGGER_ENABLED: 'true',
    LLM_PROVIDER_URL: '',
    LLM_API_KEY: '',
    OBSERVE_APP_KEY: '',
    OBSERVE_APP_SECRET: '',
    ...envOverrides,
  };

  const previousEnv = new Map<string, string | undefined>();
  for (const [key, value] of Object.entries(baseEnv)) {
    previousEnv.set(key, process.env[key]);
    process.env[key] = value;
  }

  const restoreEnv = (): void => {
    for (const [key, previous] of previousEnv) {
      if (previous === undefined) {
        delete process.env[key];
      } else {
        process.env[key] = previous;
      }
    }
  };

  const dataSource = createMockDataSource();
  try {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(DataSource)
      .useValue(dataSource)
      .compile();

    const app = moduleRef.createNestApplication();
    configureHttpApp(app);
    await app.init();

    return {
      app,
      dataSource,
      moduleRef,
      close: async () => {
        try {
          await app.close();
        } finally {
          restoreEnv();
        }
      },
    };
  } catch (error) {
    restoreEnv();
    throw error;
  }
}
