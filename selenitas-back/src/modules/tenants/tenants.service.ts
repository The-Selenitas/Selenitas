import {
  Injectable,
  NotFoundException,
  ConflictException,
  ForbiddenException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, Repository } from 'typeorm';
import { TenantEntity } from './entities/tenant.entity.js';
import { CreateTenantDto } from './dto/create-tenant.dto.js';
import { UpdateTenantDto } from './dto/update-tenant.dto.js';
import { TenantResponseDto } from './dto/tenant-response.dto.js';
import type { JwtPayload } from '../../common/guards/jwt.strategy.js';
import { ErrorCodes } from '../../common/constants/error-codes.constant.js';
import { BUSINESS_RULES } from '../../common/constants/business-rules.constant.js';
import {
  BUSINESS_THEME_BY_TYPE,
  DEFAULT_BUSINESS_TYPE,
} from '../../common/constants/business-type.constant.js';

/**
 * Servicio de Tenants - lógica de negocio de empresas y suscripción SaaS.
 *
 * Atiende RF-01 (registro/activación de Tenant, gestión de sedes, cupos) y
 * RF-02 (suscripción plan único, prueba de 3 días, avisos de vencimiento).
 * Aplica aislamiento multi-tenant: un usuario de Tenant solo puede operar
 * sobre su propio `tenantId` resolviendo el contexto desde el JWT.
 */
@Injectable()
export class TenantsService {
  constructor(
    @InjectRepository(TenantEntity)
    private readonly tenantsRepository: Repository<TenantEntity>,
  ) {}

