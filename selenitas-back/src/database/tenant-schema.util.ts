import { BadRequestException, Injectable } from '@nestjs/common';
import { DataSource, type EntityManager } from 'typeorm';
import { isValidTenantSchema } from '../common/constants/error-codes.constant.js';

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Deriva el nombre físico inmutable del esquema de un Tenant (ADR-001 §1).
 * Se basa en el UUID del Tenant, nunca en su slug (que es editable).
 */
export function deriveTenantSchema(tenantId: string): string {
  if (!UUID_REGEX.test(tenantId)) {
    throw new BadRequestException('Identificador de tenant inválido.');
  }
  return `tenant_${tenantId.replace(/-/g, '').slice(0, 16).toLowerCase()}`;
}

/** Valida y escapa un identificador de esquema para SQL (ADR-001 §2). */
export function quoteTenantSchema(schema: string): string {
  if (!isValidTenantSchema(schema)) {
    throw new BadRequestException('Esquema de tenant inválido.');
  }
  return `"${schema}"`;
}

/**
 * Sentencia `SET LOCAL` fail-closed para el contexto de un Tenant.
 * No incluye `public`: las tablas globales se califican explícitamente cuando
 * un caso de uso lo requiere. El prefijo `LOCAL` evita fugas entre conexiones
 * del pool (compatible con PgBouncer en modo transacción).
 */
export function buildSetLocalSearchPathSql(schema: string): string {
  return `SET LOCAL search_path TO ${quoteTenantSchema(schema)}`;
}

/**
 * Ejecuta una unidad de trabajo dentro de la transacción y el `search_path`
 * exclusivo de un esquema de Tenant validado (ADR-001 §2 / en-002).
 *
 * El contexto se deriva siempre de identidad/autorización server-side; nunca
 * se acepta un esquema crudo proveniente del cliente.
 */
@Injectable()
export class TenantSchemaContext {
  constructor(private readonly dataSource: DataSource) {}

  async runInTenantSchema<T>(
    schema: string,
    work: (manager: EntityManager) => Promise<T>,
  ): Promise<T> {
    const sql = buildSetLocalSearchPathSql(schema);
    return this.dataSource.transaction(async (manager) => {
      await manager.query(sql);
      return work(manager);
    });
  }
}
