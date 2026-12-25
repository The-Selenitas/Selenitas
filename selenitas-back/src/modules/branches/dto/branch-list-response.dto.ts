import { ApiProperty } from '@nestjs/swagger';
import { BranchResponseDto } from './branch-response.dto.js';

/** Lista de sedes con metadata del cupo del tenant (hu-002). */
export class BranchListMetaDto {
  @ApiProperty({ example: 2 })
  total: number;

  @ApiProperty({ example: 3, description: 'Cupo máximo de sedes del tenant.' })
  maxBranches: number;

  @ApiProperty({ example: 2, description: 'Sedes activas usadas.' })
  used: number;

  @ApiProperty({ example: 1, description: 'Cupo disponible.' })
  remaining: number;
}

export class BranchListResponseDto {
  @ApiProperty({ type: [BranchResponseDto] })
  items: BranchResponseDto[];

  @ApiProperty({ type: BranchListMetaDto })
  meta: BranchListMetaDto;
}
