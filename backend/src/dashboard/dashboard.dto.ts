import { Matches } from 'class-validator';
import { FECHA_REGEX } from '../common/fecha';

export class AgendaDiaQuery {
  @Matches(FECHA_REGEX, { message: 'fecha debe tener formato YYYY-MM-DD' })
  fecha: string;
}
