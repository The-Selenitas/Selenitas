import { ForbiddenException, NotFoundException } from '@nestjs/common';
import type { Repository } from 'typeorm';
import { BranchesService } from './branches.service.js';
import { BranchEntity } from './entities/branch.entity.js';
import { TenantsService } from '../tenants/tenants.service.js';
import { ErrorCodes } from '../../common/constants/error-codes.constant.js';
import type { JwtPayload } from '../../common/guards/jwt.strategy.js';

const TENANT_A = '111e4567-e89b-12d3-a456-426614174000';
const TENANT_B = '222e4567-e89b-12d3-a456-426614174000';

const userA: JwtPayload = {
  sub: 'user-a',
  email: 'owner@a.com',
  role: 'TENANT_ADMIN',
  tenantId: TENANT_A,
  tenantSchema: 'tenant_111e4567e89b12d3',
  type: 'access',
};

const userB: JwtPayload = { ...userA, tenantId: TENANT_B };

function makeBranch(
  id: string,
  tenantId: string,
  code: string,
  name: string,
  isMain = false,
): BranchEntity {
  const now = new Date();
  return Object.assign(new BranchEntity(), {
    id,
    tenantId,
    code,
    name,
    address: null,
    phone: null,
    isMain,
    isActive: true,
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
  });
}

/** Repositorio en memoria para cubrir las reglas de cupo y aislamiento. */
function createFakeRepository() {
  const rows: BranchEntity[] = [];
  let seq = 0;
  const matches = (
    branch: BranchEntity,
    where: Record<string, unknown>,
  ): boolean =>
    Object.entries(where).every(([key, value]) => {
      if (value === undefined) return true;
      if (key === 'deletedAt') return branch.deletedAt === null;
      if (branch[key as keyof BranchEntity] === null) return value === null;
      return branch[key as keyof BranchEntity] === value;
    });

  const repo = {
    create: (partial: Partial<BranchEntity>) =>
      Object.assign(new BranchEntity(), { deletedAt: null }, partial),
    save: async (branch: BranchEntity) => {
      if (!branch.id) {
        branch.id = `branch-${++seq}`;
        branch.createdAt = new Date();
        branch.deletedAt ??= null;
        rows.push(branch);
      }
      branch.updatedAt = new Date();
      return branch;
    },
    findOne: async (options: { where: Record<string, unknown> }) =>
      rows.find((row) => matches(row, options.where) && row.deletedAt === null) ??
      null,
    find: async (options: {
      where: Record<string, unknown> | Record<string, unknown>[];
      order?: Record<string, 'ASC' | 'DESC'>;
    }) => {
      const conditions = Array.isArray(options.where)
        ? options.where
        : [options.where];
      return rows.filter(
        (row) =>
          row.deletedAt === null &&
          conditions.some((where) => matches(row, where)),
      );
    },
    count: async (options: { where: Record<string, unknown> }) =>
      rows.filter(
        (row) => row.deletedAt === null && matches(row, options.where),
      ).length,
    softRemove: async (branch: BranchEntity) => {
      branch.deletedAt = new Date();
    },
  };
  return { repo, rows };
}

function createService(maxBranches = 3, subscriptionActive = true) {
  const { repo, rows } = createFakeRepository();
  const tenantsService = {
    isSubscriptionActive: vi.fn().mockResolvedValue(subscriptionActive),
    getMaxBranches: vi.fn().mockResolvedValue(maxBranches),
  } as unknown as TenantsService;
  const service = new BranchesService(
    repo as unknown as Repository<BranchEntity>,
    tenantsService,
  );
  return { service, rows, tenantsService };
}

