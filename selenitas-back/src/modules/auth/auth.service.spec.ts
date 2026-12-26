import { ConflictException, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { AuthService } from './auth.service.js';
import { ErrorCodes } from '../../common/constants/error-codes.constant.js';

describe('AuthService — JWT con rol y Tenant (hu-017)', () => {
  let service: AuthService;
  let findOne: ReturnType<typeof vi.fn>;
  let jwtService: { sign: ReturnType<typeof vi.fn>; verifyAsync: ReturnType<typeof vi.fn> };

  const passwordHash = bcrypt.hashSync('Secret123!', 4);
  const tenantId = '123e4567-e89b-12d3-a456-426614174000';
  const user = {
    id: '223e4567-e89b-12d3-a456-426614174000',
    name: 'Owner Empresa',
    email: 'owner@empresa.com',
    password: passwordHash,
    role: 'TENANT_ADMIN',
    tenantId,
    isActive: true,
  };

  beforeEach(() => {
    findOne = vi.fn().mockResolvedValue(user);
    jwtService = {
      sign: vi.fn((payload) => `signed:${payload.type}`),
      verifyAsync: vi.fn(),
    };
    service = new AuthService(
      { findOne, create: vi.fn(), save: vi.fn() } as any,
      jwtService as unknown as JwtService,
      {
        get: (key: string) =>
          ({
            'jwt.secret': 'access-secret',
            'jwt.expiresIn': '7d',
            'jwt.refreshSecret': 'refresh-secret',
            'jwt.refreshExpiresIn': '30d',
            'bcrypt.saltRounds': 4,
          })[key],
      } as any,
      { transaction: vi.fn() } as any,
    );
  });

  it('emit access/refresh JWT con role, tenantId y tenantSchema válido', async () => {
    const result = await service.login({
      email: user.email,
      password: 'Secret123!',
    });

    const accessPayload = jwtService.sign.mock.calls[0][0];
    expect(accessPayload).toMatchObject({
      sub: user.id,
      role: 'TENANT_ADMIN',
      tenantId,
      tenantSchema: `tenant_${tenantId.replace(/-/g, '').slice(0, 16)}`,
      type: 'access',
    });
    expect(accessPayload.permissions).toContain('branches:create');
    expect(jwtService.sign.mock.calls[1][0].type).toBe('refresh');
    expect(result.user).toMatchObject({
      id: user.id,
      fullName: user.name,
      role: 'TENANT_ADMIN',
      tenantId,
    });
  });

  it('responde 401 INVALID_CREDENTIALS con contraseña incorrecta', async () => {
    await expect(
      service.login({ email: user.email, password: 'wrong' }),
    ).rejects.toMatchObject({
      response: expect.objectContaining({ code: ErrorCodes.INVALID_CREDENTIALS }),
    });
    try {
      await service.login({ email: user.email, password: 'wrong' });
    } catch (error) {
      expect(error).toBeInstanceOf(UnauthorizedException);
    }
  });

  it('responde 401 INVALID_CREDENTIALS cuando el usuario está inactivo', async () => {
    findOne.mockResolvedValue({ ...user, isActive: false });
    await expect(
      service.login({ email: user.email, password: 'Secret123!' }),
    ).rejects.toMatchObject({
      response: expect.objectContaining({ code: ErrorCodes.INVALID_CREDENTIALS }),
    });
  });
});

describe('AuthService — registro de Tenant con cuenta madre (hu-001)', () => {
  const tenantId = '123e4567-e89b-12d3-a456-426614174000';
  const adminId = '223e4567-e89b-12d3-a456-426614174000';
  const validDto = {
    tenantName: 'Panadería Central',
    slug: 'panaderia-central',
    ownerName: 'María López',
    ownerEmail: 'admin@panaderia.com',
    password: 'Secret123!',
  };

  let tenantFindOne: ReturnType<typeof vi.fn>;
  let userFindOne: ReturnType<typeof vi.fn>;
  let tenantSave: ReturnType<typeof vi.fn>;
  let userSave: ReturnType<typeof vi.fn>;
  let transaction: ReturnType<typeof vi.fn>;
  let service: AuthService;

  beforeEach(() => {
    tenantFindOne = vi.fn().mockResolvedValue(null);
    userFindOne = vi.fn().mockResolvedValue(null);
    tenantSave = vi.fn().mockImplementation(async (entity) => ({
      ...entity,
      id: tenantId,
      createdAt: new Date(),
    }));
    userSave = vi.fn().mockImplementation(async (entity) => ({
      ...entity,
      id: adminId,
    }));
    transaction = vi.fn().mockImplementation(async (cb) =>
      cb({
        getRepository: (entity: { name: string }) =>
          entity.name === 'TenantEntity'
            ? { findOne: tenantFindOne, create: (d: object) => d, save: tenantSave }
            : { findOne: userFindOne, create: (d: object) => d, save: userSave },
      }),
    );
    const jwtService = {
      sign: vi.fn((payload) => `signed:${payload.type}`),
      verifyAsync: vi.fn(),
    } as unknown as JwtService;
    const configService = {
      get: (key: string) =>
        ({
          'jwt.secret': 'access-secret',
          'jwt.expiresIn': '7d',
          'jwt.refreshSecret': 'refresh-secret',
          'jwt.refreshExpiresIn': '30d',
          'bcrypt.saltRounds': 4,
        })[key],
    } as any;
    service = new AuthService(
      { findOne: vi.fn(), create: vi.fn(), save: vi.fn() } as any,
      jwtService,
      configService,
      { transaction } as any,
    );
  });

  it('crea Tenant + cuenta madre TENANT_ADMIN con cupo 3 y trial de 3 días', async () => {
    const result = await service.registerTenant({ ...validDto, nit: '900123456' });

    expect(result.tenant).toMatchObject({
      id: tenantId,
      name: 'Panadería Central',
      slug: 'panaderia-central',
      schemaName: `tenant_${tenantId.replace(/-/g, '').slice(0, 16)}`,
      businessType: 'GENERAL_STORE',
      status: 'trial',
      maxBranches: 3,
    });
    expect(result.subscription).toMatchObject({
      planCode: 'SINGLE_PLAN',
      status: 'TRIAL',
    });
    const diffDays =
      (new Date(result.subscription.trialEndsAt).getTime() -
        new Date(result.subscription.trialStartsAt).getTime()) /
      86400000;
    expect(diffDays).toBeCloseTo(3, 3);
    expect(result.adminUser).toMatchObject({
      id: adminId,
      email: validDto.ownerEmail,
      fullName: validDto.ownerName,
      role: 'TENANT_ADMIN',
    });
    expect(result.accessToken).toBe('signed:access');
    expect(result.refreshToken).toBe('signed:refresh');

    const createdTenant = tenantSave.mock.calls[0][0];
    expect(createdTenant.maxLocations).toBe(3);
    expect(createdTenant.visualTheme).toBe('general');
    expect(createdTenant.nit).toBe('900123456');
    const createdAdmin = userSave.mock.calls[0][0];
    expect(createdAdmin.tenantId).toBe(tenantId);
    expect(createdAdmin.role).toBe('TENANT_ADMIN');
    expect(createdAdmin.password).not.toBe(validDto.password);
    expect(bcrypt.compareSync(validDto.password, createdAdmin.password)).toBe(true);
  });

  it('rechaza slug duplicado con 409 TENANT_SLUG_CONFLICT', async () => {
    tenantFindOne.mockResolvedValue({ id: tenantId, slug: validDto.slug });
    await expect(service.registerTenant(validDto)).rejects.toBeInstanceOf(ConflictException);
    await expect(service.registerTenant(validDto)).rejects.toMatchObject({
      response: expect.objectContaining({ code: ErrorCodes.TENANT_SLUG_CONFLICT }),
    });
    expect(tenantSave).not.toHaveBeenCalled();
    expect(userSave).not.toHaveBeenCalled();
  });

  it('rechaza correo de dueño duplicado con 409 TENANT_EMAIL_CONFLICT', async () => {
    userFindOne.mockResolvedValue({ id: adminId, email: validDto.ownerEmail });
    await expect(service.registerTenant(validDto)).rejects.toMatchObject({
      response: expect.objectContaining({ code: ErrorCodes.TENANT_EMAIL_CONFLICT }),
    });
    expect(tenantSave).not.toHaveBeenCalled();
  });

  it('rechaza NIT duplicado con 409 TENANT_EMAIL_CONFLICT', async () => {
    tenantFindOne.mockResolvedValue({ id: tenantId, slug: 'otra', nit: '900123456' });
    await expect(
      service.registerTenant({ ...validDto, nit: '900123456' }),
    ).rejects.toMatchObject({
      response: expect.objectContaining({ code: ErrorCodes.TENANT_EMAIL_CONFLICT }),
    });
    expect(tenantSave).not.toHaveBeenCalled();
  });

  it('valida formato de slug y política de contraseña fuerte', async () => {
    const { ValidationPipe } = await import('@nestjs/common');
    const { RegisterTenantRequestDto } = await import('./dto/register-tenant.dto.js');
    const pipe = new ValidationPipe({ whitelist: true, transform: true });

    await expect(
      pipe.transform({ ...validDto, slug: 'Slug Inválido' }, { type: 'body', metatype: RegisterTenantRequestDto }),
    ).rejects.toThrow();
    await expect(
      pipe.transform({ ...validDto, password: 'weakpass' }, { type: 'body', metatype: RegisterTenantRequestDto }),
    ).rejects.toThrow();
    await expect(
      pipe.transform(validDto, { type: 'body', metatype: RegisterTenantRequestDto }),
    ).resolves.toMatchObject(validDto);
  });
});
