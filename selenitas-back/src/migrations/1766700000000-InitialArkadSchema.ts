import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Migración inicial del esquema base de Arkad (`synchronize: false`, ADR-001 / en-002).
 *
 * Crea las tablas de plano de control y entidades base del MVP:
 * `tenants`, `users` y `branches`, con sus enums, unicidades e índices.
 * Las tablas operativas futuras (productos, inventario, facturas, clientes)
 * se incorporarán en migraciones versionadas posteriores.
 */
export class InitialArkadSchema1766700000000 implements MigrationInterface {
  name = 'InitialArkadSchema1766700000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`CREATE EXTENSION IF NOT EXISTS pgcrypto`);

    await queryRunner.query(
      `CREATE TYPE "public"."tenants_status_enum" AS ENUM('trial', 'active', 'expired', 'suspended')`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."tenants_business_type_enum" AS ENUM('GENERAL_STORE', 'BAKERY', 'CAFE', 'LIQUOR_STORE')`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."users_role_enum" AS ENUM('SUPER_ADMIN', 'TENANT_ADMIN', 'EMPLOYEE')`,
    );

    await queryRunner.query(`
      CREATE TABLE "public"."tenants" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "tenant_id" uuid,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "deleted_at" TIMESTAMP WITH TIME ZONE,
        "name" character varying(150) NOT NULL,
        "slug" character varying(64) NOT NULL,
        "legalName" character varying(150),
        "nit" character varying(30),
        "email" character varying(150) NOT NULL,
        "phone" character varying(50),
        "address" text,
        "status" "public"."tenants_status_enum" NOT NULL DEFAULT 'trial',
        "plan" character varying(50) NOT NULL DEFAULT 'plan_unico',
        "trialEndsAt" TIMESTAMP WITH TIME ZONE,
        "subscriptionEndsAt" TIMESTAMP WITH TIME ZONE,
        "maxLocations" integer NOT NULL DEFAULT 3,
        "business_type" "public"."tenants_business_type_enum" NOT NULL DEFAULT 'GENERAL_STORE',
        "visualTheme" character varying(50) NOT NULL DEFAULT 'general',
        CONSTRAINT "PK_tenants_id" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_tenants_slug" UNIQUE ("slug"),
        CONSTRAINT "UQ_tenants_nit" UNIQUE ("nit"),
        CONSTRAINT "UQ_tenants_email" UNIQUE ("email")
      )
    `);
    await queryRunner.query(`CREATE INDEX "IDX_tenants_tenant_id" ON "public"."tenants" ("tenant_id")`);

    await queryRunner.query(`
      CREATE TABLE "public"."users" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "tenant_id" uuid,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "deleted_at" TIMESTAMP WITH TIME ZONE,
        "name" character varying(150) NOT NULL,
        "email" character varying(150) NOT NULL,
        "password" character varying(255) NOT NULL,
        "role" "public"."users_role_enum" NOT NULL DEFAULT 'EMPLOYEE',
        "isActive" boolean NOT NULL DEFAULT true,
        CONSTRAINT "PK_users_id" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_users_email" UNIQUE ("email"),
        CONSTRAINT "FK_users_tenant" FOREIGN KEY ("tenant_id")
          REFERENCES "public"."tenants" ("id") ON DELETE NO ACTION ON UPDATE NO ACTION
      )
    `);
    await queryRunner.query(`CREATE INDEX "IDX_users_tenant_id" ON "public"."users" ("tenant_id")`);

    await queryRunner.query(`
      CREATE TABLE "public"."branches" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "tenant_id" uuid,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "deleted_at" TIMESTAMP WITH TIME ZONE,
        "code" character varying(32) NOT NULL,
        "name" character varying(120) NOT NULL,
        "address" character varying(255),
        "phone" character varying(30),
        "is_main" boolean NOT NULL DEFAULT false,
        "is_active" boolean NOT NULL DEFAULT true,
        CONSTRAINT "PK_branches_id" PRIMARY KEY ("id"),
        CONSTRAINT "uq_branches_tenant_code" UNIQUE ("tenant_id", "code"),
        CONSTRAINT "uq_branches_tenant_name" UNIQUE ("tenant_id", "name"),
        CONSTRAINT "FK_branches_tenant" FOREIGN KEY ("tenant_id")
          REFERENCES "public"."tenants" ("id") ON DELETE NO ACTION ON UPDATE NO ACTION
      )
    `);
    await queryRunner.query(`CREATE INDEX "IDX_branches_code" ON "public"."branches" ("code")`);
    await queryRunner.query(`CREATE INDEX "IDX_branches_tenant_id" ON "public"."branches" ("tenant_id")`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "public"."branches"`);
    await queryRunner.query(`DROP TABLE "public"."users"`);
    await queryRunner.query(`DROP TABLE "public"."tenants"`);
    await queryRunner.query(`DROP TYPE "public"."users_role_enum"`);
    await queryRunner.query(`DROP TYPE "public"."tenants_business_type_enum"`);
    await queryRunner.query(`DROP TYPE "public"."tenants_status_enum"`);
  }
}
