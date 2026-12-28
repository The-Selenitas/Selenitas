import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { ConfigService } from '@nestjs/config';
import { ALL_ROLES, type Role } from '../constants/roles.constant.js';
import { isValidTenantSchema } from '../constants/error-codes.constant.js';

/**
 * Payload del JWT emitido por Arkad (03_diseno/contratos_api.md §5).
 *
 * Incluye el contexto de tenant, rol y permisos para aplicar aislamiento
 * multi-tenant y RBAC en cada request autenticado.
 */
export interface JwtPayload {
  sub: string; // id del usuario
  email: string;
  role: Role;
  tenantId: string | null;
  tenantSchema?: string | null;
  branchId?: string | null;
  permissions?: string[];
  type: 'access' | 'refresh';
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy, 'jwt') {
  constructor(configService: ConfigService) {
    const secret = configService.get<string>('jwt.secret');
    if (!secret || secret.length < 32) {
      throw new Error(
        'jwt.secret (JWT_SECRET) no está configurado o es demasiado corto (mínimo 32 caracteres).',
      );
    }
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: secret,
    });
  }

  async validate(payload: JwtPayload): Promise<JwtPayload> {
    if (payload.type !== 'access') {
      throw new UnauthorizedException({
        code: 'UNAUTHORIZED',
        message: 'Solo se aceptan tokens de acceso.',
      });
    }
    if (!payload.sub || !ALL_ROLES.includes(payload.role)) {
      throw new UnauthorizedException({
        code: 'UNAUTHORIZED',
        message: 'Token con contexto de usuario inválido.',
      });
    }
    if (payload.tenantSchema && !isValidTenantSchema(payload.tenantSchema)) {
      throw new UnauthorizedException({
        code: 'UNAUTHORIZED',
        message: 'Esquema de tenant inválido.',
      });
    }
    return {
      sub: payload.sub,
      email: payload.email,
      role: payload.role,
      tenantId: payload.tenantId ?? null,
      tenantSchema: payload.tenantSchema ?? null,
      branchId: payload.branchId ?? null,
      permissions: payload.permissions ?? [],
      type: 'access',
    };
  }
}
