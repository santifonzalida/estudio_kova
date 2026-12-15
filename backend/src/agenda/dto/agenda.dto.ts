import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { FECHA_REGEX, HORA_REGEX } from '../../common/fecha';
import { VacioComoNull } from '../../common/transformar';

const FECHA = { message: '$property debe tener formato YYYY-MM-DD' };
const HORA = { message: '$property debe tener formato HH:mm' };

export class FranjaDto {
  /** 1 = lunes … 7 = domingo. */
  @IsInt()
  @Min(1)
  @Max(7)
  diaSemana: number;

  @Matches(HORA_REGEX, HORA)
  desde: string;

  @Matches(HORA_REGEX, HORA)
  hasta: string;
}

export class GuardarHorariosDto {
  /** La semana completa: reemplaza lo que había. */
  @IsArray()
  @ArrayMaxSize(42)
  @ValidateNested({ each: true })
  @Type(() => FranjaDto)
  franjas: FranjaDto[];
}

export class CrearBloqueoDto {
  /** Sin valor = todo el estudio. */
  @IsOptional()
  @IsInt()
  profesionalId?: number | null;

  @Matches(FECHA_REGEX, FECHA)
  desde: string;

  /** Inclusive. */
  @Matches(FECHA_REGEX, FECHA)
  hasta: string;

  /** Solo si es un único día; sin horas, se bloquea el día entero. */
  @IsOptional()
  @Matches(HORA_REGEX, HORA)
  horaDesde?: string;

  @IsOptional()
  @Matches(HORA_REGEX, HORA)
  horaHasta?: string;

  @IsOptional()
  @VacioComoNull()
  @IsString()
  @MaxLength(150)
  motivo?: string | null;
}

export class ListarBloqueosQuery {
  /** Por defecto, desde hoy. */
  @IsOptional()
  @Matches(FECHA_REGEX, FECHA)
  desde?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  profesionalId?: number;
}

export class HorariosDelDiaQuery {
  @Type(() => Number)
  @IsInt()
  servicioId: number;

  @Type(() => Number)
  @IsInt()
  profesionalId: number;

  @Matches(FECHA_REGEX, FECHA)
  fecha: string;
}

export class TurnosDisponiblesQuery {
  @Type(() => Number)
  @IsInt()
  servicioId: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  profesionalId?: number;

  /** Por defecto, todo el período en el que se puede reservar. */
  @IsOptional()
  @Matches(FECHA_REGEX, FECHA)
  desde?: string;

  @IsOptional()
  @Matches(FECHA_REGEX, FECHA)
  hasta?: string;
}
