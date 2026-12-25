import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import type { BranchEntity } from '../entities/branch.entity.js';

/** Respuesta de una sede (contratos_api.md §7.3). */
export class BranchResponseDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ example: 'MAIN' })
  code: string;

  @ApiProperty({ example: 'Sede Principal' })
  name: string;

  @ApiPropertyOptional({ nullable: true })
  address: string | null;

  @ApiPropertyOptional({ nullable: true })
  phone: string | null;

  @ApiProperty({ example: true })
  isMain: boolean;

  @ApiProperty({ example: true })
  isActive: boolean;

  @ApiProperty({ format: 'date-time' })
  createdAt: Date;

  @ApiProperty({ format: 'date-time' })
  updatedAt: Date;

  constructor(branch: BranchEntity) {
    this.id = branch.id;
    this.code = branch.code;
    this.name = branch.name;
    this.address = branch.address ?? null;
    this.phone = branch.phone ?? null;
    this.isMain = branch.isMain;
    this.isActive = branch.isActive;
    this.createdAt = branch.createdAt;
    this.updatedAt = branch.updatedAt;
  }
}
