import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AuthUser } from '../auth.types';
import { PERMISSIONS_KEY, ROLES_KEY } from '../decorators/auth.decorators';

/**
 * Guard global que aplica @Roles() y @RequirePermissions().
 * Corre después de JwtAuthGuard; si la ruta no declara nada, deja pasar.
 */
@Injectable()
export class AuthorizationGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const targets = [context.getHandler(), context.getClass()];
    const roles = this.reflector.getAllAndOverride<string[]>(
      ROLES_KEY,
      targets,
    );
    const permissions = this.reflector.getAllAndOverride<string[]>(
      PERMISSIONS_KEY,
      targets,
    );
    if (!roles?.length && !permissions?.length) return true;

    const user: AuthUser | undefined = context.switchToHttp().getRequest().user;
    if (!user) return false;

    const hasRole = !roles?.length || roles.some((r) => user.roles.includes(r));
    const hasPermissions =
      !permissions?.length ||
      permissions.every((p) => user.permissions.includes(p));
    return hasRole && hasPermissions;
  }
}
