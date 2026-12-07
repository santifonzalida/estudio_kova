import { Controller, Get } from '@nestjs/common';
import { RequirePermissions } from '../auth/decorators/auth.decorators';
import { PERMISSIONS } from '../roles/roles.constants';
import { User } from './entities/user.entity';
import { UsersService } from './users.service';

@Controller('users')
export class UsersController {
  constructor(private readonly users: UsersService) {}

  @RequirePermissions(PERMISSIONS.USERS_READ)
  @Get()
  findAll(): Promise<User[]> {
    return this.users.findAll();
  }
}
