import { Injectable, Logger, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import * as bcrypt from 'bcrypt';
import { createHash, randomBytes } from 'crypto';
import { IsNull, LessThan, Repository } from 'typeorm';
import { ROLE_USER } from '../roles/roles.constants';
import { RolesService } from '../roles/roles.service';
import { CreateUserDto } from '../users/dto/create-user.dto';
import { User } from '../users/entities/user.entity';
import { BCRYPT_ROUNDS, UsersService } from '../users/users.service';
import { JwtPayload, Session, toUserProfile } from './auth.types';
import { LoginDto } from './dto/login.dto';
import { RefreshToken } from './entities/refresh-token.entity';

const INVALID_CREDENTIALS = 'Email o contraseña incorrectos';
const INVALID_SESSION = 'Sesión inválida o expirada';

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);
  /** Hash de relleno para que un email inexistente tarde lo mismo que uno real. */
  private dummyHash?: Promise<string>;

  constructor(
    private readonly users: UsersService,
    private readonly roles: RolesService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
    @InjectRepository(RefreshToken)
    private readonly refreshTokens: Repository<RefreshToken>,
  ) {}

  async register(dto: CreateUserDto): Promise<Session> {
    const user = await this.users.create(dto, [
      await this.roles.findByName(ROLE_USER),
    ]);
    return this.issueSession(user);
  }

  async login(dto: LoginDto): Promise<Session> {
    const user = await this.users.findByEmailWithPassword(dto.email);
    // Siempre se ejecuta bcrypt, exista o no el usuario (evita enumerar emails por tiempo).
    this.dummyHash ??= bcrypt.hash('dummy-password', BCRYPT_ROUNDS);
    const hash = user?.passwordHash ?? (await this.dummyHash);
    const valid = await bcrypt.compare(dto.password, hash);

    if (!user || !valid || !user.activo) {
      throw new UnauthorizedException(INVALID_CREDENTIALS);
    }

    await this.refreshTokens.delete({
      userId: user.id,
      expiresAt: LessThan(new Date()),
    });
    return this.issueSession(user);
  }

  /**
   * Canjea un refresh token por una sesión nueva y revoca el anterior.
   * Si llega un token ya revocado (posible robo), se cierran todas las
   * sesiones del usuario.
   */
  async refresh(rawToken: string | undefined): Promise<Session> {
    if (!rawToken) throw new UnauthorizedException(INVALID_SESSION);

    const stored = await this.refreshTokens.findOne({
      where: { tokenHash: AuthService.hashToken(rawToken) },
    });
    if (!stored) throw new UnauthorizedException(INVALID_SESSION);

    // Revocación atómica: si dos requests usan el mismo token, solo uno gana.
    const { affected } = await this.refreshTokens.update(
      { id: stored.id, revokedAt: IsNull() },
      { revokedAt: new Date() },
    );
    if (!affected) {
      this.logger.warn(`Reuso de refresh token del usuario ${stored.userId}`);
      await this.revokeAll(stored.userId);
      throw new UnauthorizedException(INVALID_SESSION);
    }
    if (stored.expiresAt <= new Date()) {
      throw new UnauthorizedException(INVALID_SESSION);
    }

    const user = await this.users.findById(stored.userId);
    if (!user || !user.activo) throw new UnauthorizedException(INVALID_SESSION);

    return this.issueSession(user);
  }

  async logout(rawToken: string | undefined): Promise<void> {
    if (!rawToken) return;
    await this.refreshTokens.update(
      { tokenHash: AuthService.hashToken(rawToken), revokedAt: IsNull() },
      { revokedAt: new Date() },
    );
  }

  async revokeAll(userId: string): Promise<void> {
    await this.refreshTokens.update(
      { userId, revokedAt: IsNull() },
      { revokedAt: new Date() },
    );
  }

  private async issueSession(user: User): Promise<Session> {
    const profile = toUserProfile(user);
    const payload: JwtPayload = {
      sub: profile.id,
      email: profile.email,
      roles: profile.roles,
      permissions: profile.permissions,
    };

    const refreshToken = randomBytes(48).toString('base64url');
    const days = Number(this.config.get('REFRESH_TOKEN_DAYS', 7));
    const refreshExpiresAt = new Date(Date.now() + days * 24 * 60 * 60 * 1000);

    await this.refreshTokens.save(
      this.refreshTokens.create({
        tokenHash: AuthService.hashToken(refreshToken),
        userId: user.id,
        expiresAt: refreshExpiresAt,
      }),
    );

    return {
      accessToken: await this.jwt.signAsync(payload),
      refreshToken,
      refreshExpiresAt,
      user: profile,
    };
  }

  /** El token tiene 384 bits aleatorios: SHA-256 alcanza (no hace falta bcrypt). */
  static hashToken(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }
}
