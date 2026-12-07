import { ConflictException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import * as bcrypt from 'bcrypt';
import { Role } from '../roles/entities/role.entity';
import { User } from './entities/user.entity';
import { UsersService } from './users.service';

describe('UsersService', () => {
  let service: UsersService;
  const repo = {
    exists: jest.fn(),
    create: jest.fn((data: Partial<User>) => data as User),
    save: jest.fn(async (user: User) => ({ ...user, id: 'uuid-1' })),
    findOne: jest.fn(),
  };

  const dto = {
    email: '  Ana@Mail.COM ',
    password: 'super-secreta',
    nombre: ' Ana ',
    apellido: 'Pérez',
  };
  const userRole = { id: 2, name: 'USER', permissions: [] } as Role;

  beforeEach(async () => {
    jest.clearAllMocks();
    const moduleRef = await Test.createTestingModule({
      providers: [
        UsersService,
        { provide: getRepositoryToken(User), useValue: repo },
      ],
    }).compile();
    service = moduleRef.get(UsersService);
  });

  it('normaliza el email y hashea la contraseña', async () => {
    repo.exists.mockResolvedValue(false);

    await service.create(dto, [userRole]);

    const saved = repo.save.mock.calls[0][0] as User;
    expect(repo.exists).toHaveBeenCalledWith({
      where: { email: 'ana@mail.com' },
    });
    expect(saved.email).toBe('ana@mail.com');
    expect(saved.nombre).toBe('Ana');
    expect(saved.roles).toEqual([userRole]);
    expect(saved.passwordHash).not.toBe(dto.password);
    expect(await bcrypt.compare(dto.password, saved.passwordHash)).toBe(true);
  });

  it('no devuelve el hash de la contraseña', async () => {
    repo.exists.mockResolvedValue(false);

    const user = await service.create(dto, [userRole]);

    expect(user).not.toHaveProperty('passwordHash');
  });

  it('rechaza un email ya registrado', async () => {
    repo.exists.mockResolvedValue(true);

    await expect(service.create(dto, [userRole])).rejects.toBeInstanceOf(
      ConflictException,
    );
    expect(repo.save).not.toHaveBeenCalled();
  });

  it('busca por email normalizado', async () => {
    repo.findOne.mockResolvedValue(null);

    await service.findByEmail(' ANA@mail.com');

    expect(repo.findOne).toHaveBeenCalledWith({
      where: { email: 'ana@mail.com' },
    });
  });
});
