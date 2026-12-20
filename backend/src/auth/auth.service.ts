import {
  BadRequestException,
  Injectable,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import * as bcrypt from 'bcrypt';
import { createHash, randomBytes } from 'crypto';
import { IsNull, LessThan, Repository } from 'typeorm';
import { User } from '../users/entities/user.entity';
import { BCRYPT_ROUNDS, UsersService } from '../users/users.service';
import { JwtPayload, Session, toUserProfile } from './auth.types';
import { LoginDto } from './dto/login.dto';
import { RefreshToken } from './entities/refresh-token.entity';

const INVALID_CREDENTIALS = 'Email o contraseña incorrectos';
const INVALID_SESSION = 'Sesión inválida o expirada';
/** Vigencia en el servidor de una sesión sin "Mantener la sesión iniciada". */
export const SESION_CORTA_HORAS = 12;

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);
  /** Hash de relleno para que un email inexistente tarde lo mismo que uno real. */
  private dummyHash?: Promise<string>;

  constructor(
    private readonly users: UsersService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
    @InjectRepository(RefreshToken)
    private readonly refreshTokens: Repository<RefreshToken>,
  ) {}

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
    return this.issueSession(user, dto.recordar ?? true);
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

    return this.issueSession(user, stored.persistente);
  }

  /**
   * Revoca este refresh token y además invalida los access tokens del
   * usuario: si alguien copió el de esta sesión, deja de servirle ya.
   * Las otras sesiones del usuario no se cierran: su próximo request da 401
   * y el frontend renueva el access token con su propio refresh token.
   */
  async logout(rawToken: string | undefined): Promise<void> {
    if (!rawToken) return;
    const stored = await this.refreshTokens.findOne({
      where: { tokenHash: AuthService.hashToken(rawToken) },
    });
    if (!stored) return;
    await this.refreshTokens.update(
      { id: stored.id, revokedAt: IsNull() },
      { revokedAt: new Date() },
    );
    await this.users.invalidarSesiones(stored.userId);
  }

  /**
   * La persona cambia su contraseña: se cierran todas sus sesiones y se abre
   * una nueva para quien la cambió, con la misma duración que tenía.
   */
  async cambiarPassword(
    userId: string,
    actual: string,
    nueva: string,
    rawToken: string | undefined,
  ): Promise<Session> {
    const user = await this.users.findById(userId);
    const conHash =
      user && (await this.users.findByEmailWithPassword(user.email));
    if (!conHash || !(await bcrypt.compare(actual, conHash.passwordHash))) {
      // 400 y no 401: un 401 el panel lo toma como sesión vencida.
      throw new BadRequestException('La contraseña actual no es correcta');
    }
    if (actual === nueva) {
      throw new BadRequestException(
        'La contraseña nueva tiene que ser distinta',
      );
    }
    const stored = rawToken
      ? await this.refreshTokens.findOne({
          where: { tokenHash: AuthService.hashToken(rawToken) },
        })
      : null;
    await this.users.cambiarPassword(userId, nueva);
    await this.revokeAll(userId);
    return this.issueSession(
      (await this.users.findById(userId))!,
      stored?.persistente ?? false,
    );
  }

  /** Cierra todas las sesiones: refresh tokens revocados y access tokens inválidos. */
  async revokeAll(userId: string): Promise<void> {
    await this.refreshTokens.update(
      { userId, revokedAt: IsNull() },
      { revokedAt: new Date() },
    );
    await this.users.invalidarSesiones(userId);
  }

  private async issueSession(
    user: User,
    persistente: boolean,
  ): Promise<Session> {
    const profile = toUserProfile(user);
    const payload: JwtPayload = {
      sub: profile.id,
      email: profile.email,
      roles: profile.roles,
      permissions: profile.permissions,
      ver: user.tokenVersion,
    };

    const refreshToken = randomBytes(48).toString('base64url');
    const horas = persistente
      ? Number(this.config.get('REFRESH_TOKEN_DAYS', 7)) * 24
      : SESION_CORTA_HORAS;
    const refreshExpiresAt = new Date(Date.now() + horas * 60 * 60 * 1000);

    await this.refreshTokens.save(
      this.refreshTokens.create({
        tokenHash: AuthService.hashToken(refreshToken),
        userId: user.id,
        expiresAt: refreshExpiresAt,
        persistente,
      }),
    );

    return {
      accessToken: await this.jwt.signAsync(payload),
      refreshToken,
      refreshExpiresAt,
      persistente,
      user: profile,
    };
  }

  /** El token tiene 384 bits aleatorios: SHA-256 alcanza (no hace falta bcrypt). */
  static hashToken(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }
}
