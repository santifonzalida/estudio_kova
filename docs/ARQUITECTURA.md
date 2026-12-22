# Arquitectura

Cómo está construido el sistema y por qué. Qué hace cada pantalla y cada regla de negocio está en [ESPECIFICACION.md](ESPECIFICACION.md); cómo levantarlo, en el [README](../README.md).

Cada decisión importante tiene su registro con las alternativas que se descartaron, en [decisiones/](decisiones/README.md).

## Vista general

```mermaid
flowchart LR
  persona["Alumno<br/>(sin cuenta)"] --> front
  admin["Administrador"] --> front
  front["Frontend Angular<br/>sitio público + panel"] -- "/api (JSON)" --> api["Backend NestJS"]
  api --> db[("PostgreSQL")]
  api -. "enlaces confirmar / cancelar" .-> correo["Notificador<br/>(hoy: log)"]
  correo -.-> persona
```

- **Un solo dominio.** El frontend y la API se sirven desde el mismo origen. En desarrollo, el proxy de Angular reenvía `/api` al backend. Eso permite que la cookie de sesión sea `sameSite: strict` y evita configurar CORS.
- **Dos públicos:**
  - las rutas `/api/public/*` atienden a quien reserva, sin login;
  - las rutas `/api/admin/*` atienden al panel, con login y permisos.
- **El backend es la única fuente de verdad.** Las reglas (cupo, plazos, permisos) se validan ahí. El frontend repite algunas solo para guiar a quien lo usa.

## Modelo de datos

```mermaid
erDiagram
  categorias ||--o{ servicios : agrupa
  servicios }o--o{ profesionales : "realiza (profesional_servicios)"
  servicios ||--o{ clases : ""
  profesionales ||--o{ clases : dicta
  series_clase ||--o{ clases : genera
  clases |o--o{ reservas : ""
  clientes ||--o{ inscripciones : ""
  planes_pilates ||--o{ inscripciones : ""
  inscripciones }o--o{ series_clase : "horarios fijos (inscripcion_series)"
  inscripciones |o--o{ reservas : "reservas fijas"
  inscripciones ||--o{ cuotas : "una por mes"
  profesionales ||--o{ horarios_profesional : atiende
  profesionales |o--o{ bloqueos : ""
  clientes ||--o{ reservas : hace
  users }o--o{ roles : ""
  roles }o--o{ permissions : ""
  users ||--o{ refresh_tokens : ""
```

- **`servicios.tipo`:** `CLASE` (Pilates: horario fijo y cupo para varias personas) o `TURNO` (estética: una persona con una profesional). En el sitio, el paso 2 de la reserva cambia según el tipo. Se puede corregir al editar el servicio si no tiene clases ni reservas por venir; al hacerlo, sus series semanales se desactivan.
- **`categorias.permite_clases`:** solo Pilates. En las demás categorías, los servicios son siempre de tipo `TURNO`. Pilates tiene un único servicio `CLASE`, "Clase de Pilates", que crea la migración `ClaseDePilates`; ver [0015](decisiones/0015-una-sola-clase-de-pilates.md).
- **`servicios`:** el nombre no se repite dentro de una categoría, sin distinguir mayúsculas. No se borran: se desactivan, y sus clases y reservas se mantienen ([0012](decisiones/0012-desactivar-servicios-sin-cancelar.md)).
- **`planes_pilates`:** los planes mensuales de Pilates (1, 2 y 3 clases por semana) con su cuota en efectivo y por transferencia. Son fijos, los crea la migración `PlanesPilates`: desde el panel solo cambian los precios. El sitio muestra los que tienen precio en el detalle de la clase de Pilates.
- **`inscripciones`:** un alumno de Pilates con su plan, desde cuándo y, si se dio de baja, hasta cuándo, y sus horarios fijos (`inscripcion_series`). Mientras está vigente tiene una reserva confirmada en cada clase de esos horarios, con `reservas.inscripcion_id`; la tarea diaria las crea junto con las clases nuevas ([0016](decisiones/0016-alumnos-con-horario-fijo.md)). Solo una inscripción abierta por persona.
- **`cuotas`:** una por alumno y por mes, con el plan y los precios del momento en que se creó (el primer mes, proporcional a las clases que le quedan) y su pago. El estado (pagada, pendiente o vencida) se calcula ([0018](decisiones/0018-cuotas-mensuales.md)).
- **`series_clase`:** una clase que se repite todas las semanas, con su día, hora y vigencia. No se reserva directamente: genera filas en `clases`, que es lo que se reserva. Al editarla se cambian también sus clases que vienen ([0017](decisiones/0017-editar-series-completas.md)).
- **`horarios_profesional` y `bloqueos`:** cuándo atiende turnos cada profesional y los períodos en que no (un bloqueo sin profesional vale para todo el estudio). No condicionan las clases.
- **`clientes`:** personas que reservan; se identifican por su correo y no tienen contraseña. En el panel figuran como "Alumnos", con un estado que **se calcula** y no se guarda:
  - **Inactivo:** se lo dio de baja;
  - **Activo:** confirmó alguna reserva;
  - **Invitado:** todavía no confirmó ninguna.
