import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Expose } from 'class-transformer';
import {
  BUSINESS_TYPES,
  type BusinessType,
} from '../../../common/constants/business-type.constant.js';

/**
 * Respuesta segura del Tenant (expone solo campos públicos, oculta datos
 * internos si los hubiera). Se usa para serializar respuestas de la API.
 */
export class TenantResponseDto {
  @ApiProperty({ format: 'uuid' })
  @Expose()
  id: string;

  @ApiProperty()
  @Expose()
  name: string;

  @ApiProperty({ description: 'Slug público único del tenant' })
  @Expose()
  slug: string;

  @ApiPropertyOptional({ nullable: true })
  @Expose()
  legalName: string | null;

  @ApiPropertyOptional({ nullable: true })
  @Expose()
  nit: string | null;

  @ApiProperty()
  @Expose()
  email: string;

  @ApiPropertyOptional({ nullable: true })
  @Expose()
  phone: string | null;

  @ApiPropertyOptional({ nullable: true })
  @Expose()
  address: string | null;

  @ApiProperty()
  @Expose()
  status: string;

  @ApiProperty()
  @Expose()
  plan: string;

  @ApiPropertyOptional({ nullable: true })
  @Expose()
  trialEndsAt: Date | null;

  @ApiPropertyOptional({ nullable: true })
  @Expose()
  subscriptionEndsAt: Date | null;

  @ApiProperty({ description: 'Cupo de sedes asignado (default 3)' })
  @Expose()
  maxLocations: number;

  @ApiProperty({ enum: BUSINESS_TYPES })
  @Expose()
  businessType: BusinessType;

  @ApiProperty({ description: 'Token del motivo visual derivado del tipo de negocio' })
  @Expose()
  visualTheme: string;

  @ApiProperty({ format: 'date-time' })
  @Expose()
  createdAt: Date;

  @ApiProperty({ format: 'date-time' })
  @Expose()
  updatedAt: Date;

  constructor(partial: Partial<TenantResponseDto>) {
    Object.assign(this, partial);
  }
}
