/**
 * Catálogo estable de códigos de error HTTP (03_diseno/contratos_api.md).
 * El frontend puede mostrar mensajes i18n usando `code`, sin depender del texto.
 */
export const ErrorCodes = {
  VALIDATION_ERROR: 'VALIDATION_ERROR',
  UNAUTHORIZED: 'UNAUTHORIZED',
  INVALID_CREDENTIALS: 'INVALID_CREDENTIALS',
  FORBIDDEN: 'FORBIDDEN',
  SUBSCRIPTION_BLOCKED: 'SUBSCRIPTION_BLOCKED',
  RESOURCE_NOT_FOUND: 'RESOURCE_NOT_FOUND',
  TENANT_SLUG_CONFLICT: 'TENANT_SLUG_CONFLICT',
  TENANT_EMAIL_CONFLICT: 'TENANT_EMAIL_CONFLICT',
  BRANCH_LIMIT_REACHED: 'BRANCH_LIMIT_REACHED',
  BRANCH_CODE_CONFLICT: 'BRANCH_CODE_CONFLICT',
  BRANCH_NAME_CONFLICT: 'BRANCH_NAME_CONFLICT',
  BUSINESS_RULE_VIOLATION: 'BUSINESS_RULE_VIOLATION',
  RATE_LIMITED: 'RATE_LIMITED',
  INTERNAL_ERROR: 'INTERNAL_ERROR',
} as const;

export type ErrorCode = (typeof ErrorCodes)[keyof typeof ErrorCodes];

/**
 * Código HTTP por defecto para cada código de error del catálogo.
 */
export const ERROR_CODE_TO_HTTP_STATUS: Record<ErrorCode, number> = {
  VALIDATION_ERROR: 400,
  UNAUTHORIZED: 401,
  INVALID_CREDENTIALS: 401,
  FORBIDDEN: 403,
  SUBSCRIPTION_BLOCKED: 403,
  RESOURCE_NOT_FOUND: 404,
  TENANT_SLUG_CONFLICT: 409,
  TENANT_EMAIL_CONFLICT: 409,
  BRANCH_LIMIT_REACHED: 409,
  BRANCH_CODE_CONFLICT: 409,
  BRANCH_NAME_CONFLICT: 409,
  BUSINESS_RULE_VIOLATION: 422,
  RATE_LIMITED: 429,
  INTERNAL_ERROR: 500,
};

/** Formato estricto del esquema por tenant definido en ADR-001. */
export const TENANT_SCHEMA_REGEX = /^tenant_[a-f0-9]{16}$/;

/** Formato del slug público del tenant (contratos_api.md). */
export const TENANT_SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function isValidTenantSchema(schema: string): boolean {
  return TENANT_SCHEMA_REGEX.test(schema);
}
