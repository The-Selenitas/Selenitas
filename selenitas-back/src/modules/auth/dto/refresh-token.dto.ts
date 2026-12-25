import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString } from 'class-validator';

export class RefreshTokenDto {
  @ApiPropertyOptional({ description: 'Refresh token (alternativa al header Bearer)' })
  @IsString()
  @IsOptional()
  refreshToken?: string;
}
