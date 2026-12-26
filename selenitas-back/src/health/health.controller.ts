import {
  Controller,
  Get,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { DataSource } from 'typeorm';
import { Public } from '../common/decorators/public.decorator.js';
import { ErrorCodes } from '../common/constants/error-codes.constant.js';

export interface HealthResponseDto {
  status: 'ok';
  database: 'up';
  timestamp: string;
}

/** Health check público para orquestadores y verificación de arranque (en-002). */
@ApiTags('health')
@Injectable()
@Controller('health')
export class HealthController {
  constructor(private readonly dataSource: DataSource) {}

  @Public()
  @Get()
  @ApiOperation({ summary: 'Verifica disponibilidad del servicio y PostgreSQL' })
  @ApiResponse({ status: 200, description: 'Servicio y base de datos disponibles' })
  @ApiResponse({ status: 503, description: 'Base de datos no disponible' })
  async check(): Promise<HealthResponseDto> {
    try {
      await this.dataSource.query('SELECT 1');
    } catch {
      throw new ServiceUnavailableException({
        code: ErrorCodes.INTERNAL_ERROR,
        message: 'La base de datos no está disponible.',
      });
    }
    return {
      status: 'ok',
      database: 'up',
      timestamp: new Date().toISOString(),
    };
  }
}
