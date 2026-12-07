import { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AuthGuard } from '@nestjs/passport';
import { JwtAuthGuard } from './jwt-auth.guard';

describe('JwtAuthGuard', () => {
  const reflector = new Reflector();
  const guard = new JwtAuthGuard(reflector);
  const ctx = {
    getHandler: () => undefined,
    getClass: () => undefined,
  } as unknown as ExecutionContext;

  const parentCanActivate = jest
    .spyOn(AuthGuard('jwt').prototype, 'canActivate')
    .mockReturnValue(true);

  beforeEach(() => parentCanActivate.mockClear());

  it('no valida el token en rutas @Public()', () => {
    jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(true);

    expect(guard.canActivate(ctx)).toBe(true);
    expect(parentCanActivate).not.toHaveBeenCalled();
  });

  it('valida el token en el resto de las rutas', () => {
    jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(undefined);

    guard.canActivate(ctx);
    expect(parentCanActivate).toHaveBeenCalledWith(ctx);
  });
});
