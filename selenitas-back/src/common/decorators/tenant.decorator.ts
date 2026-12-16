import { createParamDecorator, ExecutionContext } from '@nestjs/common';

/**
 * Extrae el `tenantId` del usuario autenticado adjunto al request.
 *
 * El guard de autenticación (JWT) debe poblar `request.user` con un objeto
 * que incluya `tenantId` y `role`. Este decorator inyecta ese valor en el
 * controlador para aplicar aislamiento multi-tenant en cada operación.
 */
export const Tenant = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): string | undefined => {
    const request = ctx.switchToHttp().getRequest();
    const user = request.user ?? {};
    return user.tenantId;
  },
);
