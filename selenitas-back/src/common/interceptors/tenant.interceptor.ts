import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
  NotFoundException,
} from '@nestjs/common';
import { Observable } from 'rxjs';

/**
 * Interceptor de contexto multi-tenant.
 *
 * Valida que cada request autenticado cuente con un `tenantId` (excepto
 * operaciones de nivel Super Admin que operan sobre tenants directamente).
 * Inyecta el `tenantId` en `request.tenantId` para que los servicios y
 * repositorios lo usen en sus consultas, garantizando el aislamiento entre
 * empresas.
 */
@Injectable()
export class TenantInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const request = context.switchToHttp().getRequest();
    const user = request.user ?? {};

    // Super Admin opera sin tenantId vinculado (gestiona múltiples tenants).
    if (user.role === 'SUPER_ADMIN') {
      return next.handle();
    }

    if (!user.tenantId) {
      throw new NotFoundException(
        'El usuario no está asociado a ninguna empresa (tenant).',
      );
    }

    request.tenantId = user.tenantId;
    return next.handle();
  }
}
