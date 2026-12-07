import { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AuthUser } from '../auth.types';
import { PERMISSIONS_KEY, ROLES_KEY } from '../decorators/auth.decorators';
import { AuthorizationGuard } from './authorization.guard';

describe('AuthorizationGuard', () => {
  const reflector = new Reflector();
  const guard = new AuthorizationGuard(reflector);

  const user: AuthUser = {
    id: 'u1',
    email: 'a@b.com',
    roles: ['USER'],
    permissions: ['users.read'],
  };

  function run(
    meta: { roles?: string[]; permissions?: string[] },
    reqUser: AuthUser | null = user,
  ): boolean {
    jest
      .spyOn(reflector, 'getAllAndOverride')
      .mockImplementation((key) =>
        key === ROLES_KEY
          ? meta.roles
          : key === PERMISSIONS_KEY
            ? meta.permissions
            : undefined,
      );
    const ctx = {
      getHandler: () => undefined,
      getClass: () => undefined,
      switchToHttp: () => ({ getRequest: () => ({ user: reqUser }) }),
    } as unknown as ExecutionContext;
    return guard.canActivate(ctx);
  }

  it('deja pasar si la ruta no exige roles ni permisos', () => {
    expect(run({})).toBe(true);
  });

  it('exige al menos uno de los roles', () => {
    expect(run({ roles: ['ADMIN', 'USER'] })).toBe(true);
    expect(run({ roles: ['ADMIN'] })).toBe(false);
  });

  it('exige todos los permisos', () => {
    expect(run({ permissions: ['users.read'] })).toBe(true);
    expect(run({ permissions: ['users.read', 'users.write'] })).toBe(false);
  });

  it('combina roles y permisos', () => {
    expect(run({ roles: ['USER'], permissions: ['users.write'] })).toBe(false);
  });

  it('rechaza si no hay usuario autenticado', () => {
    expect(run({ roles: ['USER'] }, null)).toBe(false);
  });
});
