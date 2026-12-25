import {
  Injectable,
  UnauthorizedException,
  ConflictException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, Repository } from 'typeorm';
import * as bcrypt from 'bcryptjs';
import { UserEntity } from './entities/user.entity.js';
import { LoginDto } from './dto/login.dto.js';
import { RegisterDto } from './dto/register.dto.js';
import { AuthResponseDto } from './dto/auth-response.dto.js';
import { AuthMeResponseDto } from './dto/auth-me-response.dto.js';
import { ConfigService } from '@nestjs/config';
import type { JwtPayload } from '../../common/guards/jwt.strategy.js';
import { ErrorCodes } from '../../common/constants/error-codes.constant.js';
import { ROLE_PERMISSIONS } from '../../common/constants/roles.constant.js';

/**
 * Servicio de autenticación y autorización (RF-01 / hu-017).
 *
 * Gestiona el login con JWT que incluye el contexto de Tenant, rol y permisos,
 * permitiendo aislamiento multi-tenant y RBAC en cada request. Las contraseñas
 * se hashean con bcrypt (nunca en texto plano).
 */
@Injectable()
export class AuthService {
  constructor(
    @InjectRepository(UserEntity)
    private readonly usersRepository: Repository<UserEntity>,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {}

  async login(dto: LoginDto): Promise<AuthResponseDto> {
    const user = await this.usersRepository.findOne({
      where: { email: dto.email, deletedAt: IsNull() },
    });

    if (!user || !user.isActive) {
      throw new UnauthorizedException({
        code: ErrorCodes.INVALID_CREDENTIALS,
        message: 'Credenciales inválidas.',
      });
    }

    const isPasswordValid = await bcrypt.compare(dto.password, user.password);
    if (!isPasswordValid) {
      throw new UnauthorizedException({
        code: ErrorCodes.INVALID_CREDENTIALS,
        message: 'Credenciales inválidas.',
      });
    }

    return this.generateTokens(user);
  }

  async register(dto: RegisterDto): Promise<AuthResponseDto> {
    const exists = await this.usersRepository.findOne({
      where: { email: dto.email, deletedAt: IsNull() },
    });
    if (exists) {
      throw new ConflictException({
        code: ErrorCodes.TENANT_EMAIL_CONFLICT,
        message: 'El correo electrónico ya está registrado.',
      });
    }

    const passwordHash = await bcrypt.hash(
      dto.password,
      this.configService.get<number>('bcrypt.saltRounds') ?? 12,
    );

    const user = this.usersRepository.create({
      name: dto.name,
      email: dto.email,
      password: passwordHash,
      role: dto.role ?? 'EMPLOYEE',
      tenantId: dto.tenantId ?? null,
      isActive: true,
    });

    const saved = await this.usersRepository.save(user);
    return this.generateTokens(saved);
  }

  async refreshToken(refreshToken: string): Promise<AuthResponseDto> {
    let payload: JwtPayload;
    try {
      payload = await this.jwtService.verifyAsync<JwtPayload>(refreshToken, {
        secret: this.configService.get('jwt.refreshSecret'),
      });
    } catch {
      throw new UnauthorizedException({
        code: ErrorCodes.UNAUTHORIZED,
        message: 'Refresh token inválido o expirado.',
      });
    }

    if (payload.type !== 'refresh') {
      throw new UnauthorizedException({
        code: ErrorCodes.UNAUTHORIZED,
        message: 'Tipo de token inválido.',
      });
    }

    const user = await this.usersRepository.findOne({
      where: { id: payload.sub, deletedAt: IsNull() },
    });
    if (!user || !user.isActive) {
      throw new UnauthorizedException({
        code: ErrorCodes.UNAUTHORIZED,
        message: 'Usuario no encontrado o inactivo.',
      });
    }

    return this.generateTokens(user);
  }

  async validateUserById(id: string): Promise<UserEntity | null> {
    return this.usersRepository.findOne({
      where: { id, deletedAt: IsNull() },
    });
  }

  async me(payload: JwtPayload): Promise<AuthMeResponseDto> {
    const user = await this.validateUserById(payload.sub);
    if (!user || !user.isActive) {
      throw new UnauthorizedException({
        code: ErrorCodes.UNAUTHORIZED,
        message: 'Usuario no encontrado o inactivo.',
      });
    }
    return new AuthMeResponseDto({
      id: user.id,
      email: user.email,
      fullName: user.name,
      role: user.role,
      tenantId: user.tenantId,
      tenantSchema: payload.tenantSchema ?? null,
      branchId: payload.branchId ?? null,
      permissions: payload.permissions ?? [],
    });
  }

  private generateTokens(user: UserEntity): AuthResponseDto {
    // Esquema determinista ADR-001: tenant_<16 hex del UUID>
    const tenantSchema = user.tenantId
      ? `tenant_${user.tenantId.replace(/-/g, '').slice(0, 16)}`
      : null;

    const payload: JwtPayload = {
      sub: user.id,
      email: user.email,
      role: user.role,
      tenantId: user.tenantId,
      tenantSchema,
      branchId: null,
      permissions: [...ROLE_PERMISSIONS[user.role]],
      type: 'access',
    };

    const refreshPayload: JwtPayload = {
      ...payload,
      type: 'refresh',
    };

    const accessToken = this.jwtService.sign(payload, {
      secret: this.configService.get('jwt.secret'),
      expiresIn: this.configService.get('jwt.expiresIn'),
    });

    const refreshToken = this.jwtService.sign(refreshPayload, {
      secret: this.configService.get('jwt.refreshSecret'),
      expiresIn: this.configService.get('jwt.refreshExpiresIn'),
    });

    return new AuthResponseDto({
      accessToken,
      refreshToken,
      user: {
        id: user.id,
        email: user.email,
        fullName: user.name,
        role: user.role,
        tenantId: user.tenantId,
        branchId: null,
        permissions: payload.permissions ?? [],
      },
    });
  }
}
