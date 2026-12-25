import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { BranchesService } from './branches.service.js';
import { CreateBranchDto } from './dto/create-branch.dto.js';
import { UpdateBranchDto } from './dto/update-branch.dto.js';
import { BranchResponseDto } from './dto/branch-response.dto.js';
import { BranchListResponseDto } from './dto/branch-list-response.dto.js';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard.js';
import { RolesGuard } from '../../common/guards/roles.guard.js';
import { Roles } from '../../common/decorators/roles.decorator.js';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { Roles as RolesConstant } from '../../common/constants/roles.constant.js';
import type { JwtPayload } from '../../common/guards/jwt.strategy.js';

/** Endpoints de sedes por tenant (contratos_api.md §6.3, hu-002). */
@ApiTags('branches')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('branches')
export class BranchesController {
  constructor(private readonly branchesService: BranchesService) {}

  @Roles(RolesConstant.TENANT_ADMIN)
  @Post()
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Crear sede respetando el cupo del tenant' })
  @ApiResponse({ status: 201, type: BranchResponseDto })
  @ApiResponse({
    status: 403,
    description: 'Sin permisos o suscripción bloqueada',
  })
  @ApiResponse({
    status: 409,
    description: 'Cupo agotado o código/nombre duplicado',
  })
  async create(
    @Body() dto: CreateBranchDto,
    @CurrentUser() user: JwtPayload,
  ): Promise<BranchResponseDto> {
    return this.branchesService.create(dto, user);
  }

  @Roles(RolesConstant.TENANT_ADMIN, RolesConstant.EMPLOYEE)
  @Get()
  @ApiOperation({ summary: 'Listar sedes del tenant con metadata de cupo' })
  @ApiResponse({ status: 200, type: BranchListResponseDto })
  async findAll(
    @CurrentUser() user: JwtPayload,
  ): Promise<BranchListResponseDto> {
    return this.branchesService.findAll(user);
  }

  @Roles(RolesConstant.TENANT_ADMIN, RolesConstant.EMPLOYEE)
  @Get(':id')
  @ApiOperation({ summary: 'Detalle de una sede del tenant' })
  @ApiResponse({ status: 200, type: BranchResponseDto })
  @ApiResponse({ status: 404, description: 'Sede no encontrada' })
  async findOne(
    @Param('id') id: string,
    @CurrentUser() user: JwtPayload,
  ): Promise<BranchResponseDto> {
    return this.branchesService.findOne(id, user);
  }

  @Roles(RolesConstant.TENANT_ADMIN)
  @Patch(':id')
  @ApiOperation({ summary: 'Actualizar una sede del tenant' })
  @ApiResponse({ status: 200, type: BranchResponseDto })
  @ApiResponse({ status: 403, description: 'Sin permisos o suscripción bloqueada' })
  @ApiResponse({ status: 404, description: 'Sede no encontrada' })
  @ApiResponse({ status: 409, description: 'Conflicto de unicidad o sede principal' })
  async update(
    @Param('id') id: string,
    @Body() dto: UpdateBranchDto,
    @CurrentUser() user: JwtPayload,
  ): Promise<BranchResponseDto> {
    return this.branchesService.update(id, dto, user);
  }

  @Roles(RolesConstant.TENANT_ADMIN)
  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Eliminación lógica (soft delete) de una sede' })
  @ApiResponse({ status: 204, description: 'Sede eliminada' })
  @ApiResponse({ status: 403, description: 'Sin permisos o suscripción bloqueada' })
  @ApiResponse({ status: 404, description: 'Sede no encontrada' })
  @ApiResponse({ status: 409, description: 'No se puede eliminar la sede principal' })
  async remove(
    @Param('id') id: string,
    @CurrentUser() user: JwtPayload,
  ): Promise<void> {
    return this.branchesService.remove(id, user);
  }
}
