import { INestApplication } from '@nestjs/common';
import * as request from 'supertest';
import { DataSource } from 'typeorm';
import { User } from '../src/users/entities/user.entity';
import { UsersService } from '../src/users/users.service';
import { crearAppDePrueba } from './setup-int';

const EMAIL = 'token-version@test.com';
const PASSWORD = 'clave-de-prueba-123';

describe('Invalidación de access tokens (integración HTTP)', () => {
  let app: INestApplication;
  let ds: DataSource;
  let users: UsersService;

  const http = () => request(app.getHttpServer());

  async function login() {
    const res = await http()
      .post('/api/auth/login')
      .send({ email: EMAIL, password: PASSWORD })
      .expect(200);
    const cookie = ([] as string[])
      .concat(res.headers['set-cookie'] ?? [])[0]!
      .split(';')[0]!;
    return { access: res.body.accessToken as string, cookie };
  }

  const me = (access: string) =>
    http().get('/api/auth/me').set('Authorization', `Bearer ${access}`);

  beforeAll(async () => {
    ({ app, ds } = await crearAppDePrueba());
    users = app.get(UsersService);
  });

  afterAll(async () => {
    await ds?.getRepository(User).delete({ email: EMAIL });
    await app?.close();
  });

  beforeEach(async () => {
    await ds.getRepository(User).delete({ email: EMAIL });
    await users.create(
      { email: EMAIL, password: PASSWORD, nombre: 'Ana', apellido: 'Prueba' },
      [],
    );
  });

  it('después del logout, el access token deja de servir al instante', async () => {
    const { access, cookie } = await login();
    await me(access).expect(200);

    await http().post('/api/auth/logout').set('Cookie', cookie).expect(204);

    await me(access).expect(401);
  });

  it('otra sesión del mismo usuario se recupera con su refresh token', async () => {
    const a = await login();
    const b = await login();

    await http().post('/api/auth/logout').set('Cookie', a.cookie).expect(204);

    await me(b.access).expect(401);
    const renovado = await http()
      .post('/api/auth/refresh')
      .set('Cookie', b.cookie)
      .expect(200);
    await me(renovado.body.accessToken).expect(200);
  });

  it('al reusar un refresh token, se cierran todas las sesiones al instante', async () => {
    const { access, cookie } = await login();
    await http().post('/api/auth/refresh').set('Cookie', cookie).expect(200);

    // Alguien usa la copia vieja de la cookie: se detecta el robo.
    await http().post('/api/auth/refresh').set('Cookie', cookie).expect(401);

    await me(access).expect(401);
  });

  it('desactivar al usuario corta su access token', async () => {
    const { access } = await login();
    await ds.getRepository(User).update({ email: EMAIL }, { activo: false });
    await me(access).expect(401);
  });
});
