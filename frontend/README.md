# Frontend — Sitio público y panel

**Angular 22**, con componentes standalone, signals y sin zone.js, y **Tailwind CSS 4**. Tests con **Vitest**.

Cómo levantarlo: [README de la raíz](../README.md#puesta-en-marcha) · Cómo está diseñado: [docs/ARQUITECTURA.md](../docs/ARQUITECTURA.md)

## Rutas

| Ruta | Pantalla | Acceso |
| --- | --- | --- |
| `/` | Landing: datos del estudio y reserva en 3 pasos. | Pública |
| `/reserva/confirmar?token=…` | Confirmar una reserva desde el correo. | Pública |
| `/reserva/cancelar?token=…` | Cancelar una reserva desde el correo. | Pública |
| `/admin/login` | Login del panel. | Solo sin sesión |
| `/admin` | Dashboard. | Con sesión |
| `/admin/calendario`, `/alumnos`, `/servicios`, `/profesionales`, `/usuarios`, `/configuracion` | Pantallas del panel. | Con sesión y el permiso de cada una |

## Estructura de `src/app/`

| Carpeta | Qué hay |
| --- | --- |
| `core/auth/` | Sesión: servicio, interceptor (agrega el token y lo renueva ante un 401) y guards. |
| `core/estudio.ts` | **Datos del estudio** (nombre, dirección, teléfono, WhatsApp, horario). Hoy tienen marcadores `[Nombre]`: completarlos acá. |
| `core/formato.ts` | Precios, duraciones y fechas en la zona del estudio. |
| `features/landing/` | Landing y los pasos de la reserva. |
| `features/reserva/` | API pública, páginas de confirmar y cancelar, calendario `.ics`. |
| `features/admin/` | Pantallas del panel y su servicio de API. |
| `features/auth/` | Login. |
| `layout/shell.ts` | Menú lateral del panel. |

## Estilos

Los colores y tipografías del diseño están definidos como tokens en [`src/styles.css`](src/styles.css) y se usan como clases de Tailwind: `bg-acento`, `text-texto-2`, `border-borde`, `font-display`.

En el mismo archivo hay componentes reutilizables: `.campo`, `.btn-primario`, `.btn-panel`, `.tarjeta`, `.etiqueta-ok` y otros.

Para cambiar un color en todo el sitio, alcanza con cambiar el token.

## Tests

```bash
npx ng test --watch=false
```

Los tests de componentes montan cada pantalla con `HttpTestingController` y simulan las respuestas del backend, sin necesidad de un servidor.

## Desarrollo

`npm start` levanta el sitio en http://localhost:4200 y reenvía `/api` al backend en el puerto 3000 ([`proxy.conf.json`](proxy.conf.json)). El backend tiene que estar corriendo.
