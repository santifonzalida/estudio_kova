import {
  Injectable,
  NotFoundException,
  OnApplicationBootstrap,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { Permission } from './entities/permission.entity';
import { Role } from './entities/role.entity';
import { DEFAULT_ROLES, PERMISSIONS } from './roles.constants';

@Injectable()
export class RolesService implements OnApplicationBootstrap {
  constructor(
    @InjectRepository(Role) private readonly roles: Repository<Role>,
    @InjectRepository(Permission)
    private readonly permissions: Repository<Permission>,
  ) {}

  /** Así un área o permiso nuevo existe apenas se despliega, sin correr el seed. */
  async onApplicationBootstrap(): Promise<void> {
    await this.syncDefaults();
  }

  async findByName(name: string): Promise<Role> {
    const role = await this.roles.findOne({ where: { name } });
    if (!role) throw new NotFoundException(`Rol ${name} no existe`);
    return role;
  }

  /**
   * Crea los permisos y roles por defecto si no existen y sincroniza los
   * permisos de cada rol por defecto. Es idempotente.
   */
  async syncDefaults(): Promise<void> {
    const names = Object.values(PERMISSIONS);
    const existing = await this.permissions.find({
      where: { name: In(names) },
    });
    const missing = names.filter((n) => !existing.some((p) => p.name === n));
    if (missing.length) {
      await this.permissions.save(
        missing.map((name) => this.permissions.create({ name })),
      );
    }

    for (const [name, def] of Object.entries(DEFAULT_ROLES)) {
      const role =
        (await this.roles.findOne({ where: { name } })) ??
        this.roles.create({ name, description: def.description });
      role.permissions = def.permissions.length
        ? await this.permissions.find({ where: { name: In(def.permissions) } })
        : [];
      await this.roles.save(role);
    }
  }
}
