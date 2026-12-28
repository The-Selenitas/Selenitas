import {
  DEV_JWT_REFRESH_SECRET,
  DEV_JWT_SECRET,
  type NodeEnvironment,
} from './env.validation.js';

export interface DatabaseConfig {
  url?: string;
  host: string;
  port: number;
  username: string;
  password: string;
  database: string;
  ssl: boolean;
}

export interface TypeOrmConfig {
  migrationsRun: boolean;
  /** Siempre `false` (ADR-001): el esquema solo se modifica con migraciones. */
  synchronize: false;
  logging: boolean;
}

export interface AppConfiguration {
  port: number;
  nodeEnv: NodeEnvironment;
  database: DatabaseConfig;
  typeorm: TypeOrmConfig;
  jwt: {
    secret: string;
    expiresIn: string;
    refreshSecret: string;
    refreshExpiresIn: string;
  };
  bcrypt: {
    saltRounds: number;
  };
  cors: {
    origin: string[];
  };
  swagger: {
    enabled: boolean;
  };
  llm: {
    providerUrl: string;
    apiKey: string;
  };
  observe: {
    appKey: string;
    appSecret: string;
  };
}

const parseBoolean = (value: string | undefined, fallback = false): boolean =>
  value === undefined ? fallback : value.toLowerCase() === 'true';

/** Convierte `CORS_ORIGIN` (lista separada por comas o `*`) en orígenes para Express. */
export function parseCorsOrigins(raw: string | undefined): string[] {
  return (raw ?? 'http://localhost:3000')
    .split(',')
    .map((origin) => origin.trim())
    .filter((origin) => origin.length > 0);
}

export default (): AppConfiguration => ({
  // Puerto 3001 por defecto en local (Next.js usa `:3000`); en contenedores (AWS App Runner / Docker) se respeta `PORT` del entorno.
  port: Number.parseInt(process.env.PORT ?? '3001', 10),
  nodeEnv:
    (process.env.NODE_ENV as NodeEnvironment | undefined) ?? 'development',

  database: {
    ...(process.env.DATABASE_URL ? { url: process.env.DATABASE_URL } : {}),
    host: process.env.DATABASE_HOST ?? 'localhost',
    port: Number.parseInt(process.env.DATABASE_PORT ?? '5432', 10),
    username: process.env.DATABASE_USERNAME ?? 'postgres',
    password: process.env.DATABASE_PASSWORD ?? 'postgres',
    database: process.env.DATABASE_DATABASE ?? 'arkad',
    ssl: parseBoolean(process.env.DATABASE_SSL, false),
  },

  typeorm: {
    migrationsRun: parseBoolean(process.env.TYPEORM_MIGRATIONS_RUN, false),
    synchronize: false,
    logging: parseBoolean(process.env.TYPEORM_LOGGING, false),
  },

  jwt: {
    secret: process.env.JWT_SECRET ?? DEV_JWT_SECRET,
    expiresIn: process.env.JWT_EXPIRES_IN ?? '7d',
    refreshSecret: process.env.JWT_REFRESH_SECRET ?? DEV_JWT_REFRESH_SECRET,
    refreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN ?? '30d',
  },

  bcrypt: {
    saltRounds: Number.parseInt(process.env.BCRYPT_SALT_ROUNDS ?? '12', 10),
  },

  cors: {
    origin: parseCorsOrigins(process.env.CORS_ORIGIN),
  },

  swagger: {
    enabled: parseBoolean(process.env.SWAGGER_ENABLED, true),
  },

  llm: {
    providerUrl: process.env.LLM_PROVIDER_URL ?? '',
    apiKey: process.env.LLM_API_KEY ?? '',
  },

  observe: {
    appKey: process.env.OBSERVE_APP_KEY ?? '',
    appSecret: process.env.OBSERVE_APP_SECRET ?? '',
  },
});
