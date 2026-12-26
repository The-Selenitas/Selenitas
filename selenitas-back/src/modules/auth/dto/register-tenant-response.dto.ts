import { ApiProperty } from '@nestjs/swagger';
import { Expose, Type } from 'class-transformer';
import type { BusinessType } from '../../../common/constants/business-type.constant.js';

class RegisteredTenantDto {
  @ApiProperty({ format: 'uuid' })
  @Expose()
  id: string;

  @ApiProperty()
  @Expose()
  name: string;

  @ApiProperty()
  @Expose()
  slug: string;

  @ApiProperty({ description: 'Esquema determinista ADR-001, inmutable' })
  @Expose()
  schemaName: string;

  @ApiProperty({ enum: ['GENERAL_STORE', 'BAKERY', 'CAFE', 'LIQUOR_STORE'] })
  @Expose()
  businessType: BusinessType;

  @ApiProperty({ enum: ['trial', 'active', 'expired', 'suspended'] })
  @Expose()
  status: string;

  @ApiProperty({ description: 'Cupo de sedes asignado (default 3)' })
  @Expose()
  maxBranches: number;
}

class RegisteredSubscriptionDto {
  @ApiProperty({ description: 'Identificador de la suscripción trial del tenant' })
  @Expose()
  id: string;

  @ApiProperty({ example: 'SINGLE_PLAN' })
  @Expose()
  planCode: 'SINGLE_PLAN';

  @ApiProperty({ example: 'TRIAL' })
  @Expose()
  status: 'TRIAL';

  @ApiProperty({ format: 'date-time' })
  @Expose()
  trialStartsAt: string;

  @ApiProperty({ format: 'date-time', description: 'Fin de la prueba de 3 días (BUSINESS_RULES.TRIAL_DAYS)' })
  @Expose()
  trialEndsAt: string;
}

class RegisteredAdminUserDto {
  @ApiProperty({ format: 'uuid' })
  @Expose()
  id: string;

  @ApiProperty({ format: 'email' })
  @Expose()
  email: string;

  @ApiProperty()
  @Expose()
  fullName: string;

  @ApiProperty({ example: 'TENANT_ADMIN' })
  @Expose()
  role: 'TENANT_ADMIN';
}

/** Respuesta 201 de POST /auth/register-tenant (hu-001 / contratos_api.md §7.1). */
export class RegisterTenantResponseDto {
  @ApiProperty({ type: RegisteredTenantDto })
  @Expose()
  @Type(() => RegisteredTenantDto)
  tenant: RegisteredTenantDto;

  @ApiProperty({ type: RegisteredSubscriptionDto })
  @Expose()
  @Type(() => RegisteredSubscriptionDto)
  subscription: RegisteredSubscriptionDto;

  @ApiProperty({ type: RegisteredAdminUserDto })
  @Expose()
  @Type(() => RegisteredAdminUserDto)
  adminUser: RegisteredAdminUserDto;

  @ApiProperty()
  @Expose()
  accessToken: string;

  @ApiProperty()
  @Expose()
  refreshToken: string;

  constructor(partial: Partial<RegisterTenantResponseDto>) {
    Object.assign(this, partial);
  }
}
