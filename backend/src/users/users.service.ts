import { ConflictException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import * as bcrypt from 'bcrypt';
import { Repository } from 'typeorm';
import { Role } from '../roles/entities/role.entity';
import { CreateUserDto } from './dto/create-user.dto';
import { User } from './entities/user.entity';

export const BCRYPT_ROUNDS = 12;

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User) private readonly users: Repository<User>,
  ) {}

  static normalizeEmail(email: string): string {
    return email.trim().toLowerCase();
  }

  async create(dto: CreateUserDto, roles: Role[]): Promise<User> {
    const email = UsersService.normalizeEmail(dto.email);
    if (await this.users.exists({ where: { email } })) {
      throw new ConflictException('El email ya está registrado');
    }

    const user = this.users.create({
      email,
      passwordHash: await bcrypt.hash(dto.password, BCRYPT_ROUNDS),
      nombre: dto.nombre.trim(),
      apellido: dto.apellido.trim(),
      roles,
    });
    const saved = await this.users.save(user);
    delete (saved as Partial<User>).passwordHash;
    return saved;
  }

  findById(id: string): Promise<User | null> {
    return this.users.findOne({ where: { id } });
  }

  findByEmail(email: string): Promise<User | null> {
    return this.users.findOne({
      where: { email: UsersService.normalizeEmail(email) },
    });
  }

  /** Lo mínimo para validar un access token en cada request. */
  findTokenState(
    id: string,
  ): Promise<Pick<User, 'id' | 'activo' | 'tokenVersion'> | null> {
    return this.users.findOne({
      select: { id: true, activo: true, tokenVersion: true },
      where: { id },
      loadEagerRelations: false,
    });
  }

  /**
   * Invalida al instante todos los access tokens del usuario. Llamar al
   * desactivarlo o al cambiarle roles, permisos o contraseña.
   */
  async invalidarSesiones(id: string): Promise<void> {
    await this.users.increment({ id }, 'tokenVersion', 1);
  }

  /** Pone la contraseña que eligió la persona: ya no hace falta cambiarla. */
  async cambiarPassword(id: string, nueva: string): Promise<void> {
    await this.users.update(id, {
      passwordHash: await bcrypt.hash(nueva, BCRYPT_ROUNDS),
      debeCambiarPassword: false,
    });
  }

  /** Incluye passwordHash: usar solo para validar credenciales. */
  findByEmailWithPassword(email: string): Promise<User | null> {
    return this.users
      .createQueryBuilder('user')
      .addSelect('user.passwordHash')
      .leftJoinAndSelect('user.roles', 'role')
      .leftJoinAndSelect('role.permissions', 'permission')
      .where('user.email = :email', {
        email: UsersService.normalizeEmail(email),
      })
      .getOne();
  }
}
