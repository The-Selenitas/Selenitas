import { Entity, Column, Index, JoinColumn, ManyToOne, Unique } from 'typeorm';
import { BaseEntity } from '../../../database/base.entity.js';
import { TenantEntity } from '../../tenants/entities/tenant.entity.js';

/**
 * Sede de un Tenant (hu-002).
 *
 * El inventario y la cartera acreditada se separan por `branch_id`.
 * El acceso siempre se filtra por `tenant_id` resuelto desde el JWT;
 * nunca se acepta `tenantId` del cliente (ADR-001 / contratos_api.md §8).
 * El borrado es lógico (`deleted_at` en `BaseEntity`), nunca físico.
 */
@Entity('branches')
@Unique('uq_branches_tenant_code', ['tenantId', 'code'])
@Unique('uq_branches_tenant_name', ['tenantId', 'name'])
export class BranchEntity extends BaseEntity {
  @Index()
  @Column({ type: 'varchar', length: 32 })
  code: string;

  @Column({ type: 'varchar', length: 120 })
  name: string;

  @Column({ type: 'varchar', length: 255, nullable: true })
  address: string | null;

  @Column({ type: 'varchar', length: 30, nullable: true })
  phone: string | null;

  @Column({ name: 'is_main', type: 'boolean', default: false })
  isMain: boolean;

  @Column({ name: 'is_active', type: 'boolean', default: true })
  isActive: boolean;

  /** Tenant dueño de la sede (mapea la FK `FK_branches_tenant` de la migración). */
  @ManyToOne(() => TenantEntity, { nullable: true })
  @JoinColumn({
    name: 'tenant_id',
    foreignKeyConstraintName: 'FK_branches_tenant',
  })
  tenant?: TenantEntity | null;
}
