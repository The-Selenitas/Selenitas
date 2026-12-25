import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Patch,
  Delete,
  Query,
  UseGuards,
  HttpCode,
  HttpStatus,
  ForbiddenException,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { TenantsService } from './tenants.service.js';
import { CreateTenantDto } from './dto/create-tenant.dto.js';
import { UpdateTenantDto } from './dto/update-tenant.dto.js';
import { TenantResponseDto } from './dto/tenant-response.dto.js';
import { PaginationDto } from '../../common/dto/pagination.dto.js';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard.js';
import { RolesGuard } from '../../common/guards/roles.guard.js';
import { Roles } from '../../common/decorators/roles.decorator.js';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { Public } from '../../common/decorators/public.decorator.js';
import { Roles as RolesConstant } from '../../common/constants/roles.constant.js';
import { ErrorCodes } from '../../common/constants/error-codes.constant.js';
import type { JwtPayload } from '../../common/guards/jwt.strategy.js';

@ApiTags('tenants')
@ApiBearerAuth()
@Controller('tenants')
export class TenantsController {
  constructor(private readonly tenantsService: TenantsService) {}

  @Public()
  @Post()
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Registrar una nueva empresa (Tenant)' })
  @ApiResponse({ status: 201, type: TenantResponseDto })
  @ApiResponse({ status: 409, description: 'Conflicto: email o NIT ya existen' })
  async create(@Body() dto: CreateTenantDto): Promise<TenantResponseDto> {
    return this.tenantsService.create(dto);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(RolesConstant.SUPER_ADMIN)
  @Get()
  @ApiOperation({ summary: 'Listar todos los tenants (Super Admin)' })
  @ApiResponse({ status: 200, type: [TenantResponseDto] })
  async findAll(
    @Query() _pagination: PaginationDto,
  ): Promise<TenantResponseDto[]> {
    return this.tenantsService.findAll();
  }

  // Rutas /me van antes que /:id para evitar que el parámetro dinámico las capture.
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(RolesConstant.TENANT_ADMIN, RolesConstant.EMPLOYEE)
  @Get('me')
  @ApiOperation({ summary: 'Datos del tenant actual (contexto JWT)' })
  @ApiResponse({ status: 200, type: TenantResponseDto })
  @ApiResponse({ status: 403, description: 'Sin tenant asociado' })
  async findMe(
    @CurrentUser() user: JwtPayload,
  ): Promise<TenantResponseDto> {
    if (!user.tenantId) {
      throw new ForbiddenException({
        code: ErrorCodes.FORBIDDEN,
        message: 'Acceso denegado: el usuario no pertenece a ningún tenant.',
      });
    }
    return this.tenantsService.findOne(user.tenantId, user);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(RolesConstant.TENANT_ADMIN)
  @Patch('me')
  @ApiOperation({ summary: 'Actualizar perfil/tema del tenant actual' })
  @ApiResponse({ status: 200, type: TenantResponseDto })
  @ApiResponse({ status: 403, description: 'Rol sin permisos de administración' })
  async updateMe(
    @CurrentUser() user: JwtPayload,
    @Body() dto: UpdateTenantDto,
  ): Promise<TenantResponseDto> {
    if (!user.tenantId) {
      throw new ForbiddenException({
        code: ErrorCodes.FORBIDDEN,
        message: 'Acceso denegado: el usuario no pertenece a ningún tenant.',
      });
    }
    return this.tenantsService.update(user.tenantId, dto, user);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(RolesConstant.SUPER_ADMIN, RolesConstant.TENANT_ADMIN)
  @Get(':id')
  @ApiOperation({ summary: 'Obtener un tenant por ID (aislado por JWT)' })
  @ApiResponse({ status: 200, type: TenantResponseDto })
  @ApiResponse({ status: 403, description: 'Tenant distinto al de la cuenta' })
  @ApiResponse({ status: 404, description: 'Tenant no encontrado' })
  async findOne(
    @Param('id') id: string,
    @CurrentUser() user: JwtPayload,
  ): Promise<TenantResponseDto> {
    return this.tenantsService.findOne(id, user);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(RolesConstant.SUPER_ADMIN, RolesConstant.TENANT_ADMIN)
  @Patch(':id')
  @ApiOperation({ summary: 'Actualizar un tenant (aislado por JWT)' })
  @ApiResponse({ status: 200, type: TenantResponseDto })
  @ApiResponse({ status: 403, description: 'Tenant distinto al de la cuenta' })
  @ApiResponse({ status: 404, description: 'Tenant no encontrado' })
  async update(
    @Param('id') id: string,
    @Body() dto: UpdateTenantDto,
    @CurrentUser() user: JwtPayload,
  ): Promise<TenantResponseDto> {
    return this.tenantsService.update(id, dto, user);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(RolesConstant.SUPER_ADMIN)
  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Eliminar (soft delete) un tenant (Super Admin)' })
  @ApiResponse({ status: 204, description: 'Eliminado correctamente' })
  @ApiResponse({ status: 404, description: 'Tenant no encontrado' })
  async remove(@Param('id') id: string): Promise<void> {
    return this.tenantsService.remove(id);
  }
}
