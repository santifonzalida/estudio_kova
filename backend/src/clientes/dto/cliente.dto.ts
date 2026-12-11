import { PartialType } from '@nestjs/mapped-types';
import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsEmail,
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';

export const FILTROS_ESTADO = ['activos', 'invitados', 'inactivos'] as const;
export type FiltroEstado = (typeof FILTROS_ESTADO)[number];

export class ListarClientesQuery {
  /** Pestaña: sin valor = Todos. */
  @IsOptional()
  @IsIn(FILTROS_ESTADO)
  estado?: FiltroEstado;

  /** Busca por nombre, apellido o correo. */
  @IsOptional()
  @IsString()
  @MaxLength(100)
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  q?: string;
}

export class CreateClienteDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  nombre: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  apellido: string;

  @IsEmail()
  @MaxLength(255)
  email: string;

  @IsString()
  @MinLength(6)
  @MaxLength(50)
  @Matches(/^[0-9+()\-\s]+$/, {
    message: 'telefono tiene caracteres inválidos',
  })
  telefono: string;
}

export class UpdateClienteDto extends PartialType(CreateClienteDto) {
  @IsOptional()
  @IsBoolean()
  activo?: boolean;
}
