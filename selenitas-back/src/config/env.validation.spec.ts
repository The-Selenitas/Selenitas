import configuration, { parseCorsOrigins } from './configuration.js';
import {
  DEV_JWT_REFRESH_SECRET,
  DEV_JWT_SECRET,
  validateEnv,
} from './env.validation.js';

describe('Validación de variables de entorno (en-002)', () => {
  const strongAccess = 'prod-access-secret-0123456789abcdef0123456789';
  const strongRefresh = 'prod-refresh-secret-9876543210fedcba987654321';

  it('aplica defaults seguros para desarrollo local', () => {
    const env = validateEnv({});

    expect(env.PORT).toBe('3001');
    expect(env.NODE_ENV).toBe('development');
    expect(env.TYPEORM_SYNCHRONIZE).toBe('false');
    expect(env.CORS_ORIGIN).toBe('http://localhost:3000');
    expect(env.JWT_SECRET).toBe(DEV_JWT_SECRET);
    expect(env.JWT_REFRESH_SECRET).toBe(DEV_JWT_REFRESH_SECRET);
  });

  it('rechaza puertos inválidos y números no numéricos', () => {
    expect(() => validateEnv({ PORT: '0' })).toThrow(/PORT/);
    expect(() => validateEnv({ PORT: '70000' })).toThrow(/PORT/);
    expect(() => validateEnv({ PORT: 'abc' })).toThrow(/PORT/);
    expect(validateEnv({ PORT: '8080' }).PORT).toBe('8080');
  });

  it('rechaza siempre TYPEORM_SYNCHRONIZE=true en cualquier entorno', () => {
    expect(() => validateEnv({ TYPEORM_SYNCHRONIZE: 'true' })).toThrow(
      /TYPEORM_SYNCHRONIZE/,
    );
    expect(() =>
      validateEnv({
        NODE_ENV: 'production',
        JWT_SECRET: strongAccess,
        JWT_REFRESH_SECRET: strongRefresh,
        DATABASE_PASSWORD: 'rds-test-password',
        TYPEORM_SYNCHRONIZE: 'true',
      }),
    ).toThrow(/TYPEORM_SYNCHRONIZE/);
  });

  it('normaliza booleanos y aplica defaults a cadenas vacías', () => {
    const env = validateEnv({
      TYPEORM_LOGGING: 'TRUE',
      TYPEORM_MIGRATIONS_RUN: 'true',
      DATABASE_SSL: 'true',
      PORT: '',
    });

    expect(env.TYPEORM_LOGGING).toBe('true');
    expect(env.TYPEORM_MIGRATIONS_RUN).toBe('true');
    expect(env.DATABASE_SSL).toBe('true');
    expect(env.PORT).toBe('3001');
  });

  it('rechaza duraciones JWT con formato inválido', () => {
    expect(() => validateEnv({ JWT_EXPIRES_IN: 'una-semana' })).toThrow(
      /JWT_EXPIRES_IN/,
    );
    expect(validateEnv({ JWT_EXPIRES_IN: '15m' }).JWT_EXPIRES_IN).toBe('15m');
  });

  it('exige JWT fuertes y distintos en producción (fail-fast)', () => {
    const baseProd = {
      NODE_ENV: 'production',
      DATABASE_PASSWORD: 'super-secret-db-pass',
    };

    // Sin secretos explícitos -> error (no cae en los defaults de desarrollo)
    expect(() => validateEnv({ ...baseProd })).toThrow(/JWT_SECRET/);

    // Secretos cortos o de ejemplo -> error
    expect(() =>
      validateEnv({
        ...baseProd,
        JWT_SECRET: 'short',
        JWT_REFRESH_SECRET: strongRefresh,
      }),
    ).toThrow(/JWT_SECRET/);
    expect(() =>
      validateEnv({
        ...baseProd,
        JWT_SECRET: 'cambiar_esta_clave_secreta_en_produccion',
        JWT_REFRESH_SECRET: 'cambiar_este_refresh_secret_en_produccion',
      }),
    ).toThrow(/JWT_SECRET/);

    // Access y refresh idénticos -> error
    expect(() =>
      validateEnv({
        ...baseProd,
        JWT_SECRET: strongAccess,
        JWT_REFRESH_SECRET: strongAccess,
      }),
    ).toThrow(/distintas/);

    // Producción bien configurada -> pasa
    const ok = validateEnv({
      ...baseProd,
      JWT_SECRET: strongAccess,
      JWT_REFRESH_SECRET: strongRefresh,
      CORS_ORIGIN: 'https://app.arkad.com, https://admin.arkad.com',
    });
    expect(ok.JWT_SECRET).toBe(strongAccess);
  });

  it('rechaza CORS_ORIGIN comodín "*" en producción', () => {
    expect(() =>
      validateEnv({
        NODE_ENV: 'production',
        JWT_SECRET: strongAccess,
        JWT_REFRESH_SECRET: strongRefresh,
        DATABASE_PASSWORD: 'super-secret-db-pass',
        CORS_ORIGIN: '*',
      }),
    ).toThrow(/CORS_ORIGIN/);
  });

  it('exige DATABASE_PASSWORD o DATABASE_URL en producción', () => {
    expect(() =>
      validateEnv({
        NODE_ENV: 'production',
        JWT_SECRET: strongAccess,
        JWT_REFRESH_SECRET: strongRefresh,
        DATABASE_PASSWORD: '',
      }),
    ).toThrow(/DATABASE_PASSWORD/);

    expect(() =>
      validateEnv({
        NODE_ENV: 'production',
        JWT_SECRET: strongAccess,
        JWT_REFRESH_SECRET: strongRefresh,
        DATABASE_PASSWORD: '',
        DATABASE_URL:
          'postgresql://user:pass@rds-dev.cluster-xyz.us-east-1.rds.amazonaws.com:5432/postgres',
      }),
    ).not.toThrow();
  });

  it('rechaza DATABASE_URL que no sea PostgreSQL', () => {
    expect(() =>
      validateEnv({ DATABASE_URL: 'mysql://localhost:3306/arkad' }),
    ).toThrow(/DATABASE_URL/);
  });

  it('preserva variables adicionales del entorno al validar', () => {
    const env = validateEnv({ CUSTOM_TEAM_FLAG: 'enabled' });
    expect(env.CUSTOM_TEAM_FLAG).toBe('enabled');
  });

  it('configuration() siempre reporta synchronize=false y parsea CORS múltiple', () => {
    const prevSync = process.env.TYPEORM_SYNCHRONIZE;
    const prevCors = process.env.CORS_ORIGIN;
    process.env.TYPEORM_SYNCHRONIZE = 'true';
    process.env.CORS_ORIGIN = 'http://localhost:3000, https://app.arkad.com';
    try {
      const config = configuration();
      expect(config.typeorm.synchronize).toBe(false);
      expect(config.cors.origin).toEqual([
        'http://localhost:3000',
        'https://app.arkad.com',
      ]);
      expect(parseCorsOrigins(undefined)).toEqual(['http://localhost:3000']);
    } finally {
      if (prevSync === undefined) delete process.env.TYPEORM_SYNCHRONIZE;
      else process.env.TYPEORM_SYNCHRONIZE = prevSync;
      if (prevCors === undefined) delete process.env.CORS_ORIGIN;
      else process.env.CORS_ORIGIN = prevCors;
    }
  });
});
