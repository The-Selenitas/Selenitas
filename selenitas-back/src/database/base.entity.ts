import {
  PrimaryGeneratedColumn,
  CreateDateColumn,
  UpdateDateColumn,
  DeleteDateColumn,
  Column,
} from 'typeorm';

/**
 * Entidad base para todas las tablas del dominio Arkad.
 *
 * Es una clase abstracta SIN `@Entity()`: solo aporta columnas heredadas a las
 * entidades concretas (con `@Entity()` TypeORM la registraba como tabla física
 * `base_entity` inexistente en las migraciones).
 *
 * - `id`: UUID generado por la base de datos.
 * - `tenantId`: aislamiento multi-tenant estricto. Todas las consultas deben
 *   filtrar por este campo para evitar fugas de datos entre empresas.
 * - `createdAt` / `updatedAt`: auditoría temporal (`timestamptz`, igual que en
 *   `InitialArkadSchema`).
 * - `deletedAt`: borrado lógico (soft delete). Los registros eliminados no se
 *   muestran por defecto pero se conservan para integridad financiera y
 *   trazabilidad (Ley 1581 de 2012).
 */
export abstract class BaseEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'tenant_id', type: 'uuid', nullable: true })
  tenantId: string | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamp with time zone' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamp with time zone' })
  updatedAt: Date;

  @DeleteDateColumn({
    name: 'deleted_at',
    type: 'timestamp with time zone',
    nullable: true,
  })
  deletedAt: Date | null;
}
