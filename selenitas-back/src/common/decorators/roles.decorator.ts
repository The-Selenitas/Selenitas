import { SetMetadata } from '@nestjs/common';
import type { Role } from '../constants/roles.constant.js';

/**
 * Clave de metadatos para los roles autorizados de un endpoint.
 */
export const ROLES_KEY = 'roles';

/**
 * Marca un endpoint con los roles autorizados para acceder.
 *
 * Uso:
 *   @Roles(Roles.SUPER_ADMIN, Roles.TENANT_ADMIN)
 *   @Get('tenants')
 *   findAll() { ... }
 *
 * Si se omite, el endpoint no requiere rol específico (solo autenticación).
 * Usar @Public() para endpoints sin autenticación (ej. registro de tenant).
 */
export const Roles = (...roles: Role[]) => SetMetadata(ROLES_KEY, roles);