  /** Genera un slug público válido a partir del nombre comercial (contratos_api.md §7.1). */
  private slugify(name: string): string {
    return (
      name
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 64) || 'tenant'
    );
  }

  private assertTenantAccess(id: string, user?: JwtPayload): void {
    if (!user || user.role === 'SUPER_ADMIN') {
      return;
    }
    if (user.tenantId !== id) {
      throw new ForbiddenException({
        code: ErrorCodes.FORBIDDEN,
        message: 'Acceso denegado: el tenant solicitado no corresponde a su cuenta.',
      });
    }
  }

  async create(dto: CreateTenantDto): Promise<TenantResponseDto> {
    const conditions: Array<{ email?: string; nit?: string; slug?: string }> = [
      { email: dto.email },
    ];
    if (dto.nit) conditions.push({ nit: dto.nit });
    const slug = dto.slug ?? this.slugify(dto.name);
    conditions.push({ slug });

    const exists = await this.tenantsRepository.findOne({
      where: conditions,
    });
    if (exists) {
      throw new ConflictException({
        code: exists.slug === slug ? ErrorCodes.TENANT_SLUG_CONFLICT : ErrorCodes.TENANT_EMAIL_CONFLICT,
        message: 'Ya existe un tenant con ese slug, correo electrónico o NIT.',
      });
    }

    const businessType = dto.businessType ?? DEFAULT_BUSINESS_TYPE;
    const tenant = this.tenantsRepository.create({
      ...dto,
      slug,
      status: dto.status ?? 'trial',
      maxLocations: dto.maxLocations ?? BUSINESS_RULES.DEFAULT_MAX_BRANCHES,
      businessType,
      visualTheme: dto.visualTheme ?? BUSINESS_THEME_BY_TYPE[businessType],
    });

    const saved = await this.tenantsRepository.save(tenant);
    return new TenantResponseDto(saved);
  }

  async findAll(): Promise<TenantResponseDto[]> {
    const tenants = await this.tenantsRepository.find({
      where: { deletedAt: IsNull() },
      order: { createdAt: 'DESC' },
    });
    return tenants.map((t) => new TenantResponseDto(t));
  }

  async findOne(id: string, user?: JwtPayload): Promise<TenantResponseDto> {
    this.assertTenantAccess(id, user);
    const tenant = await this.tenantsRepository.findOne({
      where: { id, deletedAt: IsNull() },
    });
    if (!tenant) {
      throw new NotFoundException({
        code: ErrorCodes.RESOURCE_NOT_FOUND,
        message: 'Tenant no encontrado.',
      });
    }
    return new TenantResponseDto(tenant);
  }

  async findOneByEmail(email: string): Promise<TenantEntity | null> {
    return this.tenantsRepository.findOne({
      where: { email, deletedAt: IsNull() },
    });
  }

  async update(
    id: string,
    dto: UpdateTenantDto,
    user?: JwtPayload,
  ): Promise<TenantResponseDto> {
    this.assertTenantAccess(id, user);
    const tenant = await this.tenantsRepository.findOne({
      where: { id, deletedAt: IsNull() },
    });
    if (!tenant) {
      throw new NotFoundException({
        code: ErrorCodes.RESOURCE_NOT_FOUND,
        message: 'Tenant no encontrado.',
      });
    }

    if (dto.email || dto.nit) {
      const conditions = [];
      if (dto.email) conditions.push({ email: dto.email });
      if (dto.nit) conditions.push({ nit: dto.nit });
      const exists = await this.tenantsRepository.findOne({
        where: conditions,
      });
      if (exists && exists.id !== id) {
        throw new ConflictException({
          code: ErrorCodes.TENANT_EMAIL_CONFLICT,
          message: 'El correo electrónico o NIT ya está en uso por otro tenant.',
        });
      }
    }

    Object.assign(tenant, dto);
    if (dto.businessType && !dto.visualTheme) {
      tenant.visualTheme = BUSINESS_THEME_BY_TYPE[dto.businessType];
    }
    const saved = await this.tenantsRepository.save(tenant);
    return new TenantResponseDto(saved);
  }

  async remove(id: string): Promise<void> {
    const tenant = await this.tenantsRepository.findOne({
      where: { id, deletedAt: IsNull() },
    });
    if (!tenant) {
      throw new NotFoundException({
        code: ErrorCodes.RESOURCE_NOT_FOUND,
        message: 'Tenant no encontrado.',
      });
    }
    await this.tenantsRepository.softRemove(tenant);
  }

  /**
   * Verifica si el tenant tiene suscripción activa o prueba vigente.
   * Usado por guards de escritura para bloquear mutaciones tras vencimiento
   * (permitiendo solo consulta/exportación, caso borde RF-06 #6).
   */
  async isSubscriptionActive(tenantId: string): Promise<boolean> {
    const tenant = await this.tenantsRepository.findOne({
      where: { id: tenantId, deletedAt: IsNull() },
    });
    if (!tenant) {
      throw new NotFoundException({
        code: ErrorCodes.RESOURCE_NOT_FOUND,
        message: 'Tenant no encontrado.',
      });
    }
    if (tenant.status === 'suspended') {
      return false;
    }

    const now = new Date();
    if (tenant.status === 'trial') {
      return !!tenant.trialEndsAt && tenant.trialEndsAt > now;
    }
    if (tenant.status === 'active') {
      return !!tenant.subscriptionEndsAt && tenant.subscriptionEndsAt > now;
    }
    return false;
  }

  /** Devuelve true si el tenant solo permite lectura por vencimiento. */
  async isReadOnly(tenantId: string): Promise<boolean> {
    return !(await this.isSubscriptionActive(tenantId));
  }

  /** Cupo de sedes asignado al tenant (default 3, ajustable por Super Admin). */
  async getMaxBranches(tenantId: string): Promise<number> {
    const tenant = await this.tenantsRepository.findOne({
      where: { id: tenantId, deletedAt: IsNull() },
    });
    if (!tenant) {
      throw new NotFoundException({
        code: ErrorCodes.RESOURCE_NOT_FOUND,
        message: 'Tenant no encontrado.',
      });
    }
    return tenant.maxLocations ?? BUSINESS_RULES.DEFAULT_MAX_BRANCHES;
  }
}
