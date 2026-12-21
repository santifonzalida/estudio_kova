import { PartialType, PickType } from '@nestjs/mapped-types';
import { Type } from 'class-transformer';
import {
  ArrayNotEmpty,
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import { Recortar, VacioComoNull } from '../../common/transformar';
import { TipoServicio } from '../entities/servicio.entity';

export class CreateCategoriaDto {
  @Recortar()
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  nombre: string;

  /** Sin valor, la categoría nueva va al final. */
  @IsOptional()
  @IsInt()
  orden?: number;

  @IsOptional()
  @IsBoolean()
  activa?: boolean;
}

// skipNullProperties: false = se puede omitir un campo, pero no mandar null en
// los obligatorios (ej: nombre).
export class UpdateCategoriaDto extends PartialType(CreateCategoriaDto, {
  skipNullProperties: false,
}) {}

export class OrdenarCategoriasDto {
  /** Todas las categorías, en el orden nuevo. */
  @IsArray()
  @ArrayUnique()
  @IsInt({ each: true })
  ids: number[];
}

export class CreateServicioDto {
  @IsInt()
  categoriaId: number;

  @Recortar()
  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  nombre: string;

  @IsEnum(TipoServicio)
  tipo: TipoServicio;

  @IsInt()
  @Min(5)
  @Max(600)
  duracionMin: number;

  /** null = sin definir. */
  @IsOptional()
  @ValidateIf((_, v) => v !== null)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  precioEfectivo?: number | null;

  @IsOptional()
  @ValidateIf((_, v) => v !== null)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  precioTransferencia?: number | null;

  @IsOptional()
  @Recortar()
  @IsString()
  @MaxLength(500)
  descripcion?: string;

  @IsOptional()
  @Recortar()
  @IsString()
  @MaxLength(5000)
  descripcionLarga?: string;

  @IsOptional()
  @VacioComoNull()
  @IsString()
  @MaxLength(500)
  incluye?: string | null;

  /** Qué tiene que saber quien reserva, ej: "Traé medias antideslizantes". */
  @IsOptional()
  @VacioComoNull()
  @IsString()
  @MaxLength(500)
  indicaciones?: string | null;

  /** Solo TURNO: minutos libres después de cada turno. */
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(240)
  margenMin?: number;

  /** Solo TURNO: horas de anticipación mínima para reservar desde el sitio. */
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(720)
  anticipacionMinHoras?: number;

  /** Profesionales que lo realizan. Reemplaza la lista completa. */
  @IsOptional()
  @IsArray()
  @ArrayUnique()
  @IsInt({ each: true })
  profesionalIds?: number[];

  @IsOptional()
  @IsBoolean()
  activo?: boolean;

  /** Sin valor, el servicio nuevo va al final de su categoría. */
  @IsOptional()
  @IsInt()
  orden?: number;
}

export class UpdateServicioDto extends PartialType(CreateServicioDto, {
  skipNullProperties: false,
}) {}

/**
 * Datos de la clase de Pilates que se muestran en el sitio. Los edita el área
 * Pilates desde el Calendario de clases: el tipo, la categoría y quiénes la
 * dan no se tocan acá (los instructores se marcan en Profesionales).
 */
export class DatosClasePilatesDto extends PickType(UpdateServicioDto, [
  'nombre',
  'duracionMin',
  'precioEfectivo',
  'precioTransferencia',
  'descripcion',
  'descripcionLarga',
  'incluye',
  'indicaciones',
] as const) {}

/** Precio de un plan mensual de Pilates. null = sin definir. */
export class PrecioPlanDto {
  @IsInt()
  @Min(1)
  @Max(7)
  clasesSemanales: number;

  @ValidateIf((_, v) => v !== null)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  precioEfectivo: number | null;

  @ValidateIf((_, v) => v !== null)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  precioTransferencia: number | null;
}

/** Los planes no se crean ni se borran desde acá: solo cambian sus precios. */
export class PreciosPlanesDto {
  @IsArray()
  @ArrayNotEmpty()
  @ArrayUnique((p: PrecioPlanDto) => p.clasesSemanales)
  @ValidateNested({ each: true })
  @Type(() => PrecioPlanDto)
  planes: PrecioPlanDto[];
}
