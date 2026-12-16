import { IsString, IsEmail, IsOptional, IsEnum } from 'class-validator';
import type { Role } from '../../../common/constants/roles.constant.js';

export class RegisterDto {
  @IsString()
  name: string;

  @IsEmail()
  email: string;

  @IsString()
  password: string;

  @IsEnum(['SUPER_ADMIN', 'TENANT_ADMIN', 'EMPLOYEE'])
  @IsOptional()
  role?: Role = 'EMPLOYEE';

  @IsString()
  @IsOptional()
  tenantId?: string;
}
