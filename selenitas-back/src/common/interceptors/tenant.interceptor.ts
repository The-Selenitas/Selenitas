import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
  NotFoundException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Observable } from 'rxjs';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator.js';
import { ErrorCodes } from '../constants/error-codes.constant.js';

/**
 * Interceptor de contexto multi-tenant.
 *
 * Valida que cada request autenticado cuente con un `tenantId` (excepto
 * operaciones `@Public()` y de nivel Super Admin que operan sobre tenants
 * directamente). Inyecta el `tenantId` en `request.tenantId` para que los
 * servicios y repositorios lo usen en sus consultas, garantizando el
 * aislamiento entre empresas.
 */
@Injectable()
export class TenantInterceptor implements NestInterceptor {
  constructor(private readonly reflector: Reflector) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) {
      return next.handle();
    }

    const request = context.switchToHttp().getRequest();
    const user = request.user ?? {};

    // Super Admin opera sin tenantId vinculado (gestiona múltiples tenants).
    if (user.role === 'SUPER_ADMIN') {
      return next.handle();
    }

    if (!user.tenantId) {
      throw new NotFoundException({
        code: ErrorCodes.RESOURCE_NOT_FOUND,
        message: 'El usuario no está asociado a ninguna empresa (tenant).',
      });
    }

    request.tenantId = user.tenantId;
    return next.handle();
  }
}
