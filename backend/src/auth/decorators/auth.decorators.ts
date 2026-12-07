import {
  createParamDecorator,
  ExecutionContext,
  SetMetadata,
} from '@nestjs/common';
import { AuthUser } from '../auth.types';

export const IS_PUBLIC_KEY = 'isPublic';
export const ROLES_KEY = 'roles';
export const PERMISSIONS_KEY = 'permissions';

/** La ruta no requiere access token. Por defecto todas lo requieren. */
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);

/** Requiere que el usuario tenga AL MENOS UNO de estos roles. */
export const Roles = (...roles: string[]) => SetMetadata(ROLES_KEY, roles);

/** Requiere que el usuario tenga TODOS estos permisos. */
export const RequirePermissions = (...permissions: string[]) =>
  SetMetadata(PERMISSIONS_KEY, permissions);

/** Inyecta el usuario autenticado (req.user). */
export const CurrentUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): AuthUser =>
    ctx.switchToHttp().getRequest().user,
);
