import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateIf,
} from 'class-validator';
import { FECHA_REGEX, HORA_REGEX } from '../../common/fecha';

const FECHA_MSG = 'debe tener formato YYYY-MM-DD';
const HORA_MSG = 'debe tener formato HH:mm';

export class CreateClaseDto {
  @IsInt()
  servicioId: number;

  @IsInt()
  profesionalId: number;

  /** Día local del estudio. */
  @Matches(FECHA_REGEX, { message: `fecha ${FECHA_MSG}` })
  fecha: string;

  /** Hora local del estudio. */
  @Matches(HORA_REGEX, { message: `hora ${HORA_MSG}` })
  hora: string;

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
  @ValidateIf((_, v) => v !== null)
  @IsString()
  @MaxLength(100)
  sala?: string | null;

  /** "Repetir todas las semanas". */
  @IsOptional()
  @IsBoolean()
  repetirSemanal?: boolean;

  /** Último día de la repetición (opcional; sin fin si no se indica). */
  @IsOptional()
  @Matches(FECHA_REGEX, { message: `repetirHasta ${FECHA_MSG}` })
  repetirHasta?: string;
}

export class UpdateClaseDto {
  @IsOptional()
  @IsInt()
  profesionalId?: number;

  @IsOptional()
  @Matches(FECHA_REGEX, { message: `fecha ${FECHA_MSG}` })
  fecha?: string;

  @IsOptional()
  @Matches(HORA_REGEX, { message: `hora ${HORA_MSG}` })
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
  @ValidateIf((_, v) => v !== null)
  @IsString()
  @MaxLength(100)
  sala?: string | null;
}

export class ListarClasesQuery {
  @Matches(FECHA_REGEX, { message: `desde ${FECHA_MSG}` })
  desde: string;

  @Matches(FECHA_REGEX, { message: `hasta ${FECHA_MSG}` })
  hasta: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  profesionalId?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  servicioId?: number;
}

export class ListarClasesPublicQuery {
  @Type(() => Number)
  @IsInt()
  servicioId: number;

  @IsOptional()
  @Matches(FECHA_REGEX, { message: `desde ${FECHA_MSG}` })
  desde?: string;

  @IsOptional()
  @Matches(FECHA_REGEX, { message: `hasta ${FECHA_MSG}` })
  hasta?: string;
}
