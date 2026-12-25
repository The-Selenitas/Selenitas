import { ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { Reflector } from '@nestjs/core';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator.js';
import { ErrorCodes } from '../constants/error-codes.constant.js';

/**
 * Guard de autenticación JWT.
 *
 * Los endpoints marcados con @Public() saltan la autenticación.
 * El resto requiere un token JWT de acceso válido; sin token o con token
 * inválido responde `401 UNAUTHORIZED`. El payload validado se adjunta a
 * `request.user` para ser consumido por los decorators y guards posteriores.
 */
@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {
  constructor(private readonly reflector: Reflector) {
    super();
  }

  canActivate(context: ExecutionContext) {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) {
      return true;
    }
    return super.canActivate(context);
  }

  handleRequest<TUser>(err: unknown, user: TUser | false): TUser {
    if (err || !user) {
      throw new UnauthorizedException({
        code: ErrorCodes.UNAUTHORIZED,
        message: 'Se requiere un token de acceso válido.',
      });
    }
    return user;
  }
}
