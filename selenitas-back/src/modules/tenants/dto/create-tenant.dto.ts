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

export enum TenantStatus {
  TRIAL = 'trial',
  ACTIVE = 'active',
  EXPIRED = 'expired',
  SUSPENDED = 'suspended',
}

export class CreateTenantDto {
  @IsString()
  name: string;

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

  @IsString()
  @IsOptional()
  visualTheme?: string = 'general';

  @IsDateString()
  @IsOptional()
  trialEndsAt?: string;
}
