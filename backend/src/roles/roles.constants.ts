export const ROLE_ADMIN = 'ADMIN';
export const ROLE_USER = 'USER';

/**
 * Catálogo de permisos del sistema. El seed los sincroniza con la base.
 * Agregá acá los permisos nuevos a medida que sumes módulos.
 */
export const PERMISSIONS = {
  USERS_READ: 'users.read',
  USERS_WRITE: 'users.write',
  ROLES_READ: 'roles.read',
  ROLES_WRITE: 'roles.write',
  SERVICIOS_READ: 'servicios.read',
  SERVICIOS_WRITE: 'servicios.write',
  PROFESIONALES_READ: 'profesionales.read',
  PROFESIONALES_WRITE: 'profesionales.write',
  CLASES_READ: 'clases.read',
  CLASES_WRITE: 'clases.write',
  RESERVAS_READ: 'reservas.read',
  RESERVAS_WRITE: 'reservas.write',
  CLIENTES_READ: 'clientes.read',
  CLIENTES_WRITE: 'clientes.write',
} as const;

export const DEFAULT_ROLES: Record<
  string,
  { description: string; permissions: string[] }
> = {
  [ROLE_ADMIN]: {
    description: 'Acceso total al sistema',
    permissions: Object.values(PERMISSIONS),
  },
  [ROLE_USER]: {
    description: 'Usuario registrado',
    permissions: [],
  },
};
