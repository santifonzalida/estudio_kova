export const ROLE_ADMIN = 'ADMIN';
export const ROLE_PILATES = 'PILATES';
export const ROLE_TURNOS = 'TURNOS';
export const ROLE_USER = 'USER';

/** Lo que se elige al crear un usuario del panel: cada área es un rol. */
export const AREAS = [ROLE_ADMIN, ROLE_PILATES, ROLE_TURNOS] as const;
export type Area = (typeof AREAS)[number];

/**
 * Catálogo de permisos del sistema. Se sincronizan con la base al iniciar.
 * Agregá acá los permisos nuevos a medida que sumes módulos.
 */
export const PERMISSIONS = {
  USERS_READ: 'users.read',
  USERS_WRITE: 'users.write',
  ROLES_READ: 'roles.read',
  ROLES_WRITE: 'roles.write',
  CONFIGURACION_READ: 'configuracion.read',
  SERVICIOS_READ: 'servicios.read',
  SERVICIOS_WRITE: 'servicios.write',
  PROFESIONALES_READ: 'profesionales.read',
  PROFESIONALES_WRITE: 'profesionales.write',
  /** Área Pilates: clases y sus reservas. */
  CLASES_READ: 'clases.read',
  CLASES_WRITE: 'clases.write',
  /** Área Turnos: agenda y turnos. */
  TURNOS_READ: 'turnos.read',
  TURNOS_WRITE: 'turnos.write',
  CLIENTES_READ: 'clientes.read',
  CLIENTES_WRITE: 'clientes.write',
} as const;

/** Lo que necesita cualquier área: la lista de clientes y los datos para los formularios. */
const COMUNES = [
  PERMISSIONS.CLIENTES_READ,
  PERMISSIONS.CLIENTES_WRITE,
  PERMISSIONS.SERVICIOS_READ,
  PERMISSIONS.PROFESIONALES_READ,
];

export const DEFAULT_ROLES: Record<
  string,
  { description: string; permissions: string[] }
> = {
  [ROLE_ADMIN]: {
    description: 'Administración: todo el panel',
    permissions: Object.values(PERMISSIONS),
  },
  [ROLE_PILATES]: {
    description: 'Área Pilates: clases y clientes',
    permissions: [
      PERMISSIONS.CLASES_READ,
      PERMISSIONS.CLASES_WRITE,
      ...COMUNES,
    ],
  },
  [ROLE_TURNOS]: {
    description: 'Área Turnos: agenda y clientes',
    permissions: [
      PERMISSIONS.TURNOS_READ,
      PERMISSIONS.TURNOS_WRITE,
      ...COMUNES,
    ],
  },
  [ROLE_USER]: {
    description: 'Usuario registrado',
    permissions: [],
  },
};
