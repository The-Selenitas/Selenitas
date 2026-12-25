import { ForbiddenException } from '@nestjs/common';
import { TenantsService } from './tenants.service.js';
import { ErrorCodes } from '../../common/constants/error-codes.constant.js';
import type { JwtPayload } from '../../common/guards/jwt.strategy.js';

describe('TenantsService — aislamiento por Tenant (hu-017)', () => {
  const tenantA = {
    id: '111e4567-e89b-12d3-a456-426614174000',
    name: 'Empresa A',
    status: 'trial',
    trialEndsAt: new Date(Date.now() + 86400000),
  };
  let findOne: ReturnType<typeof vi.fn>;
  let service: TenantsService;

  const userA: JwtPayload = {
    sub: 'user-a',
    email: 'owner@a.com',
    role: 'TENANT_ADMIN',
    tenantId: tenantA.id,
    tenantSchema: 'tenant_111e4567e89b12d3',
    type: 'access',
  };

  beforeEach(() => {
    findOne = vi.fn().mockResolvedValue(tenantA);
    service = new TenantsService({ findOne } as any);
  });

  it('permite leer el propio tenant', async () => {
    await expect(service.findOne(tenantA.id, userA)).resolves.toMatchObject({
      id: tenantA.id,
    });
  });

  it('responde 403 FORBIDDEN al intentar acceder a otro tenant', async () => {
    await expect(
      service.findOne('999e4567-e89b-12d3-a456-426614174000', userA),
    ).rejects.toBeInstanceOf(ForbiddenException);
    try {
      await service.findOne('999e4567-e89b-12d3-a456-426614174000', userA);
    } catch (error) {
      expect((error as ForbiddenException).getResponse()).toMatchObject({
        code: ErrorCodes.FORBIDDEN,
      });
    }
    expect(findOne).not.toHaveBeenCalled();
  });

  it('permite a SUPER_ADMIN consultar cualquier tenant', async () => {
    await expect(
      service.findOne('999e4567-e89b-12d3-a456-426614174000', {
        ...userA,
        role: 'SUPER_ADMIN',
      }),
    ).resolves.toMatchObject({ id: tenantA.id });
  });

  it('bloquea mutaciones cuando la suscripción está vencida', async () => {
    findOne.mockResolvedValue({ ...tenantA, status: 'expired' });
    await expect(service.isSubscriptionActive(tenantA.id)).resolves.toBe(false);
    await expect(service.isReadOnly(tenantA.id)).resolves.toBe(true);
  });
});
