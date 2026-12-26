import {
  IsString,
  IsEmail,
  IsOptional,
  IsEnum,
  IsInt,
  Min,
  Max,
  IsDateString,
  Matches,
} from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { TENANT_SLUG_REGEX } from '../../../common/constants/error-codes.constant.js';
import { Type } from 'class-transformer';
import {
  BUSINESS_TYPES,
  DEFAULT_BUSINESS_TYPE,
  type BusinessType,
} from '../../../common/constants/business-type.constant.js';

export enum TenantStatus {
  TRIAL = 'trial',
  ACTIVE = 'active',
  EXPIRED = 'expired',
  SUSPENDED = 'suspended',
}

export class CreateTenantDto {
  @IsString()
  name: string;

  @ApiPropertyOptional({ pattern: String(TENANT_SLUG_REGEX) })
  @IsString()
  @Matches(TENANT_SLUG_REGEX)
  @IsOptional()
  slug?: string;

  @IsString()
  @IsOptional()
  legalName?: string;

  @IsString()
  nit: string;

  @IsEmail()
  email: string;

  @IsString()
  @IsOptional()
  phone?: string;

  @IsString()
  @IsOptional()
  address?: string;

  @IsEnum(TenantStatus)
  @IsOptional()
  status?: TenantStatus;

  @IsInt()
  @Min(1)
  @Max(50)
  @Type(() => Number)
  @IsOptional()
  maxLocations?: number = 3;

  @ApiPropertyOptional({ enum: BUSINESS_TYPES, default: DEFAULT_BUSINESS_TYPE })
  @IsEnum(BUSINESS_TYPES)
  @IsOptional()
  businessType?: BusinessType = DEFAULT_BUSINESS_TYPE;

  @ApiPropertyOptional({ example: 'general' })
  @IsString()
  @IsOptional()
  visualTheme?: string;

  @IsDateString()
  @IsOptional()
  trialEndsAt?: string;
}
