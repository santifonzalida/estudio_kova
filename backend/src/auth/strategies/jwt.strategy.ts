import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { UsersService } from '../../users/users.service';
import { AuthUser, JwtPayload } from '../auth.types';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    config: ConfigService,
    private readonly users: UsersService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: config.getOrThrow<string>('JWT_ACCESS_SECRET'),
    });
  }

  /**
   * Además de la firma y el vencimiento, comprueba contra la base que el
   * usuario siga activo y que el token no haya sido invalidado (logout,
   * robo detectado, cambio de permisos). Una consulta por la clave primaria.
   */
  async validate(payload: JwtPayload): Promise<AuthUser> {
    const user = await this.users.findTokenState(payload.sub);
    if (!user || !user.activo || user.tokenVersion !== payload.ver) {
      throw new UnauthorizedException('Sesión inválida o expirada');
    }
    return {
      id: payload.sub,
      email: payload.email,
      roles: payload.roles ?? [],
      permissions: payload.permissions ?? [],
    };
  }
}
