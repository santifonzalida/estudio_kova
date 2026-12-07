import { NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Permission } from './entities/permission.entity';
import { Role } from './entities/role.entity';
import {
  DEFAULT_ROLES,
  PERMISSIONS,
  ROLE_ADMIN,
  ROLE_USER,
} from './roles.constants';
import { RolesService } from './roles.service';

describe('RolesService', () => {
  let service: RolesService;
  const roles = {
    findOne: jest.fn(),
    create: jest.fn((data: Partial<Role>) => data as Role),
    save: jest.fn(async (r: Role) => r),
  };
  const permissions = {
    find: jest.fn(),
    create: jest.fn((data: Partial<Permission>) => data as Permission),
    save: jest.fn(async (p: Permission[]) => p),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const moduleRef = await Test.createTestingModule({
      providers: [
        RolesService,
        { provide: getRepositoryToken(Role), useValue: roles },
        { provide: getRepositoryToken(Permission), useValue: permissions },
      ],
    }).compile();
    service = moduleRef.get(RolesService);
  });

  it('findByName lanza NotFound si el rol no existe', async () => {
    roles.findOne.mockResolvedValue(null);
    await expect(service.findByName('NOPE')).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('syncDefaults crea solo los permisos faltantes', async () => {
    permissions.find.mockResolvedValueOnce([
      { id: 1, name: PERMISSIONS.USERS_READ },
    ]);
    permissions.find.mockResolvedValue([]);
    roles.findOne.mockResolvedValue(null);

    await service.syncDefaults();

    const created = (permissions.save.mock.calls[0][0] as Permission[]).map(
      (p) => p.name,
    );
    expect(created).not.toContain(PERMISSIONS.USERS_READ);
    expect(created).toHaveLength(Object.values(PERMISSIONS).length - 1);
  });

  it('syncDefaults crea los roles ADMIN y USER', async () => {
    permissions.find.mockResolvedValue([]);
    roles.findOne.mockResolvedValue(null);

    await service.syncDefaults();

    const saved = roles.save.mock.calls.map(([r]) => (r as Role).name);
    expect(saved).toEqual(expect.arrayContaining([ROLE_ADMIN, ROLE_USER]));
    expect(saved).toHaveLength(Object.keys(DEFAULT_ROLES).length);
  });
});
