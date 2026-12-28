import {
  plainToInstance,
  Transform,
  type TransformFnParams,
} from 'class-transformer';
import {
  Equals,
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  Min,
  MinLength,
  validateSync,
} from 'class-validator';

export const NODE_ENVIRONMENTS = ['development', 'test', 'production'] as const;
export type NodeEnvironment = (typeof NODE_ENVIRONMENTS)[number];

/** Secretos JWT de solo desarrollo local (nunca aceptados en producción). */
export const DEV_JWT_SECRET = 'dev-only-access-secret-change-me-0123456789';
export const DEV_JWT_REFRESH_SECRET =
  'dev-only-refresh-secret-change-me-9876543210';

/** Valores de ejemplo por defecto que jamás deben llegar a producción. */
const INSECURE_JWT_SECRETS = new Set([
  DEV_JWT_SECRET,
  DEV_JWT_REFRESH_SECRET,
  'default-secret-change-in-production',
  'default-refresh-secret-change-in-production',
  'cambiar_esta_clave_secreta_en_produccion',
  'cambiar_este_refresh_secret_en_produccion',
]);

const toBoolean = ({ value }: TransformFnParams): unknown => {
  if (typeof value === 'boolean') return value;
  if (typeof value === 'string') {
    const normalized = value.trim().toLowerCase();
    if (normalized === 'true') return true;
    if (normalized === 'false') return false;
  }
  return value;
};

const toInt = ({ value }: TransformFnParams): unknown => {
  if (value === '' || value === undefined || value === null) return undefined;
  if (typeof value === 'number') return value;
  if (typeof value === 'string' && /^\d+$/.test(value.trim())) {
    return Number(value.trim());
  }
  return value;
};

const emptyToUndefined = ({ value }: TransformFnParams): unknown =>
  value === '' ? undefined : value;

/**
 * Esquema declarativo de variables de entorno (en-002).
 *
 * `validateEnv` se ejecuta antes de inicializar cualquier módulo (`ConfigModule.forRoot`):
 * si una variable obligatoria o de seguridad es inválida, el proceso aborta el arranque
 * en lugar de fallar más tarde en producción o arrancar con secretos por defecto.
 */
export class EnvironmentVariables {
  @IsOptional()
  @IsIn(NODE_ENVIRONMENTS)
  NODE_ENV: NodeEnvironment = 'development';

  @IsOptional()
  @Transform(toInt)
  @IsInt()
  @Min(1)
  @Max(65535)
  PORT = 3001;

  @IsOptional()
  @IsString()
  @MinLength(1)
  DATABASE_HOST = 'localhost';

  @IsOptional()
  @Transform(toInt)
  @IsInt()
  @Min(1)
  @Max(65535)
  DATABASE_PORT = 5432;

  @IsOptional()
  @IsString()
  @MinLength(1)
  DATABASE_USERNAME = 'postgres';

  @IsOptional()
  @IsString()
  DATABASE_PASSWORD = 'postgres';

  @IsOptional()
  @IsString()
  @MinLength(1)
  DATABASE_DATABASE = 'arkad';

  @IsOptional()
  @Transform(emptyToUndefined)
  @IsString()
  @Matches(/^postgres(ql)?:\/\/.+/, {
    message:
      'DATABASE_URL debe ser una cadena de conexión postgresql://... válida',
  })
  DATABASE_URL?: string;

  @IsOptional()
  @Transform(toBoolean)
  @IsBoolean()
  DATABASE_SSL = false;

  @IsOptional()
  @Transform(toBoolean)
  @IsBoolean()
  TYPEORM_MIGRATIONS_RUN = false;

  @Transform(toBoolean)
  @Equals(false, {
    message:
      'TYPEORM_SYNCHRONIZE debe ser false: el esquema solo cambia por migraciones versionadas (ADR-001)',
  })
  TYPEORM_SYNCHRONIZE = false;

  @IsOptional()
  @Transform(toBoolean)
  @IsBoolean()
  TYPEORM_LOGGING = false;

  @IsOptional()
  @IsString()
  @MinLength(32)
  JWT_SECRET = DEV_JWT_SECRET;

  @IsOptional()
  @IsString()
  @Matches(/^(\d+)(s|m|h|d)$|^\d+$/, {
    message:
      'JWT_EXPIRES_IN debe ser una duración válida (ej. 15m, 1h, 7d o segundos)',
  })
  JWT_EXPIRES_IN = '7d';

  @IsOptional()
  @IsString()
  @MinLength(32)
  JWT_REFRESH_SECRET = DEV_JWT_REFRESH_SECRET;

  @IsOptional()
  @IsString()
  @Matches(/^(\d+)(s|m|h|d)$|^\d+$/, {
    message:
      'JWT_REFRESH_EXPIRES_IN debe ser una duración válida (ej. 30d, 12h o segundos)',
  })
  JWT_REFRESH_EXPIRES_IN = '30d';

  @IsOptional()
  @Transform(toInt)
  @IsInt()
  @Min(4)
  @Max(14)
  BCRYPT_SALT_ROUNDS = 12;

