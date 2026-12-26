import {
  Controller,
  Post,
  Get,
  Body,
  HttpCode,
  HttpStatus,
  UseGuards,
  Req,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import type { Request } from 'express';
import { AuthService } from './auth.service.js';
import { LoginDto } from './dto/login.dto.js';
import { RegisterDto } from './dto/register.dto.js';
import { RegisterTenantRequestDto } from './dto/register-tenant.dto.js';
import { RegisterTenantResponseDto } from './dto/register-tenant-response.dto.js';
import { AuthResponseDto } from './dto/auth-response.dto.js';
import { AuthMeResponseDto } from './dto/auth-me-response.dto.js';
import { RefreshTokenDto } from './dto/refresh-token.dto.js';
import { Public } from '../../common/decorators/public.decorator.js';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard.js';
import type { JwtPayload } from '../../common/guards/jwt.strategy.js';

@ApiTags('auth')
@ApiBearerAuth()
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Public()
  @Post('register-tenant')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: 'Registrar Tenant + cuenta madre TENANT_ADMIN con trial de 3 días',
  })
  @ApiResponse({ status: 201, type: RegisterTenantResponseDto })
  @ApiResponse({
    status: 409,
    description: 'Slug, correo o NIT ya registrados (TENANT_SLUG_CONFLICT / TENANT_EMAIL_CONFLICT)',
  })
  async registerTenant(
    @Body() dto: RegisterTenantRequestDto,
  ): Promise<RegisterTenantResponseDto> {
    return this.authService.registerTenant(dto);
  }

  @Public()
  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Iniciar sesión y obtener JWT con rol/Tenant' })
  @ApiResponse({ status: 200, type: AuthResponseDto })
  @ApiResponse({ status: 401, description: 'Credenciales inválidas' })
  async login(@Body() dto: LoginDto): Promise<AuthResponseDto> {
    return this.authService.login(dto);
  }

  @Public()
  @Post('register')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Registrar un nuevo usuario' })
  @ApiResponse({ status: 201, type: AuthResponseDto })
  @ApiResponse({ status: 409, description: 'Correo ya registrado' })
  async register(@Body() dto: RegisterDto): Promise<AuthResponseDto> {
    return this.authService.register(dto);
  }

  @UseGuards(JwtAuthGuard)
  @Get('me')
  @ApiOperation({ summary: 'Perfil y contexto del usuario autenticado' })
  @ApiResponse({ status: 200, type: AuthMeResponseDto })
  @ApiResponse({ status: 401, description: 'Token ausente o inválido' })
  async me(@CurrentUser() user: JwtPayload): Promise<AuthMeResponseDto> {
    return this.authService.me(user);
  }

  @Public()
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Renovar tokens de acceso con refresh token' })
  @ApiResponse({ status: 200, type: AuthResponseDto })
  @ApiResponse({ status: 401, description: 'Refresh token inválido o expirado' })
  async refresh(
    @Req() req: Request,
    @Body() dto: RefreshTokenDto,
  ): Promise<AuthResponseDto> {
    const bearer = (req.headers['authorization'] as string)?.replace(
      'Bearer ',
      '',
    );
    return this.authService.refreshToken(dto.refreshToken ?? bearer ?? '');
  }
}
