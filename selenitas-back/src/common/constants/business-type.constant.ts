/**
 * Motivos visuales predefinidos por tipo de negocio (hu-004 / contratos_api.md §7.1).
 * El `businessType` se persiste en el perfil del Tenant y determina el token
 * `visualTheme` consumido por el frontend para aplicar el tema en 320/768/1440px.
 */
export const BUSINESS_TYPES = [
  'GENERAL_STORE',
  'BAKERY',
  'CAFE',
  'LIQUOR_STORE',
] as const;

export type BusinessType = (typeof BUSINESS_TYPES)[number];

export const BUSINESS_THEME_BY_TYPE: Record<BusinessType, string> = {
  GENERAL_STORE: 'general',
  BAKERY: 'panaderia',
  CAFE: 'cafeteria',
  LIQUOR_STORE: 'licorera',
};

export const DEFAULT_BUSINESS_TYPE: BusinessType = 'GENERAL_STORE';
