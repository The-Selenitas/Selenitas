import { UnauthorizedException } from '@nestjs/common';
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
