import { ValueTransformer } from 'typeorm';

/** Postgres devuelve `numeric` como string; esto lo convierte a number. */
export const numericTransformer: ValueTransformer = {
  to: (value?: number | null) => value,
  from: (value?: string | null) =>
    value === null || value === undefined ? null : Number(value),
};
