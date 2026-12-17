import { Injectable } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { ConfigService } from '@nestjs/config';
import type { Role } from '../constants/roles.constant.js';

/**
 * Payload del JWT emitido por Arkad.
 *
 * Incluye el contexto de tenant y el rol para aplicar aislamiento
 * multi-tenant y RBAC en cada request autenticado.
 */
export interface JwtPayload {
  sub: string; // id del usuario
  email: string;
  role: Role;
  tenantId: string | null;
  type: 'access' | 'refresh';
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy, 'jwt') {
  constructor(private readonly configService: ConfigService) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: configService.get<string>('jwt.secret') ?? 'default-secret-change-in-production',
    });
  }

  async validate(payload: JwtPayload): Promise<JwtPayload> {
    return {
      sub: payload.sub,
      email: payload.email,
      role: payload.role,
      tenantId: payload.tenantId,
      type: payload.type,
    };
  }
}
