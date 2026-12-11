export interface UserProfile {
  id: string;
  email: string;
  nombre: string;
  apellido: string;
  roles: string[];
  permissions: string[];
}

export interface SessionResponse {
  accessToken: string;
  user: UserProfile;
}

export interface LoginRequest {
  email: string;
  password: string;
  /** "Mantener la sesión iniciada" (por defecto, sí). */
  recordar?: boolean;
}
