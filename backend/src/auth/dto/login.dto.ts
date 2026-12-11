import {
  IsBoolean,
  IsEmail,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';

export class LoginDto {
  @IsEmail()
  @MaxLength(255)
  email: string;

  @IsString()
  @MinLength(1)
  @MaxLength(72)
  password: string;

  /** "Mantener la sesión iniciada". Sin marcar, la sesión dura hasta cerrar el navegador. */
  @IsOptional()
  @IsBoolean()
  recordar?: boolean;
}
