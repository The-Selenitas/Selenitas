import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, Repository } from 'typeorm';
import { BranchEntity } from './entities/branch.entity.js';
import { CreateBranchDto } from './dto/create-branch.dto.js';
import { UpdateBranchDto } from './dto/update-branch.dto.js';
import { BranchResponseDto } from './dto/branch-response.dto.js';
import { BranchListResponseDto } from './dto/branch-list-response.dto.js';
import { TenantsService } from '../tenants/tenants.service.js';
import { ErrorCodes } from '../../common/constants/error-codes.constant.js';
import type { JwtPayload } from '../../common/guards/jwt.strategy.js';

/**
 * Gestión de sedes por Tenant según cupo asignado (hu-002).
 *
 * Reglas: cupo default 3 sedes por tenant (ajustable por Super Admin),
 * rechazo de duplicados de código/nombre, única sede principal y borrado
 * lógico. Todo filtro incluye `tenantId` del JWT para garantizar aislamiento
 * `schema-per-tenant` (ADR-001 / contratos_api.md §8).
 */
@Injectable()
export class BranchesService {
  constructor(
    @InjectRepository(BranchEntity)
    private readonly branchesRepository: Repository<BranchEntity>,
    private readonly tenantsService: TenantsService,
  ) {}

  private resolveTenantId(user: JwtPayload): string {
    if (!user.tenantId) {
      throw new ForbiddenException({
        code: ErrorCodes.FORBIDDEN,
        message: 'Acceso denegado: el usuario no pertenece a ningún tenant.',
      });
    }
    return user.tenantId;
  }

  private async assertCanMutate(tenantId: string): Promise<void> {
    if (!(await this.tenantsService.isSubscriptionActive(tenantId))) {
      throw new ForbiddenException({
        code: ErrorCodes.SUBSCRIPTION_BLOCKED,
        message:
          'La suscripción del tenant no está activa; solo se permiten lecturas.',
      });
    }
  }

  private async findTenantBranch(
    id: string,
    tenantId: string,
  ): Promise<BranchEntity> {
    const branch = await this.branchesRepository.findOne({
      where: { id, tenantId, deletedAt: IsNull() },
    });
    if (!branch) {
      throw new NotFoundException({
        code: ErrorCodes.RESOURCE_NOT_FOUND,
        message: 'Sede no encontrada en el tenant actual.',
      });
    }
    return branch;
  }

  private async assertUnique(
    tenantId: string,
    dto: { code?: string; name?: string },
    excludeId?: string,
  ): Promise<void> {
    const conditions = [];
    if (dto.code) conditions.push({ tenantId, code: dto.code });
    if (dto.name) conditions.push({ tenantId, name: dto.name });
    if (conditions.length === 0) return;

    const matches = await this.branchesRepository.find({
      where: conditions,
    });
    const conflict = matches.find((branch) => branch.id !== excludeId);
    if (!conflict) return;

    const isCodeConflict = dto.code && conflict.code === dto.code;
    throw new ConflictException({
      code: isCodeConflict
        ? ErrorCodes.BRANCH_CODE_CONFLICT
        : ErrorCodes.BRANCH_NAME_CONFLICT,
      message: isCodeConflict
        ? 'Ya existe una sede con ese código en el tenant.'
        : 'Ya existe una sede con ese nombre en el tenant.',
    });
  }

  private async setSingleMain(tenantId: string): Promise<void> {
    const currentMain = await this.branchesRepository.findOne({
      where: { tenantId, isMain: true, deletedAt: IsNull() },
    });
    if (currentMain) {
      currentMain.isMain = false;
      await this.branchesRepository.save(currentMain);
    }
  }

  async create(
    dto: CreateBranchDto,
    user: JwtPayload,
  ): Promise<BranchResponseDto> {
    const tenantId = this.resolveTenantId(user);
    await this.assertCanMutate(tenantId);

    const maxBranches = await this.tenantsService.getMaxBranches(tenantId);
    const used = await this.branchesRepository.count({
      where: { tenantId, deletedAt: IsNull() },
    });
    if (used >= maxBranches) {
      throw new ConflictException({
        code: ErrorCodes.BRANCH_LIMIT_REACHED,
        message: `Cupo de sedes alcanzado (${maxBranches}). Ajuste el cupo con Super Admin para crear más sedes.`,
      });
    }

    await this.assertUnique(tenantId, dto);

    const isMain = dto.isMain === true || used === 0;
    if (isMain) {
      await this.setSingleMain(tenantId);
    }

    const branch = this.branchesRepository.create({
      code: dto.code,
      name: dto.name,
      address: dto.address ?? null,
      phone: dto.phone ?? null,
      isMain,
      isActive: true,
      tenantId,
    });
    const saved = await this.branchesRepository.save(branch);
    return new BranchResponseDto(saved);
  }

  async findAll(user: JwtPayload): Promise<BranchListResponseDto> {
    const tenantId = this.resolveTenantId(user);
    const items = await this.branchesRepository.find({
      where: { tenantId, deletedAt: IsNull() },
      order: { isMain: 'DESC', code: 'ASC' },
    });
    const maxBranches = await this.tenantsService.getMaxBranches(tenantId);
    return {
      items: items.map((branch) => new BranchResponseDto(branch)),
      meta: {
        total: items.length,
        maxBranches,
        used: items.length,
        remaining: Math.max(0, maxBranches - items.length),
      },
    };
  }

  async findOne(id: string, user: JwtPayload): Promise<BranchResponseDto> {
    const tenantId = this.resolveTenantId(user);
    const branch = await this.findTenantBranch(id, tenantId);
    return new BranchResponseDto(branch);
  }

  async update(
    id: string,
    dto: UpdateBranchDto,
    user: JwtPayload,
  ): Promise<BranchResponseDto> {
    const tenantId = this.resolveTenantId(user);
    await this.assertCanMutate(tenantId);

    const branch = await this.findTenantBranch(id, tenantId);
    await this.assertUnique(tenantId, dto, id);

    if (dto.isMain === true && !branch.isMain) {
      await this.setSingleMain(tenantId);
    }
    if (dto.isMain === false && branch.isMain) {
      throw new ConflictException({
        code: ErrorCodes.BUSINESS_RULE_VIOLATION,
        message:
          'Debe designar otra sede principal antes de desmarcar la sede actual.',
      });
    }

    Object.assign(branch, dto);
    const saved = await this.branchesRepository.save(branch);
    return new BranchResponseDto(saved);
  }

  async remove(id: string, user: JwtPayload): Promise<void> {
    const tenantId = this.resolveTenantId(user);
    await this.assertCanMutate(tenantId);

    const branch = await this.findTenantBranch(id, tenantId);
    if (branch.isMain) {
      throw new ConflictException({
        code: ErrorCodes.BUSINESS_RULE_VIOLATION,
        message:
          'No se puede eliminar la sede principal; designe otra sede principal primero.',
      });
    }
    await this.branchesRepository.softRemove(branch);
  }
}
