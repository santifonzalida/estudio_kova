import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import * as bcrypt from 'bcrypt';
import { DataSource, IsNull, Not } from 'typeorm';
import { RefreshToken } from '../auth/entities/refresh-token.entity';
import { Role } from '../roles/entities/role.entity';
import { Area, AREAS } from '../roles/roles.constants';
import { CrearUsuarioDto, EditarUsuarioDto } from './dto/usuario-admin.dto';
import { User } from './entities/user.entity';
import { BCRYPT_ROUNDS, UsersService } from './users.service';

/** Lo que muestra la pantalla Usuarios. */
export interface UsuarioAdmin {
  id: string;
  email: string;
  nombre: string;
  apellido: string;
  activo: boolean;
  /** null: un usuario con otros roles, que no es de ningún área. */
  area: Area | null;
  debeCambiarPassword: boolean;
  createdAt: Date;
}

/** Alta y edición de los usuarios del panel, cada uno con su área. */
@Injectable()
export class UsuariosAdminService {
  constructor(
    @InjectDataSource() private readonly ds: DataSource,
    private readonly users: UsersService,
  ) {}

  async listar(): Promise<UsuarioAdmin[]> {
    const todos = await this.ds
      .getRepository(User)
      .find({ order: { createdAt: 'ASC' } });
    return todos.map((u) => this.toAdmin(u));
  }

  async crear(dto: CrearUsuarioDto): Promise<UsuarioAdmin> {
    const user = await this.users.create(dto, [await this.rol(dto.area)]);
    await this.ds
      .getRepository(User)
      .update(user.id, { debeCambiarPassword: true });
    return this.buscar(user.id);
  }

  /**
   * Cambiar el área, desactivar o poner otra contraseña cierra sus sesiones.
   * Nadie puede quitarse a sí mismo el acceso: así siempre queda quien
   * administra.
   */
  async editar(
    id: string,
    dto: EditarUsuarioDto,
    actorId: string,
  ): Promise<UsuarioAdmin> {
    const repo = this.ds.getRepository(User);
    const user = await repo.findOne({ where: { id } });
    if (!user) throw new NotFoundException('Usuario no encontrado');
    const areaActual = this.area(user);
    const cambiaArea = dto.area !== undefined && dto.area !== areaActual;
    if (id === actorId && (cambiaArea || dto.activo === false)) {
      throw new BadRequestException(
        'No podés cambiar tu propia área ni desactivarte',
      );
    }

    const email =
      dto.email === undefined
        ? undefined
        : UsersService.normalizeEmail(dto.email);
    if (email && email !== user.email) {
      if (await repo.exists({ where: { email, id: Not(id) } })) {
        throw new ConflictException('El email ya está registrado');
      }
      user.email = email;
    }
    if (dto.nombre !== undefined) user.nombre = dto.nombre;
    if (dto.apellido !== undefined) user.apellido = dto.apellido;
    if (dto.activo !== undefined) user.activo = dto.activo;
    if (cambiaArea) user.roles = [await this.rol(dto.area!)];

    const cierraSesiones =
      cambiaArea || dto.activo === false || dto.password !== undefined;
    await this.ds.transaction(async (m) => {
      await m.save(user);
      if (dto.password !== undefined) {
        await m.update(User, id, {
          passwordHash: await bcrypt.hash(dto.password, BCRYPT_ROUNDS),
          debeCambiarPassword: true,
        });
      }
      if (cierraSesiones) {
        await m.update(
          RefreshToken,
          { userId: id, revokedAt: IsNull() },
          { revokedAt: new Date() },
        );
        await m.increment(User, { id }, 'tokenVersion', 1);
      }
    });
    return this.buscar(id);
  }

  private async buscar(id: string): Promise<UsuarioAdmin> {
    const user = await this.ds
      .getRepository(User)
      .findOneOrFail({ where: { id } });
    return this.toAdmin(user);
  }

  private async rol(area: Area): Promise<Role> {
    return this.ds.getRepository(Role).findOneByOrFail({ name: area });
  }

  private area(u: User): Area | null {
    return (
      ((AREAS as readonly string[]).find((a) =>
        u.roles?.some((r) => r.name === a),
      ) as Area | undefined) ?? null
    );
  }

  private toAdmin(u: User): UsuarioAdmin {
    return {
      id: u.id,
      email: u.email,
      nombre: u.nombre,
      apellido: u.apellido,
      activo: u.activo,
      area: this.area(u),
      debeCambiarPassword: u.debeCambiarPassword,
      createdAt: u.createdAt,
    };
  }
}
