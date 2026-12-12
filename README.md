# Estudio Kova — Turnos de Estética & Pilates

Sistema de reservas para un estudio de estética y pilates:

- **Sitio público:** muestra el estudio y sus servicios. Cualquier persona reserva una clase sin crear cuenta y confirma su lugar desde un correo.
- **Panel de administración:** gestiona clases, profesionales, alumnos y reservas.

Qué hace el sistema y por qué: [docs/ESPECIFICACION.md](docs/ESPECIFICACION.md) · Cómo está construido: [docs/ARQUITECTURA.md](docs/ARQUITECTURA.md) · Por qué se decidió así: [docs/decisiones/](docs/decisiones/README.md) · Diseño: [docs/diseno/](docs/diseno/)

## Estructura

| Carpeta | Qué hay |
| --- | --- |
| [`backend/`](backend/) | API REST con NestJS, TypeORM y PostgreSQL. |
| [`frontend/`](frontend/) | Sitio público y panel con Angular y Tailwind. |
| [`docs/`](docs/) | Especificación, arquitectura, registro de decisiones y diseño. |
| [`.github/workflows/`](.github/workflows/) | CI: build y tests de ambos proyectos en cada push. |

## Requisitos

- **Node.js 24** (el mismo que usa el CI).
- **PostgreSQL 16 o superior.**

## Puesta en marcha

### 1. Bases de datos

Se usan dos bases: una para desarrollo y otra **solo para los tests de integración**, que la vacían en cada corrida.

```bash
createdb estudio_kova
createdb estudio_kova_test
```

### 2. Backend

```bash
cd backend
npm install
cp .env.example .env
```

Editá `.env`:

- **`DB_USERNAME` y `DB_PASSWORD`:** con los de tu Postgres.
- **`JWT_ACCESS_SECRET`:** un valor aleatorio, generado con `openssl rand -base64 48`.
- **`ADMIN_EMAIL` y `ADMIN_PASSWORD`:** el primer usuario administrador.

Las demás variables tienen valores por defecto razonables y están comentadas en el archivo.

```bash
npm run seed        # aplica las migraciones, crea roles, el admin y el catálogo inicial
npm run start:dev   # API en http://localhost:3000/api
```

El seed se puede correr las veces que haga falta: no duplica nada ni modifica un admin que ya existe.

### 3. Frontend

En otra terminal:

```bash
cd frontend
npm install
npm start           # http://localhost:4200
```

En desarrollo, el frontend reenvía `/api` al backend (ver [`proxy.conf.json`](frontend/proxy.conf.json)), así que no hace falta configurar CORS.

### 4. Probar

- **Sitio público:** http://localhost:4200
- **Panel:** http://localhost:4200/admin, con el `ADMIN_EMAIL` y `ADMIN_PASSWORD` del `.env`.

Para ver clases en el sitio público, primero creá desde el panel un profesional que dicte "Clase de Pilates" y después una clase en el calendario.

**Correos:** todavía no se envían. Los enlaces para confirmar y cancelar una reserva se escriben en la consola del backend; abrilos en el navegador para seguir el flujo.

## Comandos frecuentes

**Backend** (en `backend/`):

| Comando | Para qué |
| --- | --- |
| `npm run start:dev` | API con recarga automática. |
| `npm test` | Tests unitarios. |
| `npm run test:int` | Tests de integración contra `estudio_kova_test` (necesita Postgres). |
| `npm run lint` | ESLint (corrige lo que puede). |
| `npm run seed` | Roles, admin y catálogo inicial. |
| `npm run migration:generate -- src/database/migrations/Nombre` | Genera una migración a partir de los cambios en las entidades. |
| `npm run migration:run` / `migration:revert` | Aplica / deshace migraciones a mano. |

**Frontend** (en `frontend/`):

| Comando | Para qué |
| --- | --- |
| `npm start` | Servidor de desarrollo en el puerto 4200. |
| `npx ng test --watch=false` | Tests (Vitest). |
| `npm run build` | Build de producción en `dist/`. |

## Integración continua

En cada push a GitHub, [el workflow de CI](.github/workflows/ci.yml) compila los dos proyectos y corre sus tests. El backend corre también los tests de integración contra un Postgres levantado en el propio CI.

## Convenciones

- **Idioma:** el dominio (entidades, servicios, componentes, mensajes) está en español; los nombres técnicos del framework quedan en inglés.
- **Base de datos:** todo cambio de esquema va con su migración, nunca con `synchronize`. Ver [Arquitectura › Base de datos](docs/ARQUITECTURA.md#base-de-datos).
- **Commits:** en español y en infinitivo, por ejemplo "Agregar panel de administración".
