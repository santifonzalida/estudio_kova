import { OmitType, PartialType } from '@nestjs/mapped-types';
import { Type } from 'class-transformer';
import {
  ArrayNotEmpty,
  ArrayUnique,
  IsArray,
  IsInt,
  IsOptional,
  Matches,
  Max,
  Min,
} from 'class-validator';
import { CreateClienteDto } from '../../clientes/dto/cliente.dto';
import { FECHA_REGEX } from '../../common/fecha';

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