describe('BranchesService — cupo y aislamiento por Tenant (hu-002)', () => {
  it('asigna la primera sede como principal con cupo default 3', async () => {
    const { service } = createService();
    const created = await service.create(
      { code: 'MAIN', name: 'Sede Principal' },
      userA,
    );
    expect(created.id).toBe('branch-1');
    expect(created).toMatchObject({
      code: 'MAIN',
      name: 'Sede Principal',
      isMain: true,
      isActive: true,
    });

    const list = await service.findAll(userA);
    expect(list.meta).toEqual({
      total: 1,
      maxBranches: 3,
      used: 1,
      remaining: 2,
    });
  });

  it('bloquea crear sedes por encima del cupo con 409 BRANCH_LIMIT_REACHED', async () => {
    const { service, rows } = createService(3);
    rows.push(makeBranch('b1', TENANT_A, 'S1', 'Sede 1', true));
    rows.push(makeBranch('b2', TENANT_A, 'S2', 'Sede 2'));
    rows.push(makeBranch('b3', TENANT_A, 'S3', 'Sede 3'));

    await expect(
      service.create({ code: 'S4', name: 'Sede 4' }, userA),
    ).rejects.toMatchObject({
      status: 409,
      response: { code: ErrorCodes.BRANCH_LIMIT_REACHED },
    });
  });

  it('rechaza códigos y nombres duplicados dentro del tenant', async () => {
    const { service, rows } = createService(3);
    rows.push(makeBranch('b1', TENANT_A, 'NORTE', 'Sede Norte', true));

    await expect(
      service.create({ code: 'NORTE', name: 'Otra' }, userA),
    ).rejects.toMatchObject({
      status: 409,
      response: { code: ErrorCodes.BRANCH_CODE_CONFLICT },
    });
    await expect(
      service.create({ code: 'SUR', name: 'Sede Norte' }, userA),
    ).rejects.toMatchObject({
      status: 409,
      response: { code: ErrorCodes.BRANCH_NAME_CONFLICT },
    });
    // El mismo código en otro tenant sí es permitido (aislamiento).
    await expect(
      service.create({ code: 'NORTE', name: 'Sede Norte' }, userB),
    ).resolves.toMatchObject({ code: 'NORTE', isMain: true });
  });

  it('aísla lecturas, ediciones y borrados entre tenants', async () => {
    const { service, rows } = createService(3);
    const foreign = makeBranch('b-foreign', TENANT_B, 'SUR', 'Sede B', true);
    rows.push(foreign);

    expect((await service.findAll(userA)).items).toHaveLength(0);
    await expect(service.findOne('b-foreign', userA)).rejects.toBeInstanceOf(
      NotFoundException,
    );
    await expect(
      service.update('b-foreign', { name: 'Hackeada' }, userA),
    ).rejects.toBeInstanceOf(NotFoundException);
    await expect(service.remove('b-foreign', userA)).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(foreign.name).toBe('Sede B');
    expect(foreign.deletedAt).toBeNull();
  });

  it('bloquea mutaciones cuando la suscripción está vencida', async () => {
    const { service, rows } = createService(3, false);
    rows.push(makeBranch('b1', TENANT_A, 'S1', 'Sede 1', true));

    await expect(
      service.create({ code: 'S2', name: 'Sede 2' }, userA),
    ).rejects.toBeInstanceOf(ForbiddenException);
    await expect(
      service.update('b1', { name: 'Nueva' }, userA),
    ).rejects.toMatchObject({
      status: 403,
      response: { code: ErrorCodes.SUBSCRIPTION_BLOCKED },
    });
    await expect(service.remove('b1', userA)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    // Las lecturas siguen disponibles (RF-06 #6).
    await expect(service.findAll(userA)).resolves.toMatchObject({
      meta: { total: 1 },
    });
  });

  it('garantiza una única sede principal y no permite borrarla', async () => {
    const { service, rows } = createService(3);
    const main = makeBranch('b1', TENANT_A, 'MAIN', 'Sede 1', true);
    rows.push(main);

    await expect(service.remove('b1', userA)).rejects.toMatchObject({
      status: 409,
      response: { code: ErrorCodes.BUSINESS_RULE_VIOLATION },
    });
    const second = await service.create(
      { code: 'S2', name: 'Sede 2', isMain: true },
      userA,
    );
    expect(second.isMain).toBe(true);
    expect(main.isMain).toBe(false);

    await expect(
      service.update('b1', { isMain: false }, userA),
    ).resolves.toMatchObject({ isMain: false });
    await expect(service.remove('b1', userA)).resolves.toBeUndefined();
    expect(main.deletedAt).not.toBeNull();
  });

  it('rechaza desmarcar la sede principal sin designar otra', async () => {
    const { service, rows } = createService(3);
    rows.push(makeBranch('b1', TENANT_A, 'MAIN', 'Sede 1', true));

    await expect(
      service.update('b1', { isMain: false }, userA),
    ).rejects.toMatchObject({
      status: 409,
      response: { code: ErrorCodes.BUSINESS_RULE_VIOLATION },
    });
  });

  it('bloquea operaciones sin tenantId en el JWT', async () => {
    const { service } = createService();
    await expect(
      service.findAll({ ...userA, tenantId: null }),
    ).rejects.toMatchObject({
      status: 403,
      response: { code: ErrorCodes.FORBIDDEN },
    });
  });
});
