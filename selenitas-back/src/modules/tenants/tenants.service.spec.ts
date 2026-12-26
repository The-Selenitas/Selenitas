import { ForbiddenException } from '@nestjs/common';
import { ValidationPipe } from '@nestjs/common';
import { TenantsService } from './tenants.service.js';
import { CreateTenantDto } from './dto/create-tenant.dto.js';
import { UpdateTenantDto } from './dto/update-tenant.dto.js';
import { BUSINESS_THEME_BY_TYPE } from '../../common/constants/business-type.constant.js';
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

describe('TenantsService — motivo visual por tipo de negocio (hu-004)', () => {
  let findOne: ReturnType<typeof vi.fn>;
  let create: ReturnType<typeof vi.fn>;
  let save: ReturnType<typeof vi.fn>;
  let service: TenantsService;

  const baseTenant = {
    id: '111e4567-e89b-12d3-a456-426614174000',
    name: 'Panadería Central',
    nit: '900123456',
    email: 'admin@panaderia.com',
    status: 'trial',
    businessType: 'GENERAL_STORE',
    visualTheme: 'general',
    maxLocations: 3,
  };

  beforeEach(() => {
    findOne = vi.fn().mockResolvedValue(null);
    create = vi.fn().mockImplementation((data) => ({ ...baseTenant, ...data }));
    save = vi.fn().mockImplementation(async (entity) => entity);
    service = new TenantsService({ findOne, create, save } as any);
  });

  it('deriva el tema visual del tipo de negocio al crear el tenant', async () => {
    const result = await service.create({
      name: 'Panadería Central',
      nit: '900123456',
      email: 'admin@panaderia.com',
      businessType: 'BAKERY',
    } as CreateTenantDto);

    expect(result.businessType).toBe('BAKERY');
    expect(result.visualTheme).toBe(BUSINESS_THEME_BY_TYPE.BAKERY);
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({ businessType: 'BAKERY', visualTheme: 'panaderia' }),
    );
  });

  it('usa GENERAL_STORE y tema general por defecto', async () => {
    const result = await service.create({
      name: 'Tienda Central',
      nit: '900123457',
      email: 'admin@tienda.com',
    } as CreateTenantDto);

    expect(result.businessType).toBe('GENERAL_STORE');
    expect(result.visualTheme).toBe('general');
  });

  it('respeta un visualTheme explícito al crear', async () => {
    const result = await service.create({
      name: 'Café Central',
      nit: '900123458',
      email: 'admin@cafe.com',
      businessType: 'CAFE',
      visualTheme: 'cafeteria-oscuro',
    } as CreateTenantDto);

    expect(result.visualTheme).toBe('cafeteria-oscuro');
  });

  it('deriva el tema visual al cambiar businessType en update', async () => {
    findOne.mockResolvedValue({ ...baseTenant });
    const result = await service.update(
      baseTenant.id,
      { businessType: 'LIQUOR_STORE' } as UpdateTenantDto,
    );

    expect(result.businessType).toBe('LIQUOR_STORE');
    expect(result.visualTheme).toBe(BUSINESS_THEME_BY_TYPE.LIQUOR_STORE);
  });

  it('no sobrescribe un visualTheme explícito al actualizar businessType', async () => {
    findOne.mockResolvedValue({ ...baseTenant });
    const result = await service.update(baseTenant.id, {
      businessType: 'CAFE',
      visualTheme: 'tema-personalizado',
    } as UpdateTenantDto);

    expect(result.businessType).toBe('CAFE');
    expect(result.visualTheme).toBe('tema-personalizado');
  });

  it('rechaza businessType inválido en la validación del DTO', async () => {
    const pipe = new ValidationPipe({ whitelist: true, transform: true });
    const invalid = {
      name: 'Tienda',
      nit: '900123456',
      email: 'admin@tienda.com',
      businessType: 'OTRO',
    };
    await expect(
      pipe.transform(invalid, { type: 'body', metatype: CreateTenantDto }),
    ).rejects.toThrow();
    await expect(
      pipe.transform({ businessType: 'OTRO' }, { type: 'body', metatype: UpdateTenantDto }),
    ).rejects.toThrow();
  });
});
