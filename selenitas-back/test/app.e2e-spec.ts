import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { ErrorCodes } from '../src/common/constants/error-codes.constant.js';
import {
  API_GLOBAL_PREFIX,
  SWAGGER_JSON_PATH,
} from '../src/config/app-setup.js';
import { createTestApp, type TestAppContext } from './utils/test-app.js';

describe('Arkad API e2e (configuración HTTP, RBAC y Swagger, sin BD externa)', () => {
  let ctx: TestAppContext;
  let app: INestApplication;

  beforeEach(async () => {
    ctx = await createTestApp();
    app = ctx.app;
  });

  afterEach(async () => {
    if (ctx) await ctx.close();
  });

  const http = () =>
    request(app.getHttpServer() as Parameters<typeof request>[0]);

  it('GET /api/v1/health responde 200 público cuando PostgreSQL responde', async () => {
    const response = await http()
      .get(`/${API_GLOBAL_PREFIX}/health`)
      .expect(200);
    expect(response.body).toMatchObject({ status: 'ok', database: 'up' });
    expect(typeof response.body.timestamp).toBe('string');
    expect(ctx.dataSource.query).toHaveBeenCalledWith('SELECT 1');
  });

  it('GET /api/v1/health responde 503 con el contrato de error estándar si cae la BD', async () => {
    ctx.dataSource.query.mockRejectedValueOnce(new Error('ECONNREFUSED'));
    const response = await http()
      .get(`/${API_GLOBAL_PREFIX}/health`)
      .expect(503);
    expect(response.body).toMatchObject({
      statusCode: 503,
      code: ErrorCodes.INTERNAL_ERROR,
      path: `/${API_GLOBAL_PREFIX}/health`,
    });
  });

  it('aplica el prefijo global /api/v1 (rutas sin prefijo no existen)', async () => {
    const response = await http().get('/health').expect(404);
    expect(response.body.code).toBe(ErrorCodes.RESOURCE_NOT_FOUND);
  });

  it('exige JWT en endpoints protegidos (401 UNAUTHORIZED con formato estándar)', async () => {
    const response = await http()
      .get(`/${API_GLOBAL_PREFIX}/auth/me`)
      .expect(401);
    expect(response.body).toMatchObject({
      statusCode: 401,
      code: ErrorCodes.UNAUTHORIZED,
      path: `/${API_GLOBAL_PREFIX}/auth/me`,
    });
    expect(response.body.timestamp).toBeDefined();
  });

  it('valida DTOs con ValidationPipe (400 VALIDATION_ERROR con details)', async () => {
    const response = await http()
      .post(`/${API_GLOBAL_PREFIX}/auth/login`)
      .send({ email: 'no-es-un-email' })
      .expect(400);

    expect(response.body).toMatchObject({
      statusCode: 400,
      code: ErrorCodes.VALIDATION_ERROR,
      message: 'Validation failed.',
      path: `/${API_GLOBAL_PREFIX}/auth/login`,
    });
    expect(Array.isArray(response.body.details)).toBe(true);
    expect(response.body.details.length).toBeGreaterThan(0);
  });

  it('propaga códigos de negocio del service (401 INVALID_CREDENTIALS)', async () => {
    const response = await http()
      .post(`/${API_GLOBAL_PREFIX}/auth/login`)
      .send({ email: 'nadie@empresa.com', password: 'ClaveSegura123' })
      .expect(401);
    expect(response.body.code).toBe(ErrorCodes.INVALID_CREDENTIALS);
  });

  it('rechaza campos no permitidos en el DTO (forbidNonWhitelisted)', async () => {
    const response = await http()
      .post(`/${API_GLOBAL_PREFIX}/auth/login`)
      .send({
        email: 'owner@empresa.com',
        password: 'Secret123!',
        isSuperAdmin: true,
      })
      .expect(400);

    expect(response.body.code).toBe(ErrorCodes.VALIDATION_ERROR);
  });

  it('aplica CORS para el origen configurado en ConfigService', async () => {
    const response = await http()
      .get(`/${API_GLOBAL_PREFIX}/health`)
      .set('Origin', 'http://localhost:3000')
      .expect(200);
    expect(response.headers['access-control-allow-origin']).toBe(
      'http://localhost:3000',
    );
  });

  it('expone Swagger JSON con los paths versionados y seguridad Bearer', async () => {
    const response = await http().get(`/${SWAGGER_JSON_PATH}`).expect(200);
    expect(response.body.openapi).toBeDefined();
    expect(response.body.paths[`/${API_GLOBAL_PREFIX}/health`]).toBeDefined();
    expect(
      response.body.paths[`/${API_GLOBAL_PREFIX}/auth/login`],
    ).toBeDefined();
    expect(response.body.components?.securitySchemes?.bearer).toBeDefined();
  });

  it('permite desactivar Swagger con SWAGGER_ENABLED=false', async () => {
    await ctx.close();
    ctx = await createTestApp({ SWAGGER_ENABLED: 'false' });
    app = ctx.app;
    await http().get(`/${SWAGGER_JSON_PATH}`).expect(404);
  });
});
