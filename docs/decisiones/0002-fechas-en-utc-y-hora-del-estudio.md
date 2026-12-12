# 0002. Guardar instantes en UTC y hablar en la hora del estudio

- **Estado:** Aceptada
- **Fecha:** 2026-12-10
- **Commit:** cc82209

## Contexto

Quien administra carga "lunes 18:00" y quien reserva lee "18:00": siempre en la hora del estudio (Argentina). Pero el servidor, la base y el navegador pueden estar en otras zonas horarias, y `Date` de JavaScript mezcla la hora local de la máquina en cuanto se lo descuida.

Además, una clase semanal "lunes 18:00" tiene que seguir siendo a las 18:00 aunque cambien las reglas de horario de verano.

## Decisión

- **En la base:** los instantes se guardan como `timestamptz` (UTC).
- **En la API y la interfaz:** las fechas viajan como `"YYYY-MM-DD"` y las horas como `"HH:mm"`, siempre en `STUDIO_TIMEZONE`.
- **Conversión:** solo en [`common/fecha.ts`](../../backend/src/common/fecha.ts) en el backend y [`core/formato.ts`](../../frontend/src/app/core/formato.ts) en el frontend, con `Intl` y sin librerías externas.
- **Series semanales:** guardan el día de la semana y la hora local, y cada clase se convierte a UTC al generarla.

## Alternativas descartadas

- **Guardar fecha y hora local sin zona:** se pierde el instante real, y comparar contra "ahora" queda ambiguo.
- **Usar la zona horaria del servidor:** depende de dónde se despliegue.
- **Librerías como date-fns-tz o Luxon:** `Intl` alcanza para lo que se necesita y evita una dependencia.

## Consecuencias

- La hora que se muestra no depende de dónde estén el servidor o quien mira.
- Todo cálculo de "qué día es" pasa por las funciones de conversión; usar `new Date().getDate()` directamente es un bug.
- Las respuestas de la API traen tanto el instante (`inicio`) como la fecha y hora locales (`fecha`, `hora`), para que el frontend no tenga que convertir.
