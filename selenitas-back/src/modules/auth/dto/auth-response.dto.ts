import { ApiProperty } from '@nestjs/swagger';
import { Expose } from 'class-transformer';

/** Respuesta de login/registro/refresh (03_diseno/contratos_api.md §7.1). */
export class AuthResponseDto {
  @ApiProperty({ description: 'JWT de acceso con rol y contexto de tenant' })
  @Expose()
  accessToken: string;

  @ApiProperty({ description: 'JWT para renovar el acceso' })
  @Expose()
  refreshToken: string;

  @ApiProperty({
    type: 'object',
    properties: {
      id: { type: 'string', format: 'uuid' },
      email: { type: 'string', format: 'email' },
      fullName: { type: 'string' },
      role: {
        type: 'string',
        enum: ['SUPER_ADMIN', 'TENANT_ADMIN', 'EMPLOYEE'],
      },
      tenantId: { type: 'string', format: 'uuid', nullable: true },
      branchId: { type: 'string', format: 'uuid', nullable: true },
      permissions: { type: 'array', items: { type: 'string' } },
    },
  })
  @Expose()
  user: {
    id: string;
    email: string;
    fullName: string;
    role: string;
    tenantId: string | null;
    branchId: string | null;
    permissions: string[];
  };

  constructor(partial: Partial<AuthResponseDto>) {
    Object.assign(this, partial);
  }
}
