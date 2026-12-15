import { Transform } from 'class-transformer';

/** Quita los espacios de los extremos: un nombre de solo espacios queda vacío. */
export const Recortar = () =>
  Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  );

/** Para textos opcionales: además de recortar, guarda el vacío como null. */
export const VacioComoNull = () =>
  Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() || null : value,
  );
