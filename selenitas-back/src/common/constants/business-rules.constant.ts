/**
 * Reglas de negocio del dominio Arkad (SRS / P9 / ADR-001 / contratos_api.md).
 * Se mantienen en un único lugar para que Flujo A (REST) y Flujo B (IA)
 * apliquen exactamente los mismos umbrales (DRY / RNF-01).
 */
export const BUSINESS_RULES = {
  /** Cupo máximo de sedes por tenant por defecto, ajustable por Super Admin. */
  DEFAULT_MAX_BRANCHES: 3,
  /** Factor de sobrestock respecto a `stock_minimo` (hu-007). */
  OVERSTOCK_FACTOR: 10,
  /** Alerta preventiva de uso de cupo acreditado (hu-009). */
  CREDIT_ALERT_PERCENT: 80,
  /** Días de anticipación para alerta de vencimiento del servicio Arkad (hu-003). */
  SUBSCRIPTION_ALERT_DAYS: 3,
  /** Duración de la prueba gratuita en días (hu-003). */
  TRIAL_DAYS: 3,
} as const;