- **`users`:** solo los administradores del panel. No tienen relación con `clientes`.
- **`reservas`:** guardan una copia de `inicio`, `fin`, `servicio_id` y `profesional_id`. Así el historial no cambia aunque después se edite la clase.

## Backend

### Módulos

Un módulo de Nest por área del dominio (`catalogo`, `profesionales`, `clases`, `agenda`, `reservas`, `clientes`, `dashboard`), más `auth`, `users` y `roles`. El panel se divide en las áreas Pilates y Turnos: cada usuario tiene un rol (`ADMIN`, `PILATES` o `TURNOS`) y los permisos de cada rol están en `roles.constants.ts`; ver [0014](decisiones/0014-areas-del-panel.md). Cada módulo tiene un servicio con la lógica y controladores separados para las rutas públicas y las de admin. La lista completa está en el [README del backend](../backend/README.md#estructura-de-src).

### Pipeline de cada request

1. **`ThrottlerGuard`:** limita a 100 requests por minuto por IP. Los endpoints públicos de reservas bajan a 10.
2. **`JwtAuthGuard`:** exige un access token válido, salvo en las rutas marcadas con `@Public()`.
3. **`AuthorizationGuard`:** comprueba `@Roles(...)` y `@RequirePermissions(...)`.
4. **`ValidationPipe`:** valida y transforma el cuerpo y los parámetros según los DTO (`class-validator`) y rechaza propiedades desconocidas.
5. **`ClassSerializerInterceptor`:** quita de las respuestas los campos marcados con `@Exclude()`, como el hash de la contraseña o `tokenVersion`.

Los tres guards son globales: una ruta nueva nace protegida, y abrirla requiere marcarla a propósito con `@Public()`.

### Base de datos

- **Solo migraciones** (`src/database/migrations/`); `synchronize` está apagado. Cada cambio de esquema queda en el historial, se puede revisar antes de aplicarlo y se puede revertir. `synchronize` puede borrar columnas con datos, por ejemplo al renombrar un campo.
- Con `DB_MIGRATIONS_RUN=true`, la app aplica las migraciones pendientes al iniciar.
- El seed (`npm run seed`) es idempotente: sincroniza roles y permisos, crea el primer admin si no existe y carga el catálogo inicial.

### Fechas y zona horaria

- **En la base:** todo instante se guarda como `timestamptz`, en UTC.
- **En la interfaz:** quien usa el sistema piensa en la hora del estudio. Las fechas viajan como texto `"YYYY-MM-DD"` y las horas como `"HH:mm"`, y se interpretan en `STUDIO_TIMEZONE` (por defecto, `America/Argentina/Buenos_Aires`).
- **Conversión:** la hacen las funciones de [`common/fecha.ts`](../backend/src/common/fecha.ts) con `Intl`, sin librerías externas. "Lunes 18:00" sigue siendo 18:00 aunque el servidor corra en otra zona horaria.

### Clases y series semanales

- **Repetir todas las semanas:** crea una `serie_clase` y genera sus clases para las próximas `CLASES_HORIZONTE_SEMANAS` semanas (8 por defecto).
- **Generación continua:** un cron diario (03:00) y el arranque de la app extienden las series hacia adelante. Un índice único `(serie_id, inicio)` evita duplicados si el proceso corre dos veces. Las series de un servicio inactivo no generan clases.
- **Superposiciones:** antes de crear o mover clases se verifica que la profesional no tenga otra clase ni un turno a la misma hora. Si una clase de la serie choca, no se crea ninguna.
- **Editar una clase con reservas:** se puede cambiar el cupo (nunca por debajo de los lugares ocupados), la sala o la profesional, pero no el día ni el horario. Para eso hay que cancelarla y crear otra, y el sistema avisa a quienes reservaron.

### Turnos

Un turno es una reserva sin clase. Los horarios libres se calculan en cada consulta ([`agenda/horarios.util.ts`](../backend/src/agenda/horarios.util.ts)) a partir de las franjas de cada profesional, menos sus bloqueos, clases y turnos vigentes. Al reservar se bloquea la agenda de la profesional y se recalcula: dos personas no pueden quedarse con el mismo horario, ni una clase pisar un turno. El detalle está en la decisión [0013](decisiones/0013-agenda-de-turnos.md).

Desde el panel se puede dar un turno fuera del horario de atención y sin anticipación mínima, pero nunca sobre otro turno, una clase o un bloqueo; queda confirmado. Cambiar los horarios o agregar un bloqueo no cancela lo ya reservado: el panel avisa cuántos turnos y clases hay en ese período.

### Reservas

```mermaid
stateDiagram-v2
  [*] --> PENDIENTE: reserva web
  [*] --> CONFIRMADA: admin agrega alumno
  PENDIENTE --> CONFIRMADA: enlace del correo / admin
  PENDIENTE --> VENCIDA: no confirmó a tiempo (cron)
  PENDIENTE --> CANCELADA: alumno / admin
  CONFIRMADA --> CANCELADA: alumno (hasta 3 h antes) / admin
```

**Cupo y concurrencia.** Al reservar, la fila de la clase se bloquea con `SELECT … FOR UPDATE` hasta que termina la transacción. Si dos personas piden el último lugar al mismo tiempo, se atienden de a una y la segunda recibe "La clase está completa". Lo prueba un test de integración con cinco reservas simultáneas.

**Qué ocupa lugar:** las reservas confirmadas y las pendientes que todavía no vencieron. Las pendientes retienen el lugar mientras la persona confirma.

**Vencimiento** ([`reservas/reglas.ts`](../backend/src/reservas/reglas.ts)):
- Una reserva pendiente vence `RESERVA_VENCE_HORAS_ANTES` antes de la clase (12 h).
- Si se reserva con menos anticipación, hay `RESERVA_PLAZO_CORTO_MIN` para confirmar (60 min), sin pasar del inicio de la clase.
- Un cron marca cada minuto las vencidas. Igualmente, el conteo de cupo compara contra `vence_en` y no depende de que el cron haya corrido.

**Duplicados:** un índice único parcial impide que el mismo cliente tenga dos reservas activas en la misma clase.

**Enlaces del correo:**
- Cada reserva tiene un token de confirmación y otro de cancelación: 32 bytes aleatorios, de los que la base guarda solo el SHA-256. Si alguien obtiene una copia de la base, no puede usarlos.
- El enlace abre una **página del frontend**, que recién ahí hace un `POST` a la API. Los antivirus de correo abren los enlaces con `GET` para revisarlos; si la API confirmara por `GET`, las reservas se confirmarían solas.
- La página de cancelar, además, espera a que la persona toque el botón.
- "Reenviar correo" genera tokens nuevos, y los anteriores dejan de servir.

**Datos de un cliente que ya existe:** si alguien reserva con un correo ya registrado, **no** se pisan su nombre ni su teléfono, porque cualquiera podría escribir un correo ajeno.

**Notificaciones:** la lógica depende de la clase abstracta `Notificador`. Hoy se usa `LogNotificador`, que escribe los enlaces en la consola. Enviar correos reales es agregar otra implementación sin tocar el resto, y los tests usan un `NotificadorFalso`.

### Autenticación del panel

```mermaid
sequenceDiagram
  participant F as Frontend
  participant A as API
  F->>A: POST /auth/login (email, contraseña)
  A-->>F: access token (JSON) + refresh token (cookie httpOnly)
  F->>A: GET /admin/... con Authorization: Bearer
  A-->>F: 401 (access vencido)
  F->>A: POST /auth/refresh (cookie)
  A-->>F: access nuevo + refresh nuevo (el anterior queda revocado)
  F->>A: reintenta la request original
```

| | Access token | Refresh token |
| --- | --- | --- |
| Formato | JWT firmado, con el usuario, sus permisos y `ver` | 48 bytes aleatorios; la base guarda su SHA-256 |
| Duración | 15 min | 7 días, o 12 h sin "Mantener la sesión iniciada" |
| En el navegador | En memoria (un signal) | Cookie `httpOnly`, `sameSite=strict`, `path=/api/auth` |

- **Rotación:** cada refresh token se usa una sola vez. Si llega uno ya usado, se asume que lo robaron y se cierran todas las sesiones del usuario.
- **`tokenVersion`:** cada usuario tiene una versión que viaja en el access token y se compara contra la base en cada request. El logout, la detección de robo o la baja del usuario la incrementan, y los access tokens anteriores dejan de valer **al instante**, sin esperar los 15 minutos. Cuesta una consulta por clave primaria en cada request.
- **Permisos:** los guards del frontend solo ocultan lo que no corresponde; la protección real está en el backend.

## Frontend

- **Angular sin zone.js:** el estado vive en **signals**. Cada pantalla carga sus datos al crearse y los guarda en signals; no hay un store global.
- **Carga diferida:** la landing, las páginas del correo, el login y cada pantalla del panel se descargan recién cuando se visitan. El sitio público no descarga el código del panel.
- **Sesión perezosa:** el sitio público no consulta la sesión. Recién al entrar a `/admin`, el guard llama a `ensureSession()`, que intenta recuperarla con la cookie.
- **Interceptor HTTP:** agrega el token a cada request. Ante un 401, renueva el token una sola vez aunque fallen varias requests a la vez, y las reintenta. Si la renovación falla, lleva al login.
- **Errores:** [`features/reserva/errores.ts`](../frontend/src/app/features/reserva/errores.ts) traduce las respuestas de la API a mensajes para mostrar en pantalla. Si el backend manda un mensaje propio ("La clase está completa"), se muestra ese.
- **Fechas:** [`core/formato.ts`](../frontend/src/app/core/formato.ts) formatea siempre en la zona del estudio, independientemente de dónde esté quien mira.
- **Diseño:** los tokens de color y tipografía del diseño están en `styles.css` como tema de Tailwind. Las pantallas siguen los mockups de [`docs/diseno/`](diseno/).
- **Accesibilidad:** etiquetas reales en cada campo, áreas táctiles de al menos 44 px, `aria-*` en pestañas, interruptores y diálogos (el foco va al diálogo y Escape lo cierra) y textos para lectores de pantalla en los íconos.

## Tests

| Nivel | Dónde | Qué cubren |
| --- | --- | --- |
| Unitarios (back) | `backend/src/**/*.spec.ts` | Reglas puras (vencimiento, series, fechas), auth, guards. |
| Integración (back) | `backend/test/*.int-spec.ts` | Contra Postgres real: concurrencia del cupo, índices, flujo de reservas, alumnos, resúmenes y agenda, catálogo, turnos, áreas y usuarios, e invalidación de tokens por HTTP. |
| Componentes (front) | `frontend/src/**/*.spec.ts` | Cada pantalla con la API simulada: flujos completos de reserva, panel, errores. |

El CI corre los tres niveles en cada push.

## Pendientes técnicos

- **Correos reales:** una implementación de `Notificador`, por ejemplo con SMTP o un proveedor transaccional.
- **Series:** editar o terminar una serie completa; hoy se edita o cancela de a una clase.
- **Configuración editable:** los datos del estudio y los plazos se cambian hoy en el código o el `.env`.
- **Recuperar la contraseña:** por correo, cuando haya correos reales. Al cambiarla, cerrar las sesiones como hace `UsuariosAdminService`.
- **Producción:** `COOKIE_SECURE=true`, `TRUST_PROXY`, un secreto JWT propio, una Content-Security-Policy y backups de la base.
