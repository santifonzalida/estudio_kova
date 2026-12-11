import { EstadoCliente } from '../admin.models';

export const ETIQUETA_ESTADO_ALUMNO: Record<EstadoCliente, { texto: string; clase: string }> = {
  ACTIVO: { texto: 'Activo', clase: 'etiqueta-ok' },
  INVITADO: { texto: 'Invitado', clase: 'etiqueta-pendiente' },
  INACTIVO: { texto: 'Inactivo', clase: 'etiqueta-neutra' },
};
