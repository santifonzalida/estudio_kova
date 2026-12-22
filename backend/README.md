# Backend — API

API REST con **NestJS 10**, **TypeORM** y **PostgreSQL**. Todas las rutas cuelgan de `/api`.

Cómo levantarla: [README de la raíz](../README.md#puesta-en-marcha) · Cómo está diseñada: [docs/ARQUITECTURA.md](../docs/ARQUITECTURA.md)

## Estructura de `src/`

| Módulo | Qué hace | Rutas |
| --- | --- | --- |
| `auth/` | Login, refresh token rotativo, logout, cambio de contraseña y guards globales. | `/auth/*` |
| `users/`, `roles/` | Usuarios del panel, su área (rol) y los permisos de cada una. | `/admin/usuarios` |
| `catalogo/` | Categorías y servicios; los datos de la clase de Pilates y sus planes mensuales. | `/public/categorias`, `/admin/categorias`, `/admin/servicios`, `/admin/pilates/clase`, `/admin/pilates/planes` |
| `profesionales/` | Profesionales y qué servicios realizan. | `/public/profesionales`, `/admin/profesionales` |
| `clases/` | Clases sueltas y series semanales; cron que genera las próximas semanas. | `/public/clases`, `/admin/clases` |
| `agenda/` | Turnos: horarios de cada profesional, bloqueos y cálculo de horarios libres. | `/public/turnos`, `/admin/turnos/disponibles`, `/admin/profesionales/:id/horarios`, `/admin/bloqueos` |
| `reservas/` | Reservar, confirmar y cancelar; cron que vence las pendientes. | `/public/reservas/*`, `/admin/reservas/*` |
| `clientes/` | Personas que reservan, de clases y de turnos. | `/admin/clientes` |
| `alumnos/` | Alumnos de Pilates: plan, horarios fijos y sus reservas fijas; editar una serie completa; cuotas mensuales y pagos, con un cron que crea las del mes. | `/admin/pilates/horarios`, `/admin/pilates/alumnos`, `/admin/pilates/series/:id`, `/admin/pilates/alumnos/:id/cuotas`, `/admin/pilates/cuotas/:id/pago` |
| `dashboard/` | Resúmenes de Pilates y de Turnos, y la agenda del día. | `/admin/dashboard/pilates`, `/admin/dashboard/turnos`, `/admin/agenda` |
| `common/` | Fechas en la zona del estudio, tokens y utilidades. | — |
| `database/` | Conexión, migraciones y seed. | — |

**Convención de rutas:**
- `/api/public/*` no requiere sesión. Los endpoints que reciben datos personales o tokens tienen un límite de 10 requests por minuto por IP.
- `/api/admin/*` requiere sesión y el permiso correspondiente (`@RequirePermissions`).

## Variables de entorno

Todas están documentadas en [`.env.example`](.env.example). Las que conviene conocer:

| Variable | Para qué |
| --- | --- |
| `DB_*` | Conexión a Postgres. |
| `DB_MIGRATIONS_RUN` | Si es `true`, aplica las migraciones pendientes al iniciar. |
| `JWT_ACCESS_SECRET` | Firma de los access tokens. **Obligatoria** y distinta en cada entorno. |
| `COOKIE_SECURE`, `TRUST_PROXY` | En producción, `true` (HTTPS y proxy inverso). |
| `STUDIO_TIMEZONE` | Zona horaria del estudio; con ella se interpretan las fechas y horas que se cargan. |
| `APP_URL` | URL pública del frontend, para armar los enlaces de los correos. |
| `RESERVA_VENCE_HORAS_ANTES`, `RESERVA_PLAZO_CORTO_MIN`, `CANCELACION_HORAS_ANTES` | Plazos de las reglas de reserva. |
| `TURNOS_DIAS_ADELANTE` | Hasta cuántos días adelante se puede reservar un turno. |

## Tests

```bash
npm test            # unitarios (*.spec.ts junto al código)
npm run test:int    # integración (test/*.int-spec.ts)
```

Los tests de integración:
- levantan la app completa contra `estudio_kova_test`, o contra `TEST_DB_NAME` si está definida;
- aplican las migraciones y vacían las tablas entre tests;
- **se niegan a correr si el nombre de la base no termina en `_test`**, para no borrar datos reales.

Cubren lo que un mock no puede probar: concurrencia (cinco reservas simultáneas por el último lugar), restricciones de la base y el flujo HTTP real de autenticación.

## Migraciones

El esquema se maneja **solo con migraciones**; `synchronize` está desactivado. Al cambiar una entidad:

```bash
npm run migration:generate -- src/database/migrations/NombreDescriptivo
```

Revisá el SQL generado y commitealo junto con el cambio. Una migración que ya se aplicó en otro entorno no se edita: si algo quedó mal, se corrige con una migración nueva.

## Correos

Por ahora, `Notificador` se implementa con `LogNotificador`, que escribe en la consola los enlaces de confirmar y cancelar. Para enviar correos reales hay que crear otra implementación de `Notificador` y registrarla en `reservas.module.ts`.
