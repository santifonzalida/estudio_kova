import { User } from '../users/entities/user.entity';

/** Contenido del access token (JWT). */
export interface JwtPayload {
  sub: string;
  email: string;
  roles: string[];
  permissions: string[];
  /** tokenVersion del usuario al emitir el token. */
  ver: number;
}

/** Usuario autenticado disponible en req.user (ver @CurrentUser). */
export interface AuthUser {
  id: string;
  email: string;
  roles: string[];
  permissions: string[];
}

/** Datos del usuario que se devuelven al frontend. */
export interface UserProfile {
  id: string;
  email: string;
  nombre: string;
  apellido: string;
  roles: string[];
  permissions: string[];
  /** El panel le pide una contraseña nueva antes de seguir. */
  debeCambiarPassword: boolean;
}

export interface Session {
  accessToken: string;
  refreshToken: string;
  refreshExpiresAt: Date;
  /** false: la cookie es de sesión (se borra al cerrar el navegador). */
  persistente: boolean;
  user: UserProfile;
}

export function toUserProfile(user: User): UserProfile {
  const roles = user.roles ?? [];
  return {
    id: user.id,
    email: user.email,
    nombre: user.nombre,
    apellido: user.apellido,
    debeCambiarPassword: user.debeCambiarPassword,
    roles: roles.map((r) => r.name),
    permissions: [
      ...new Set(
        roles.flatMap((r) => (r.permissions ?? []).map((p) => p.name)),
      ),
    ],
  };
}
