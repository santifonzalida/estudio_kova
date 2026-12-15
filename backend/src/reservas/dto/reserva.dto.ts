import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsEmail,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';
import { FECHA_REGEX, HORA_REGEX } from '../../common/fecha';
import { EstadoReserva } from '../entities/reserva.entity';

/** Datos del formulario "Mis datos" (también los usa el admin al agregar un alumno). */
export class DatosClienteDto {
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

export class CrearReservaDto extends DatosClienteDto {
  @IsInt()
  claseId: number;

  /** Casilla "Es mi primera clase en el estudio". */
  @IsOptional()
  @IsBoolean()
  primeraVez?: boolean;
}

export class CrearTurnoDto extends DatosClienteDto {
  @IsInt()
  servicioId: number;

  /** Sin valor = "Sin preferencia": atiende quien tenga menos turnos ese día. */
  @IsOptional()
  @IsInt()
  profesionalId?: number | null;

  @Matches(FECHA_REGEX, { message: 'fecha debe tener formato YYYY-MM-DD' })
  fecha: string;

  @Matches(HORA_REGEX, { message: 'hora debe tener formato HH:mm' })
  hora: string;

  @IsOptional()
  @IsBoolean()
  primeraVez?: boolean;
}

/** Turno cargado desde el panel: queda confirmado. */
export class AgregarTurnoDto extends DatosClienteDto {
  @IsInt()
  servicioId: number;

  @IsInt()
  profesionalId: number;

  @Matches(FECHA_REGEX, { message: 'fecha debe tener formato YYYY-MM-DD' })
  fecha: string;

  @Matches(HORA_REGEX, { message: 'hora debe tener formato HH:mm' })
  hora: string;
}

export class ListarTurnosQuery {
  @Matches(FECHA_REGEX, { message: 'desde debe tener formato YYYY-MM-DD' })
  desde: string;

  @Matches(FECHA_REGEX, { message: 'hasta debe tener formato YYYY-MM-DD' })
  hasta: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  profesionalId?: number;
}

export class TokenDto {
  @IsString()
  @MinLength(20)
  @MaxLength(100)
  token: string;
}

export class ListarReservasQuery {
  @IsOptional()
  @IsEnum(EstadoReserva)
  estado?: EstadoReserva;

  @IsOptional()
  @Matches(FECHA_REGEX, { message: 'desde debe tener formato YYYY-MM-DD' })
  desde?: string;

  @IsOptional()
  @Matches(FECHA_REGEX, { message: 'hasta debe tener formato YYYY-MM-DD' })
  hasta?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  claseId?: number;
}
