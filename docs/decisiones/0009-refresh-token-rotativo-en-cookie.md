# 0009. Access token corto en memoria y refresh token rotativo en cookie

- **Estado:** Aceptada
- **Fecha:** 2026-12-06
- **Commit:** 1b6b241 (más "Mantener la sesión iniciada" en 90576c5)

## Contexto

El panel necesita sesiones que duren días sin pedir la contraseña todo el tiempo, pero un token de larga vida robado es peligroso. Además, guardar tokens en `localStorage` los deja al alcance de cualquier script inyectado en la página (XSS).

## Decisión

- **Access token:** JWT de **15 minutos**, guardado solo en memoria. Va en `Authorization: Bearer` y se valida por firma.
- **Refresh token:** aleatorio, de 7 días, en una cookie `httpOnly`, `sameSite=strict` y con `path=/api/auth`. La base guarda su SHA-256.
- **Rotación:** cada refresh token se usa **una sola vez**. Al usarlo se revoca y se emite otro. Si llega uno ya revocado, se asume robo y se cierran todas las sesiones del usuario.
- **"Mantener la sesión iniciada":** sin marcar, la cookie es de sesión (se borra al cerrar el navegador) y el servidor la da por vencida a las 12 h. La elección se guarda en el refresh token y se hereda al rotar.
- **Frontend:** el interceptor renueva el access token ante un 401 y reintenta la request.

## Alternativas descartadas

- **Un solo JWT largo:** si se roba, sirve por días y no se puede revocar.
- **Tokens en `localStorage`:** legibles por cualquier script de la página.
- **Sesiones de servidor con cookie:** también válidas, pero obligan a consultar la sesión en cada request y a manejar CSRF en toda la API. Con este esquema la cookie solo viaja a `/api/auth`.

## Consecuencias

- Al recargar la página el access token se pierde; se recupera con la cookie al entrar a `/admin`.
- Un script inyectado no puede leer la cookie, pero sí usarla desde la misma página. La defensa contra XSS sigue siendo necesaria (escape de Angular y, en producción, una Content-Security-Policy).
- Con solo el access token robado, el atacante tiene como máximo 15 minutos. [0011](0011-token-version.md) acorta eso a cero cuando se cierra la sesión.
