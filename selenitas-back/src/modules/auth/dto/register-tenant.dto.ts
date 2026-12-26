import {
  IsString,
  IsEmail,
  IsOptional,
  IsEnum,
  MinLength,
  MaxLength,
  Matches,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  BUSINESS_TYPES,
  DEFAULT_BUSINESS_TYPE,
  type BusinessType,
} from '../../../common/constants/business-type.constant.js';
import { TENANT_SLUG_REGEX } from '../../../common/constants/error-codes.constant.js';

/** Política de contraseña fuerte: >= 8 caracteres, mayúscula, minúscula y dígito. */
export const STRONG_PASSWORD_REGEX = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,}$/;

/**
 * Registro atómico de Tenant + cuenta madre TENANT_ADMIN (hu-001).
 * Contrato: 03_diseno/contratos_api.md §7.1 `RegisterTenantRequestDto`.
 */
export class RegisterTenantRequestDto {
  @ApiProperty({ minLength: 2, maxLength: 120, example: 'Panadería Central' })
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  tenantName: string;

  @ApiProperty({
    pattern: String(TENANT_SLUG_REGEX),
    minLength: 3,
    maxLength: 64,
    example: 'panaderia-central',
  })
  @IsString()
  @MinLength(3)
  @MaxLength(64)
  @Matches(TENANT_SLUG_REGEX)
  slug: string;

  @ApiPropertyOptional({ enum: BUSINESS_TYPES, default: DEFAULT_BUSINESS_TYPE })
  @IsEnum(BUSINESS_TYPES)
  @IsOptional()
  businessType?: BusinessType = DEFAULT_BUSINESS_TYPE;

  @ApiProperty({ minLength: 2, maxLength: 150, example: 'María López' })
  @IsString()
  @MinLength(2)
  @MaxLength(150)
  ownerName: string;

  @ApiProperty({ format: 'email', example: 'admin@panaderia.com' })
  @IsEmail()
  ownerEmail: string;

  @ApiProperty({
    minLength: 8,
    description: 'Mínimo 8 caracteres con mayúscula, minúscula y dígito',
  })
  @IsString()
  @Matches(STRONG_PASSWORD_REGEX)
  password: string;

  @ApiPropertyOptional({ maxLength: 30 })
  @IsString()
  @MaxLength(30)
  @IsOptional()
  nit?: string;

  @ApiPropertyOptional({ maxLength: 30 })
  @IsString()
  @MaxLength(30)
  @IsOptional()
  phone?: string;
}
