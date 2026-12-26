import { Entity, Column, Index, OneToMany } from 'typeorm';
import { BaseEntity } from '../../../database/base.entity.js';
import {
  BUSINESS_TYPES,
  DEFAULT_BUSINESS_TYPE,
  type BusinessType,
} from '../../../common/constants/business-type.constant.js';

/**
 * Empresa (Tenant) del SaaS Arkad.
 *
 * Cada tenant representa un comercio independiente (tienda, panadería,
 * cafetería, licorería). El aislamiento multi-tenant se aplica sobre todas
 * las demás entidades mediante el campo `tenantId`.
 */
@Entity('tenants')
export class TenantEntity extends BaseEntity {
  @Column({ type: 'varchar', length: 150 })
  name: string; // Nombre comercial

  @Column({ type: 'varchar', length: 64, unique: true })
  @Index({ unique: true })
  slug: string; // Identificador público único (contratos_api.md §7.1)

  @Column({ type: 'varchar', length: 150, nullable: true })
  legalName: string | null; // Razón social

  @Column({ type: 'varchar', length: 30, unique: true, nullable: true })
  @Index({ unique: true })
  nit: string | null; // Número de identificación tributaria (opcional en registro)

  @Column({ type: 'varchar', length: 150, unique: true })
  @Index({ unique: true })
  email: string;

  @Column({ type: 'varchar', length: 50, nullable: true })
  phone: string | null;

  @Column({ type: 'text', nullable: true })
  address: string | null;

  @Column({
    type: 'enum',
    enum: ['trial', 'active', 'expired', 'suspended'],
    default: 'trial',
  })
  status: 'trial' | 'active' | 'expired' | 'suspended';

  @Column({ type: 'varchar', length: 50, default: 'plan_unico' })
  plan: string; // Plan único en el MVP

  @Column({ type: 'timestamp with time zone', nullable: true })
  trialEndsAt: Date | null; // Fin de prueba gratuita de 3 días

  @Column({ type: 'timestamp with time zone', nullable: true })
  subscriptionEndsAt: Date | null; // Fin de suscripción activa

  @Column({ type: 'int', default: 3 })
  maxLocations: number; // Cupo de sedes permitido (default 3, hu-002 / ADR-001)

  @Column({
    name: 'business_type',
    type: 'enum',
    enum: BUSINESS_TYPES,
    default: DEFAULT_BUSINESS_TYPE,
  })
  businessType: BusinessType; // Motivo visual elegido por tipo de negocio (hu-004)

  @Column({ type: 'varchar', length: 50, default: 'general' })
  visualTheme: string; // Token de tema derivado de businessType

  @OneToMany(() => TenantEntity, (tenant) => tenant.id)
  locations: TenantEntity[];
}
