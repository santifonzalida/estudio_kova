import { UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import * as bcrypt from 'bcrypt';
import { Role } from '../roles/entities/role.entity';
import { User } from '../users/entities/user.entity';
import { UsersService } from '../users/users.service';
import { AuthService, SESION_CORTA_HORAS } from './auth.service';
import { RefreshToken } from './entities/refresh-token.entity';

describe('AuthService', () => {
  let service: AuthService;
  let passwordHash: string;

  const adminRole = {
    id: 1,
    name: 'ADMIN',
    permissions: [
      { id: 1, name: 'users.read' },
      { id: 2, name: 'users.write' },
    ],
  } as Role;

  const makeUser = (overrides: Partial<User> = {}): User =>
    ({
      id: 'user-1',
      email: 'ana@mail.com',
      nombre: 'Ana',
      apellido: 'Pérez',
      activo: true,
      tokenVersion: 3,
      passwordHash,
      roles: [adminRole],
      ...overrides,
    }) as User;

  const users = {
    findById: jest.fn(),
    findByEmailWithPassword: jest.fn(),
    invalidarSesiones: jest.fn(),
  };
  const jwt = { signAsync: jest.fn().mockResolvedValue('access-token') };
  const refreshTokens = {
    create: jest.fn((data: Partial<RefreshToken>) => data),
    save: jest.fn(async (data: Partial<RefreshToken>) => data),
    findOne: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
  };

  beforeAll(async () => {
    passwordHash = await bcrypt.hash('clave-correcta', 4);
  });

  beforeEach(async () => {
    jest.clearAllMocks();
    const moduleRef = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: UsersService, useValue: users },
        { provide: JwtService, useValue: jwt },
        { provide: ConfigService, useValue: { get: () => 7 } },
        { provide: getRepositoryToken(RefreshToken), useValue: refreshTokens },
      ],
    }).compile();
    service = moduleRef.get(AuthService);
  });

  describe('login', () => {
    it('emite una sesión con credenciales válidas', async () => {
      users.findByEmailWithPassword.mockResolvedValue(makeUser());

      const session = await service.login({
        email: 'ana@mail.com',
        password: 'clave-correcta',
      });

      expect(session.accessToken).toBe('access-token');
      expect(session.refreshToken).toHaveLength(64);
      expect(session.user).toEqual({
        id: 'user-1',
        email: 'ana@mail.com',
        nombre: 'Ana',
        apellido: 'Pérez',
        roles: ['ADMIN'],
        permissions: ['users.read', 'users.write'],
      });
      expect(jwt.signAsync).toHaveBeenCalledWith({
        sub: 'user-1',
        email: 'ana@mail.com',
        roles: ['ADMIN'],
        permissions: ['users.read', 'users.write'],
        ver: 3,
      });
    });

    it('guarda solo el hash del refresh token, con vencimiento a 7 días', async () => {
      users.findByEmailWithPassword.mockResolvedValue(makeUser());

      const session = await service.login({
        email: 'ana@mail.com',
        password: 'clave-correcta',
      });

      const saved = refreshTokens.save.mock.calls[0][0] as RefreshToken;
      expect(saved.tokenHash).toBe(AuthService.hashToken(session.refreshToken));
      expect(saved.tokenHash).not.toBe(session.refreshToken);
      expect(saved.userId).toBe('user-1');
      const days =
        (saved.expiresAt.getTime() - Date.now()) / (24 * 60 * 60 * 1000);
      expect(days).toBeCloseTo(7, 1);
    });

    it('sin "recordar" la sesión es corta y no persistente', async () => {
      users.findByEmailWithPassword.mockResolvedValue(makeUser());

      const session = await service.login({
        email: 'ana@mail.com',
        password: 'clave-correcta',
        recordar: false,
      });

      const saved = refreshTokens.save.mock.calls[0][0] as RefreshToken;
      expect(session.persistente).toBe(false);
      expect(saved.persistente).toBe(false);
      const horas = (saved.expiresAt.getTime() - Date.now()) / (60 * 60 * 1000);
      expect(horas).toBeCloseTo(SESION_CORTA_HORAS, 1);
    });

    it('por defecto recuerda la sesión', async () => {
      users.findByEmailWithPassword.mockResolvedValue(makeUser());
      const session = await service.login({
        email: 'ana@mail.com',
        password: 'clave-correcta',
      });
      expect(session.persistente).toBe(true);
    });

    it('rechaza una contraseña incorrecta', async () => {
      users.findByEmailWithPassword.mockResolvedValue(makeUser());

      await expect(
        service.login({ email: 'ana@mail.com', password: 'otra' }),
      ).rejects.toBeInstanceOf(UnauthorizedException);
      expect(refreshTokens.save).not.toHaveBeenCalled();
    });

    it('rechaza un email inexistente con el mismo error', async () => {
      users.findByEmailWithPassword.mockResolvedValue(null);

      await expect(
        service.login({ email: 'nadie@mail.com', password: 'x' }),
      ).rejects.toThrow('Email o contraseña incorrectos');
    });

    it('rechaza un usuario inactivo', async () => {
      users.findByEmailWithPassword.mockResolvedValue(
        makeUser({ activo: false }),
      );

      await expect(
        service.login({ email: 'ana@mail.com', password: 'clave-correcta' }),
      ).rejects.toBeInstanceOf(UnauthorizedException);
    });
  });

  describe('refresh', () => {
    const stored = (overrides: Partial<RefreshToken> = {}) => ({
      id: 'rt-1',
      userId: 'user-1',
      tokenHash: AuthService.hashToken('raw'),
      expiresAt: new Date(Date.now() + 60_000),
      revokedAt: null,
      ...overrides,
    });

    it('al rotar conserva la elección de "recordar"', async () => {
      refreshTokens.findOne.mockResolvedValue(stored({ persistente: false }));
      refreshTokens.update.mockResolvedValue({ affected: 1 });
      users.findById.mockResolvedValue(makeUser());

      const session = await service.refresh('raw');

      expect(session.persistente).toBe(false);
      const saved = refreshTokens.save.mock.calls[0][0] as RefreshToken;
      expect(saved.persistente).toBe(false);
    });

    it('sin cookie responde 401', async () => {
      await expect(service.refresh(undefined)).rejects.toBeInstanceOf(
        UnauthorizedException,
      );
    });

    it('token desconocido responde 401', async () => {
      refreshTokens.findOne.mockResolvedValue(null);
      await expect(service.refresh('raw')).rejects.toBeInstanceOf(
        UnauthorizedException,
      );
    });

    it('revoca el token usado y emite uno nuevo (rotación)', async () => {
      refreshTokens.findOne.mockResolvedValue(stored());
      refreshTokens.update.mockResolvedValue({ affected: 1 });
      users.findById.mockResolvedValue(makeUser());

      const session = await service.refresh('raw');

      expect(refreshTokens.findOne).toHaveBeenCalledWith({
        where: { tokenHash: AuthService.hashToken('raw') },
      });
      expect(refreshTokens.update).toHaveBeenCalledWith(
        expect.objectContaining({ id: 'rt-1' }),
        { revokedAt: expect.any(Date) },
      );
      expect(session.refreshToken).not.toBe('raw');
      expect(refreshTokens.save).toHaveBeenCalledTimes(1);
    });

    it('si el token ya estaba revocado, cierra todas las sesiones del usuario', async () => {
      refreshTokens.findOne.mockResolvedValue(
        stored({ revokedAt: new Date() }),
      );
      refreshTokens.update.mockResolvedValueOnce({ affected: 0 });

      await expect(service.refresh('raw')).rejects.toBeInstanceOf(
        UnauthorizedException,
      );
      expect(refreshTokens.update).toHaveBeenLastCalledWith(
        expect.objectContaining({ userId: 'user-1' }),
        { revokedAt: expect.any(Date) },
      );
      expect(users.invalidarSesiones).toHaveBeenCalledWith('user-1');
      expect(refreshTokens.save).not.toHaveBeenCalled();
    });

    it('token vencido responde 401', async () => {
      refreshTokens.findOne.mockResolvedValue(
        stored({ expiresAt: new Date(Date.now() - 1000) }),
      );
      refreshTokens.update.mockResolvedValue({ affected: 1 });

      await expect(service.refresh('raw')).rejects.toBeInstanceOf(
        UnauthorizedException,
      );
      expect(refreshTokens.save).not.toHaveBeenCalled();
    });

    it('usuario desactivado responde 401', async () => {
      refreshTokens.findOne.mockResolvedValue(stored());
      refreshTokens.update.mockResolvedValue({ affected: 1 });
      users.findById.mockResolvedValue(makeUser({ activo: false }));

      await expect(service.refresh('raw')).rejects.toBeInstanceOf(
        UnauthorizedException,
      );
    });
  });

  describe('logout', () => {
    it('revoca el refresh token e invalida los access tokens del usuario', async () => {
      refreshTokens.findOne.mockResolvedValue({ id: 'rt-1', userId: 'user-1' });
      await service.logout('raw');
      expect(refreshTokens.findOne).toHaveBeenCalledWith({
        where: { tokenHash: AuthService.hashToken('raw') },
      });
      expect(refreshTokens.update).toHaveBeenCalledWith(
        expect.objectContaining({ id: 'rt-1' }),
        { revokedAt: expect.any(Date) },
      );
      expect(users.invalidarSesiones).toHaveBeenCalledWith('user-1');
    });

    it('con un token desconocido no invalida nada', async () => {
      refreshTokens.findOne.mockResolvedValue(null);
      await service.logout('raw');
      expect(refreshTokens.update).not.toHaveBeenCalled();
      expect(users.invalidarSesiones).not.toHaveBeenCalled();
    });

    it('sin cookie no hace nada', async () => {
      await service.logout(undefined);
      expect(refreshTokens.update).not.toHaveBeenCalled();
    });
  });
});
