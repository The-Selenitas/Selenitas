import { SetMetadata } from '@nestjs/common';

/**
 * Clave de metadatos para marcar endpoints como públicos (sin autenticación).
 */
export const IS_PUBLIC_KEY = 'isPublic';

/**
 * Marca un endpoint como público (sin autenticación).
 *
 * Uso:
 *   @Public()
 *   @Post('auth/register')
 *   register() { ... }
 */
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);
