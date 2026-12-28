import 'reflect-metadata';
import {
  ExecutionContext,
  ForbiddenException,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ArgumentsHost } from '@nestjs/common';
import { JwtStrategy, type JwtPayload } from './jwt.strategy.js';
import { JwtAuthGuard } from './jwt-auth.guard.js';
import { RolesGuard } from './roles.guard.js';
import { TenantInterceptor } from '../interceptors/tenant.interceptor.js';
import { HttpExceptionFilter } from '../exceptions/http-exception.filter.js';
import { ErrorCodes } from '../constants/error-codes.constant.js';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator.js';
import { ROLES_KEY } from '../decorators/roles.decorator.js';

function createContext(
  user?: unknown,
  handler: (...args: any[]) => any = () => undefined,
) {
  const request = { url: '/api/v1/tenants/me', method: 'GET', user };
  return {
    request,
    context: {
      getHandler: () => handler,
      getClass: () => class TestController {},
      switchToHttp: () => ({
        getRequest: () => request,
        getResponse: () => response,
      }),
    } as unknown as ExecutionContext,
  };
}

const response = {
  status: vi.fn().mockReturnThis(),
  json: vi.fn().mockReturnThis(),
};

describe('Autenticación JWT y RBAC por Tenant (hu-017)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('JwtStrategy', () => {
    const strategy = new JwtStrategy({
      get: () => 'test-jwt-secret-key-0123456789abcdef',
    } as any);

    const validPayload: JwtPayload = {
      sub: 'user-uuid',
      email: 'owner@empresa.com',
      role: 'TENANT_ADMIN',
      tenantId: 'tenant-uuid',
      tenantSchema: 'tenant_01f8a9b2c3d4e5f6',
      branchId: 'branch-uuid',
      permissions: ['branches:read'],
      type: 'access',
    };

    it('acepta un access token válido y normaliza el payload', async () => {
      await expect(strategy.validate(validPayload)).resolves.toMatchObject({
        sub: 'user-uuid',
        role: 'TENANT_ADMIN',
        tenantId: 'tenant-uuid',
        tenantSchema: 'tenant_01f8a9b2c3d4e5f6',
        type: 'access',
      });
    });

    it('rechaza refresh tokens usados como access token', async () => {
      await expect(
        strategy.validate({ ...validPayload, type: 'refresh' }),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('rechaza roles desconocidos o subject ausente', async () => {
      await expect(
        strategy.validate({ ...validPayload, role: 'UNKNOWN' as any }),
      ).rejects.toThrow(UnauthorizedException);
      await expect(
        strategy.validate({ ...validPayload, sub: '' }),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('rechaza esquemas de tenant fuera del formato ADR-001', async () => {
      await expect(
        strategy.validate({ ...validPayload, tenantSchema: 'public' }),
      ).rejects.toThrow(UnauthorizedException);
    });
  });

  describe('JwtAuthGuard', () => {
    const reflector = new Reflector();
    const guard = new JwtAuthGuard(reflector);

    it('responde 401 UNAUTHORIZED cuando no hay token', () => {
      expect(() => guard.handleRequest(null, false)).toThrow(
        UnauthorizedException,
      );
      try {
        guard.handleRequest(null, false);
      } catch (error) {
        expect((error as UnauthorizedException).getResponse()).toMatchObject({
          code: ErrorCodes.UNAUTHORIZED,
        });
      }
    });

    it('permite endpoints @Public() sin autenticación', () => {
      const handler = () => undefined;
      Reflect.defineMetadata(IS_PUBLIC_KEY, true, handler);
      const { context } = createContext(undefined, handler);
      expect(guard.canActivate(context)).toBe(true);
    });
  });

  describe('RolesGuard', () => {
    const reflector = new Reflector();
    const guard = new RolesGuard(reflector);

    function handlerWithRoles(...roles: string[]) {
      const handler = () => undefined;
      Reflect.defineMetadata(ROLES_KEY, roles, handler);
      return handler;
    }

    it('permite acceso al rol autorizado', () => {
      const { context } = createContext(
        { role: 'TENANT_ADMIN', tenantId: 't1' },
        handlerWithRoles('TENANT_ADMIN'),
      );
      expect(guard.canActivate(context)).toBe(true);
    });

    it('responde 403 FORBIDDEN cuando el rol no tiene permiso', () => {
      const { context } = createContext(
        { role: 'EMPLOYEE', tenantId: 't1' },
        handlerWithRoles('TENANT_ADMIN'),
      );
      expect(() => guard.canActivate(context)).toThrow(ForbiddenException);
      try {
        guard.canActivate(context);
      } catch (error) {
        expect((error as ForbiddenException).getResponse()).toMatchObject({
          code: ErrorCodes.FORBIDDEN,
        });
      }
    });
  });

  describe('TenantInterceptor', () => {
    const reflector = new Reflector();
    const interceptor = new TenantInterceptor(reflector);

    it('inyecta tenantId desde el contexto JWT', () => {
      const { context, request } = createContext({
        role: 'TENANT_ADMIN',
        tenantId: 'tenant-a',
      });
      const next = { handle: () => 'ok' } as any;
      expect(interceptor.intercept(context, next)).toBe('ok');
      expect(request.tenantId).toBe('tenant-a');
    });

    it('omite la validación para rutas @Public()', () => {
      const handler = () => undefined;
      Reflect.defineMetadata(IS_PUBLIC_KEY, true, handler);
      const { context, request } = createContext(undefined, handler);
      const next = { handle: () => 'public' } as any;
      expect(interceptor.intercept(context, next)).toBe('public');
      expect(request.tenantId).toBeUndefined();
    });

    it('permite a SUPER_ADMIN operar sin tenantId', () => {
      const { context } = createContext({ role: 'SUPER_ADMIN' });
      const next = { handle: () => 'admin' } as any;
      expect(interceptor.intercept(context, next)).toBe('admin');
    });

    it('rechaza usuarios de tenant sin tenantId', () => {
      const { context } = createContext({ role: 'EMPLOYEE' });
      const next = { handle: () => 'should-not-run' } as any;
      expect(() => interceptor.intercept(context, next)).toThrow(
        NotFoundException,
      );
    });
  });

  describe('HttpExceptionFilter', () => {
    it('devuelve el formato estándar con code para401/403', () => {
      const filter = new HttpExceptionFilter();
      const host = {
        switchToHttp: () => ({
          getRequest: () => ({ url: '/api/v1/tenants/me', method: 'GET' }),
          getResponse: () => response,
        }),
      } as unknown as ArgumentsHost;

      filter.catch(
        new ForbiddenException({
          code: ErrorCodes.FORBIDDEN,
          message: 'Acceso denegado.',
        }),
        host,
      );

      expect(response.status).toHaveBeenCalledWith(403);
      expect(response.json).toHaveBeenCalledWith(
        expect.objectContaining({
          statusCode: 403,
          error: 'Forbidden',
          message: 'Acceso denegado.',
          code: ErrorCodes.FORBIDDEN,
          path: '/api/v1/tenants/me',
          timestamp: expect.any(String),
        }),
      );
    });

    it('añade details en errores de validación sin filtrar stack traces', () => {
      const filter = new HttpExceptionFilter();
      const host = {
        switchToHttp: () => ({
          getRequest: () => ({ url: '/api/v1/auth/login', method: 'POST' }),
          getResponse: () => response,
        }),
      } as unknown as ArgumentsHost;

      filter.catch(
        new ForbiddenException({
          message: ['email must be an email'],
        }),
        host,
      );

      expect(response.json).toHaveBeenCalledWith(
        expect.objectContaining({
          code: ErrorCodes.FORBIDDEN,
          details: [
            { field: 'email', constraints: ['email must be an email'] },
          ],
        }),
      );
      const body = response.json.mock.calls[0][0];
      expect(body).not.toHaveProperty('stack');
    });
  });
});
