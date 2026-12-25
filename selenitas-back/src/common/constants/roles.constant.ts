/**
 * Roles del sistema Arkad (RBAC).
 *
 * - SUPER_ADMIN: administración global de Tenants, cupos de sedes y suscripción SaaS.
 * - TENANT_ADMIN: dueño/administrador de la empresa; operación total del comercio.
 * - EMPLOYEE: empleado/cajero con permisos internos configurables por el Tenant Admin.
 */
export const Roles = {
  SUPER_ADMIN: 'SUPER_ADMIN',
  TENANT_ADMIN: 'TENANT_ADMIN',
  EMPLOYEE: 'EMPLOYEE',
} as const;

export type Role = (typeof Roles)[keyof typeof Roles];

export const ALL_ROLES: Role[] = [
  Roles.SUPER_ADMIN,
  Roles.TENANT_ADMIN,
  Roles.EMPLOYEE,
];

export const TENANT_LEVEL_ROLES: Role[] = [
  Roles.TENANT_ADMIN,
  Roles.EMPLOYEE,
];

/** Permisos base derivados del rol (la autorización final siempre es server-side). */
export const ROLE_PERMISSIONS: Record<Role, string[]> = {
  SUPER_ADMIN: [
    'tenants:read',
    'tenants:write',
    'tenants:status',
    'branches:read',
    'branches:create',
    'branches:update',
    'branches:delete',
  ],
  TENANT_ADMIN: [
    'tenants:read',
    'tenants:update',
    'branches:read',
    'branches:create',
    'branches:update',
    'branches:delete',
  ],
  EMPLOYEE: ['branches:read'],
};
