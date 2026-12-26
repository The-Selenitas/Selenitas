import {
  IsString,
  IsEmail,
  IsOptional,
  IsEnum,
  IsInt,
  Min,
  Max,
  IsDateString,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { TenantStatus } from './create-tenant.dto.js';
import {
  BUSINESS_TYPES,
  type BusinessType,
} from '../../../common/constants/business-type.constant.js';

export class UpdateTenantDto {
  @IsString()
  @IsOptional()
  name?: string;

  @IsString()
  @IsOptional()
  legalName?: string;

  @IsString()
  @IsOptional()
  nit?: string;

  @IsEmail()
  @IsOptional()
  email?: string;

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
  maxLocations?: number;

  @ApiPropertyOptional({ enum: BUSINESS_TYPES })
  @IsEnum(BUSINESS_TYPES)
  @IsOptional()
  businessType?: BusinessType;

  @ApiPropertyOptional({ example: 'panaderia' })
  @IsString()
  @IsOptional()
  visualTheme?: string;

  @IsDateString()
  @IsOptional()
  trialEndsAt?: string;

  @IsDateString()
  @IsOptional()
  subscriptionEndsAt?: string;
}
