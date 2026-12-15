# 0012. Desactivar servicios sin cancelar sus clases

- **Estado:** Aceptada
- **Fecha:** 2026-12-15
- **Commit:** el que agrega este archivo

## Contexto

El estudio puede dejar de ofrecer un servicio que todavía tiene clases programadas, con personas anotadas. Además, sus series semanales siguen generando clases todos los días.

## Decisión

Un servicio no se borra: se **desactiva**. Al hacerlo:

- las clases ya creadas y sus reservas **se mantienen**, y las reservas pendientes se pueden seguir confirmando;
- no se pueden crear clases nuevas, y las series semanales dejan de generarlas;
- el servicio sale del sitio y no admite reservas nuevas.

Antes de desactivarlo, el panel avisa cuántas clases, reservas y series tiene. Los números salen de `GET /admin/servicios/:id/impacto`.

## Alternativas descartadas

- **Cancelar todo automáticamente:** un clic en un interruptor enviaría avisos a todas las personas anotadas. Cancelar queda como una acción aparte, clase por clase.
- **Impedirlo mientras haya clases futuras:** las series generan clases continuamente, así que casi nunca se podría.
- **Borrar el servicio:** se perdería el historial de reservas.

## Consecuencias

- Si no se van a dar las clases que quedan, hay que cancelarlas a mano desde el calendario.
- La serie no se modifica. Si el servicio se reactiva, vuelve a generar clases desde ese día, en la siguiente corrida del cron.
