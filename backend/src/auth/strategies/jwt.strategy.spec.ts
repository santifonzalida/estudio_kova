import { UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { UsersService } from '../../users/users.service';
import { JwtPayload } from '../auth.types';
import { JwtStrategy } from './jwt.strategy';

describe('JwtStrategy', () => {
  const users = { findTokenState: jest.fn() };
  const strategy = new JwtStrategy(
    { getOrThrow: () => 'secreto' } as unknown as ConfigService,
    users as unknown as UsersService,
  );
  const payload: JwtPayload = {
    sub: 'user-1',
    email: 'ana@mail.com',
    roles: ['ADMIN'],
    permissions: ['users.read'],
    ver: 2,
  };

  beforeEach(() => users.findTokenState.mockReset());

  it('acepta el token si la versión coincide y el usuario está activo', async () => {
    users.findTokenState.mockResolvedValue({
      id: 'user-1',
      activo: true,
      tokenVersion: 2,
    });
    await expect(strategy.validate(payload)).resolves.toEqual({
      id: 'user-1',
      email: 'ana@mail.com',
      roles: ['ADMIN'],
      permissions: ['users.read'],
    });
    expect(users.findTokenState).toHaveBeenCalledWith('user-1');
  });

  it.each([
    [
      'la versión cambió (logout, robo, permisos)',
      { id: 'user-1', activo: true, tokenVersion: 3 },
    ],
    [
      'el usuario fue desactivado',
      { id: 'user-1', activo: false, tokenVersion: 2 },
    ],
    ['el usuario ya no existe', null],
  ])('rechaza si %s', async (_caso, estado) => {
    users.findTokenState.mockResolvedValue(estado);
    await expect(strategy.validate(payload)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it('rechaza tokens emitidos antes de que existiera la versión', async () => {
    users.findTokenState.mockResolvedValue({
      id: 'user-1',
      activo: true,
      tokenVersion: 0,
    });
    const viejo = { ...payload, ver: undefined } as unknown as JwtPayload;
    await expect(strategy.validate(viejo)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });
});