  @IsOptional()
  @IsString()
  @MinLength(1)
  CORS_ORIGIN = 'http://localhost:3000';

  @IsOptional()
  @Transform(toBoolean)
  @IsBoolean()
  SWAGGER_ENABLED = true;

  @IsOptional()
  @Transform(emptyToUndefined)
  @IsString()
  LLM_PROVIDER_URL?: string;

  @IsOptional()
  @Transform(emptyToUndefined)
  @IsString()
  LLM_API_KEY?: string;

  @IsOptional()
  @Transform(emptyToUndefined)
  @IsString()
  OBSERVE_APP_KEY?: string;

  @IsOptional()
  @Transform(emptyToUndefined)
  @IsString()
  OBSERVE_APP_SECRET?: string;
}

function assertProductionRules(
  env: EnvironmentVariables,
  raw: Record<string, unknown>,
): string[] {
  const errors: string[] = [];
  const isProd = env.NODE_ENV === 'production';
  const provided = (key: string): boolean =>
    typeof raw[key] === 'string' && (raw[key] as string).trim().length > 0;

  if (isProd) {
    if (!provided('JWT_SECRET') || INSECURE_JWT_SECRETS.has(env.JWT_SECRET)) {
      errors.push(
        'JWT_SECRET es obligatorio en producción y no puede ser un valor de ejemplo o por defecto.',
      );
    }
    if (
      !provided('JWT_REFRESH_SECRET') ||
      INSECURE_JWT_SECRETS.has(env.JWT_REFRESH_SECRET)
    ) {
      errors.push(
        'JWT_REFRESH_SECRET es obligatorio en producción y no puede ser un valor de ejemplo o por defecto.',
      );
    }
    if (
      provided('JWT_SECRET') &&
      provided('JWT_REFRESH_SECRET') &&
      env.JWT_SECRET === env.JWT_REFRESH_SECRET
    ) {
      errors.push(
        'JWT_SECRET y JWT_REFRESH_SECRET deben ser claves distintas en producción.',
      );
    }
    if (env.CORS_ORIGIN.trim() === '*') {
      errors.push(
        'CORS_ORIGIN no puede ser "*" en producción: liste orígenes explícitos.',
      );
    }
    if (!provided('DATABASE_URL') && !provided('DATABASE_PASSWORD')) {
      errors.push(
        'DATABASE_PASSWORD (o DATABASE_URL con credenciales) es obligatorio en producción.',
      );
    }
  }

  return errors;
}

const OPTIONAL_STRING_KEYS = [
  'DATABASE_URL',
  'LLM_PROVIDER_URL',
  'LLM_API_KEY',
  'OBSERVE_APP_KEY',
  'OBSERVE_APP_SECRET',
] as const;

/** Claves con valor por defecto en `EnvironmentVariables` (una cadena vacía equivale a "no definida"). */
const DEFAULTED_KEYS = [
  'NODE_ENV',
  'PORT',
  'DATABASE_HOST',
  'DATABASE_PORT',
  'DATABASE_USERNAME',
  'DATABASE_PASSWORD',
  'DATABASE_DATABASE',
  'DATABASE_SSL',
  'TYPEORM_MIGRATIONS_RUN',
  'TYPEORM_LOGGING',
  'JWT_SECRET',
  'JWT_EXPIRES_IN',
  'JWT_REFRESH_SECRET',
  'JWT_REFRESH_EXPIRES_IN',
  'BCRYPT_SALT_ROUNDS',
  'CORS_ORIGIN',
  'SWAGGER_ENABLED',
] as const;

function toStringRecord(env: EnvironmentVariables): Record<string, string> {
  const record: Record<string, string> = {};
  for (const [key, value] of Object.entries(env)) {
    if (value === undefined || value === null) continue;
    record[key] = String(value);
  }
  return record;
}

/**
 * Función `validate` de `@nestjs/config`.
 *
 * Devuelve variables normalizadas como strings (convención de `process.env`),
 * preservando además cualquier variable adicional que el equipo inyecte al entorno.
 */
export function validateEnv(
  config: Record<string, unknown>,
): Record<string, unknown> {
  const input: Record<string, unknown> = { ...config };
  for (const key of DEFAULTED_KEYS) {
    if (
      typeof input[key] === 'string' &&
      (input[key] as string).trim() === ''
    ) {
      delete input[key];
    }
  }

  const validated = plainToInstance(EnvironmentVariables, input, {
    enableImplicitConversion: false,
  });

  const details = validateSync(validated, {
    whitelist: false,
    forbidNonWhitelisted: false,
    forbidUnknownValues: false,
  });

  const messages = details.flatMap((error) =>
    Object.values(error.constraints ?? {}),
  );

  if (messages.length === 0) {
    messages.push(...assertProductionRules(validated, input));
  }

  if (messages.length > 0) {
    throw new Error(
      `Configuración de entorno inválida:\n - ${messages.join('\n - ')}`,
    );
  }

  const merged: Record<string, unknown> = { ...config };
  for (const key of OPTIONAL_STRING_KEYS) {
    delete merged[key];
  }
  return {
    ...merged,
    ...toStringRecord(validated),
  };
}
