import {
  Entity,
  PrimaryGeneratedColumn,
  CreateDateColumn,
  UpdateDateColumn,
  DeleteDateColumn,
  Column,
} from 'typeorm';

/**
 * Entidad base para todas las tablas del dominio Arkad.
 *
 * - `id`: UUID generado por la base de datos.
 * - `tenantId`: aislamiento multi-tenant estricto. Todas las consultas deben
 *   filtrar por este campo para evitar fugas de datos entre empresas.
 * - `createdAt` / `updatedAt`: auditoría temporal de creación y modificación.
 * - `deletedAt`: borrado lógico (soft delete). Los registros eliminados no se
 *   muestran por defecto pero se conservan para integridad financiera e
 *   trazabilidad (Ley 1581 de 2012).
 */
@Entity()
export abstract class BaseEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'tenant_id', type: 'uuid', nullable: true })
  tenantId: string | null;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;

  @DeleteDateColumn({ name: 'deleted_at', nullable: true })
  deletedAt: Date | null;
}
