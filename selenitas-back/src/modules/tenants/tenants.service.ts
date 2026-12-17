import {
  Injectable,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, Repository } from 'typeorm';
import { TenantEntity } from './entities/tenant.entity.js';
import { CreateTenantDto } from './dto/create-tenant.dto.js';
import { UpdateTenantDto } from './dto/update-tenant.dto.js';
import { TenantResponseDto } from './dto/tenant-response.dto.js';

/**
 * Servicio de Tenants — lógica de negocio de empresas y suscripción SaaS.
 *
 * Atiende RF-01 (registro/activación de Tenant, gestión de sedes, cupos) y
 * RF-02 (suscripción plan único, prueba de 3 días, avisos de vencimiento).
 */
@Injectable()
export class TenantsService {
  constructor(
    @InjectRepository(TenantEntity)
    private readonly tenantsRepository: Repository<TenantEntity>,
  ) {}

  async create(dto: CreateTenantDto): Promise<TenantResponseDto> {
    // Validar unicidad de email y nit a nivel de negocio
    const exists = await this.tenantsRepository.findOne({
      where: [{ email: dto.email }, { nit: dto.nit }],
    });
    if (exists) {
      throw new ConflictException(
        'Ya existe un tenant con ese correo electrónico o NIT.',
      );
    }

    const tenant = this.tenantsRepository.create({
      ...dto,
      status: dto.status ?? 'trial',
      maxLocations: dto.maxLocations ?? 1,
      visualTheme: dto.visualTheme ?? 'general',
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

  async findOne(id: string): Promise<TenantResponseDto> {
    const tenant = await this.tenantsRepository.findOne({
      where: { id, deletedAt: IsNull() },
    });
    if (!tenant) {
      throw new NotFoundException('Tenant no encontrado.');
    }
    return new TenantResponseDto(tenant);
  }

  async findOneByEmail(email: string): Promise<TenantEntity | null> {
    return this.tenantsRepository.findOne({ where: { email, deletedAt: IsNull() } });
  }

  async update(id: string, dto: UpdateTenantDto): Promise<TenantResponseDto> {
    const tenant = await this.tenantsRepository.findOne({
      where: { id, deletedAt: IsNull() },
    });
    if (!tenant) {
      throw new NotFoundException('Tenant no encontrado.');
    }

    // Si se cambia email o nit, verificar que no colisione con otro tenant
    if (dto.email || dto.nit) {
      const conditions: any[] = [];
      if (dto.email) conditions.push({ email: dto.email });
      if (dto.nit) conditions.push({ nit: dto.nit });
      const exists = await this.tenantsRepository.findOne({
        where: conditions,
      });
      if (exists && exists.id !== id) {
        throw new ConflictException(
          'El correo electrónico o NIT ya está en uso por otro tenant.',
        );
      }
    }

    Object.assign(tenant, dto);
    const saved = await this.tenantsRepository.save(tenant);
    return new TenantResponseDto(saved);
  }

  async remove(id: string): Promise<void> {
    const tenant = await this.tenantsRepository.findOne({
      where: { id, deletedAt: IsNull() },
    });
    if (!tenant) {
      throw new NotFoundException('Tenant no encontrado.');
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
      throw new NotFoundException('Tenant no encontrado.');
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

  /**
   * Devuelve true si el tenant solo permite lectura por vencimiento de
   * suscripción o prueba (caso borde RF-06 #6).
   */
  async isReadOnly(tenantId: string): Promise<boolean> {
    return !(await this.isSubscriptionActive(tenantId));
  }
}
