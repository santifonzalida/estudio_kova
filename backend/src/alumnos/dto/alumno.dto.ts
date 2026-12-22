import { OmitType, PartialType } from '@nestjs/mapped-types';
import { Type } from 'class-transformer';
import {
  ArrayNotEmpty,
  ArrayUnique,
  IsArray,
  IsEnum,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateIf,
} from 'class-validator';
import { CreateClienteDto } from '../../clientes/dto/cliente.dto';
import { FECHA_REGEX, HORA_REGEX } from '../../common/fecha';
import { MedioPago } from '../entities/cuota.entity';

/** "+ Nuevo alumno": sus datos, el plan y un horario fijo por clase semanal. */
export class CrearAlumnoDto extends CreateClienteDto {
  @IsInt()
  @Min(1)
  @Max(7)
  clasesSemanales: number;

  /** Series semanales (horarios fijos); tantas como clases tiene el plan. */
  @IsArray()
  @ArrayNotEmpty()
  @ArrayUnique()
  @IsInt({ each: true })
  @Type(() => Number)
  serieIds: number[];

  /** Primer día (YYYY-MM-DD). Sin valor, hoy. */
  @IsOptional()
  @Matches(FECHA_REGEX, { message: 'desde debe tener formato YYYY-MM-DD' })
  desde?: string;
}

/** Cambiar sus datos, el plan o los horarios. */
export class EditarAlumnoDto extends PartialType(
  OmitType(CrearAlumnoDto, ['desde'] as const),
) {}

export class BajaAlumnoDto {
  /** Último día que asiste (YYYY-MM-DD). Sin valor, hoy. */
  @IsOptional()
  @Matches(FECHA_REGEX, { message: 'hasta debe tener formato YYYY-MM-DD' })
  hasta?: string;
}

/**
 * Cambios para todas las clases que vienen de una serie semanal. Lo que no se
 * manda queda como está.
 */
export class EditarSerieDto {
  /** 1 = lunes … 7 = domingo. */
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(7)
  diaSemana?: number;

  @IsOptional()
  @Matches(HORA_REGEX, { message: 'hora debe tener formato HH:mm' })
  hora?: string;

  @IsOptional()
  @IsInt()
  @Min(10)
  @Max(300)
  duracionMin?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100)
  cupo?: number;

  @IsOptional()
  @IsInt()
  profesionalId?: number;

  @IsOptional()
  @ValidateIf((_, v) => v !== null)
  @IsString()
  @MaxLength(100)
  sala?: string | null;
}

export class RegistrarPagoDto {
  @IsEnum(MedioPago)
  medio: MedioPago;

  /** Lo que se cobró: puede diferir del precio (descuentos). */
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(99_999_999)
  monto: number;

  /** Fecha del pago (YYYY-MM-DD). Sin valor, hoy. */
  @IsOptional()
  @Matches(FECHA_REGEX, { message: 'fecha debe tener formato YYYY-MM-DD' })
  fecha?: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  nota?: string;
}
