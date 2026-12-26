import { InitialArkadSchema1766700000000 } from './1766700000000-InitialArkadSchema.js';

describe('Migración inicial de Arkad (en-002)', () => {
  const capture = async (direction: 'up' | 'down') => {
    const statements: string[] = [];
    const queryRunner = {
      query: vi.fn(async (sql: string) => statements.push(sql)),
    } as any;
    const migration = new InitialArkadSchema1766700000000();
    await migration[direction](queryRunner);
    return statements.join('\n');
  };

  it('crea las tablas base, enums, unicidades y synchronize=false compatible', async () => {
    const sql = await capture('up');
    expect(sql).toContain('CREATE TABLE "public"."tenants"');
    expect(sql).toContain('CREATE TABLE "public"."users"');
    expect(sql).toContain('CREATE TABLE "public"."branches"');
    expect(sql).toContain('"slug" character varying(64) NOT NULL');
    expect(sql).toContain('"maxLocations" integer NOT NULL DEFAULT 3');
    expect(sql).toContain('"business_type" "public"."tenants_business_type_enum"');
    expect(sql).toContain('CONSTRAINT "uq_branches_tenant_code" UNIQUE ("tenant_id", "code")');
    expect(sql).toContain('CONSTRAINT "uq_branches_tenant_name" UNIQUE ("tenant_id", "name")');
    expect(sql).toContain('"deleted_at" TIMESTAMP WITH TIME ZONE');
  });

  it('revierte tablas y tipos en orden seguro', async () => {
    const sql = await capture('down');
    expect(sql.indexOf('DROP TABLE "public"."branches"')).toBeLessThan(
      sql.indexOf('DROP TABLE "public"."users"'),
    );
    expect(sql.indexOf('DROP TABLE "public"."users"')).toBeLessThan(
      sql.indexOf('DROP TABLE "public"."tenants"'),
    );
    expect(sql.indexOf('DROP TABLE "public"."tenants"')).toBeLessThan(
      sql.indexOf('DROP TYPE "public"."users_role_enum"'),
    );
  });
});
