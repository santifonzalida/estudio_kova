import { SessionResponse, UserProfile } from './auth.models';

export const TEST_USER: UserProfile = {
  id: 'u1',
  email: 'ana@mail.com',
  nombre: 'Ana',
  apellido: 'Pérez',
  roles: ['USER'],
  permissions: ['users.read'],
  debeCambiarPassword: false,
};

export const session = (accessToken = 'token-1', user = TEST_USER): SessionResponse => ({
  accessToken,
  user,
});
