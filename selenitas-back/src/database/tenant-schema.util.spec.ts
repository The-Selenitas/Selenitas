import { BadRequestException } from '@nestjs/common';
import { isValidTenantSchema } from '../common/constants/error-codes.constant.js';
import {
  TenantSchemaContext,
  buildSetLocalSearchPathSql,
  deriveTenantSchema,
  quoteTenantSchema,
} from './tenant-schema.util.js';

describe('Contexto de esquema por Tenant (ADR-001 / en-002)', () => {
  const tenantId = '123e4567-e89b-12d3-a456-426614174000';
  const schema = 'tenant_123e4567e89b12d3';

  it('deriva un esquema determinista inmutable desde el UUID del tenant', () => {
    expect(deriveTenantSchema(tenantId)).toBe(schema);
    expect(isValidTenantSchema(schema)).toBe(true);
    expect(deriveTenantSchema(tenantId.toUpperCase())).toBe(schema);
  });

  it('rechaza identificadores de tenant inválidos', () => {
    expect(() => deriveTenantSchema('../public')).toThrow(BadRequestException);
    expect(() => deriveTenantSchema('not-a-uuid')).toThrow(BadRequestException);
  });

  it('bloquea inyección de SQL en el nombre del esquema', () => {
    expect(() =>
      quoteTenantSchema('tenant_1234567890abcdef"; DROP TABLE users; --'),
    ).toThrow(BadRequestException);
    expect(() => quoteTenantSchema('public')).toThrow(BadRequestException);
    expect(() => buildSetLocalSearchPathSql('tenant_XYZ')).toThrow(
      BadRequestException,
    );
  });

  it('construye SET LOCAL search_path fail-closed (sin public)', () => {
    const sql = buildSetLocalSearchPathSql(schema);
    expect(sql).toBe(`SET LOCAL search_path TO "${schema}"`);
    expect(sql).not.toContain('public');
  });

  it('ejecuta SET LOCAL como primera sentencia dentro de la transacción', async () => {
    const queries: string[] = [];
    const work = vi.fn().mockResolvedValue('ok');
    const manager = { query: vi.fn(async (sql: string) => queries.push(sql)) };
    const dataSource = {
      transaction: vi.fn(async (cb: (m: unknown) => Promise<unknown>) =>
        cb(manager),
      ),
    } as any;

    const result = await new TenantSchemaContext(dataSource).runInTenantSchema(
      schema,
      work,
    );

    expect(result).toBe('ok');
    expect(dataSource.transaction).toHaveBeenCalledTimes(1);
    expect(queries).toEqual([`SET LOCAL search_path TO "${schema}"`]);
    expect(work).toHaveBeenCalledWith(manager);
  });

  it('no abre transacción si el esquema es inválido', async () => {
    const dataSource = { transaction: vi.fn() } as any;
    await expect(
      new TenantSchemaContext(dataSource).runInTenantSchema(
        'tenant_invalid!',
        vi.fn(),
      ),
    ).rejects.toThrow(BadRequestException);
    expect(dataSource.transaction).not.toHaveBeenCalled();
  });
});
