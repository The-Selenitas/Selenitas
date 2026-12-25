import {
  ExecutionContext,
  Injectable,
  ForbiddenException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ROLES_KEY } from '../decorators/roles.decorator.js';
import type { Role } from '../constants/roles.constant.js';
import { ErrorCodes } from '../constants/error-codes.constant.js';

/**
 * Guard de autorización por roles (RBAC).
 *
 * Valida que el rol del usuario autenticado esté incluido en los roles
 * permitidos del endpoint (definidos con @Roles(...)). Si el usuario no tiene
 * ninguno de los roles requeridos, lanza `403 FORBIDDEN`.
 *
 * Este guard debe usarse siempre después de JwtAuthGuard.
 */
@Injectable()
export class RolesGuard {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredRoles = this.reflector.getAllAndOverride<Role[]>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    // Si no se especifican roles, se permite el acceso (solo autenticación).
    if (!requiredRoles || requiredRoles.length === 0) {
      return true;
    }

    const request = context.switchToHttp().getRequest();
    const user = request.user;

    if (!user || !user.role) {
      throw new ForbiddenException({
        code: ErrorCodes.FORBIDDEN,
        message: 'Acceso denegado: usuario sin rol asignado.',
      });
    }

    if (!requiredRoles.includes(user.role as Role)) {
      throw new ForbiddenException({
        code: ErrorCodes.FORBIDDEN,
        message: `Acceso denegado: se requiere uno de los roles ${requiredRoles.join(', ')}.`,
      });
    }

    return true;
  }
}
