import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  NotFoundException,
  Post,
  Req,
  Res,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Throttle } from '@nestjs/throttler';
import { CookieOptions, Request, Response } from 'express';
import { UsersService } from '../users/users.service';
import { AuthService } from './auth.service';
import { AuthUser, Session, toUserProfile, UserProfile } from './auth.types';
import { CurrentUser, Public } from './decorators/auth.decorators';
import { CambiarPasswordDto } from '../users/dto/usuario-admin.dto';
import { LoginDto } from './dto/login.dto';

export const REFRESH_COOKIE = 'refresh_token';

/** Límite más estricto para endpoints que reciben contraseñas: 5 por minuto por IP. */
const CREDENTIALS_THROTTLE = { default: { limit: 5, ttl: 60_000 } };

interface SessionResponse {
  accessToken: string;
  user: UserProfile;
}

@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly users: UsersService,
    private readonly config: ConfigService,
  ) {}

  @Public()
  @Throttle(CREDENTIALS_THROTTLE)
  @Post('login')
  @HttpCode(HttpStatus.OK)
  async login(
    @Body() dto: LoginDto,
    @Res({ passthrough: true }) res: Response,
  ): Promise<SessionResponse> {
    return this.respond(res, await this.auth.login(dto));
  }

  /** Público: se autentica con la cookie, no con el access token (que puede estar vencido). */
  @Public()
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  async refresh(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<SessionResponse> {
    try {
      return this.respond(
        res,
        await this.auth.refresh(req.cookies?.[REFRESH_COOKIE]),
      );
    } catch (err) {
      res.clearCookie(REFRESH_COOKIE, this.cookieOptions());
      throw err;
    }
  }

  @Public()
  @Post('logout')
  @HttpCode(HttpStatus.NO_CONTENT)
  async logout(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<void> {
    await this.auth.logout(req.cookies?.[REFRESH_COOKIE]);
    res.clearCookie(REFRESH_COOKIE, this.cookieOptions());
  }

  @Throttle(CREDENTIALS_THROTTLE)
  @Post('cambiar-password')
  @HttpCode(HttpStatus.OK)
  async cambiarPassword(
    @CurrentUser() current: AuthUser,
    @Body() dto: CambiarPasswordDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<SessionResponse> {
    return this.respond(
      res,
      await this.auth.cambiarPassword(
        current.id,
        dto.actual,
        dto.nueva,
        req.cookies?.[REFRESH_COOKIE],
      ),
    );
  }

  @Get('me')
  async me(@CurrentUser() current: AuthUser): Promise<UserProfile> {
    const user = await this.users.findById(current.id);
    if (!user) throw new NotFoundException();
    return toUserProfile(user);
  }

  private respond(res: Response, session: Session): SessionResponse {
    // Sin "recordar", cookie de sesión: el navegador la borra al cerrarse.
    res.cookie(REFRESH_COOKIE, session.refreshToken, {
      ...this.cookieOptions(),
      ...(session.persistente ? { expires: session.refreshExpiresAt } : {}),
    });
    return { accessToken: session.accessToken, user: session.user };
  }

  private cookieOptions(): CookieOptions {
    return {
      httpOnly: true,
      secure: this.config.get<string>('COOKIE_SECURE') === 'true',
      sameSite: 'strict',
      // La cookie solo viaja a los endpoints de auth, no a toda la API.
      path: '/api/auth',
    };
  }
}
