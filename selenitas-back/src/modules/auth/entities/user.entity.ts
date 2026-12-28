import { Entity, Column, Index, ManyToOne, JoinColumn } from 'typeorm';
import { BaseEntity } from '../../../database/base.entity.js';
import { TenantEntity } from '../../tenants/entities/tenant.entity.js';

/**
 * Usuario del sistema Arkad (empleado, cajero, Tenant Admin o Super Admin).
 *
 * Cada usuario pertenece a un Tenant (excepto Super Admin, cuyo tenantId es
 * nulo). El password se almacena hasheado con bcrypt (nunca en texto plano).
 */
@Entity('users')
export class UserEntity extends BaseEntity {
  @Column({ type: 'varchar', length: 150 })
  name: string;

  @Column({ type: 'varchar', length: 150, unique: true })
  @Index({ unique: true })
  email: string;

  @Column({ type: 'varchar', length: 255 })
  password: string; // hash de bcrypt

  @Column({
    type: 'enum',
    enum: ['SUPER_ADMIN', 'TENANT_ADMIN', 'EMPLOYEE'],
    default: 'EMPLOYEE',
  })
  role: 'SUPER_ADMIN' | 'TENANT_ADMIN' | 'EMPLOYEE';

  @Column({ name: 'tenant_id', type: 'uuid', nullable: true })
  declare tenantId: string | null;

  @ManyToOne(() => TenantEntity)
  @JoinColumn({
    name: 'tenant_id',
    foreignKeyConstraintName: 'FK_users_tenant',
  })
  tenant: TenantEntity | null;

  @Column({ type: 'boolean', default: true })
  isActive: boolean;
}
