import { PartialType } from '@nestjs/mapped-types';
import {
  IsBoolean,
  IsEmail,
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';
import { Recortar } from '../../common/transformar';
import { Area, AREAS } from '../../roles/roles.constants';

/** "Nuevo usuario" en la pantalla Usuarios. */
export class CrearUsuarioDto {
  @Recortar()
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  nombre: string;

  @Recortar()
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  apellido: string;

  @IsEmail()
  @MaxLength(255)
  email: string;

  /** Contraseña inicial: la persona la cambia al entrar por primera vez. */
  @IsString()
  @MinLength(8)
  @MaxLength(72) // límite de bcrypt
  password: string;

  @IsIn(AREAS)
  area: Area;
}

export class EditarUsuarioDto extends PartialType(CrearUsuarioDto, {
  skipNullProperties: false,
}) {
  @IsOptional()
  @IsBoolean()
  activo?: boolean;
}

export class CambiarPasswordDto {
  @IsString()
  @MinLength(1)
  @MaxLength(72)
  actual: string;

  @IsString()
  @MinLength(8)
  @MaxLength(72)
  nueva: string;
}
