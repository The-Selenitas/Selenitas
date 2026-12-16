import { Exclude, Expose, Transform } from 'class-transformer';

/**
 * Respuesta segura del Tenant (expone solo campos públicos, oculta datos
 * internos si los hubiera). Se usa para serializar respuestas de la API.
 */
export class TenantResponseDto {
  @Expose()
  id: string;

  @Expose()
  name: string;

  @Expose()
  legalName: string | null;

  @Expose()
  nit: string;

  @Expose()
  email: string;

  @Expose()
  phone: string | null;

  @Expose()
  address: string | null;

  @Expose()
  status: string;

  @Expose()
  plan: string;

  @Expose()
  trialEndsAt: Date | null;

  @Expose()
  subscriptionEndsAt: Date | null;

  @Expose()
  maxLocations: number;

  @Expose()
  visualTheme: string;

  @Expose()
  createdAt: Date;

  @Expose()
  updatedAt: Date;

  constructor(partial: Partial<TenantResponseDto>) {
    Object.assign(this, partial);
  }
}
