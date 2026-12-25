import { ApiProperty } from '@nestjs/swagger';
import { Expose } from 'class-transformer';

/** Perfil/contexto del usuario autenticado (GET /api/v1/auth/me). */
export class AuthMeResponseDto {
  @ApiProperty({ format: 'uuid' })
  @Expose()
  id: string;

  @ApiProperty({ format: 'email' })
  @Expose()
  email: string;

  @ApiProperty()
  @Expose()
  fullName: string;

  @ApiProperty({ enum: ['SUPER_ADMIN', 'TENANT_ADMIN', 'EMPLOYEE'] })
  @Expose()
  role: string;

  @ApiProperty({ nullable: true, format: 'uuid' })
  @Expose()
  tenantId: string | null;

  @ApiProperty({ nullable: true, pattern: '^tenant_[a-f0-9]{16}$' })
  @Expose()
  tenantSchema: string | null;

  @ApiProperty({ nullable: true, format: 'uuid' })
  @Expose()
  branchId: string | null;

  @ApiProperty({ type: [String] })
  @Expose()
  permissions: string[];

  constructor(partial: Partial<AuthMeResponseDto>) {
    Object.assign(this, partial);
  }
}
