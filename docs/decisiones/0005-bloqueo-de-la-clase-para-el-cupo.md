# 0005. Bloquear la clase al reservar para respetar el cupo

- **Estado:** Aceptada
- **Fecha:** 2026-12-10
- **Commit:** 5d4ec21

## Contexto

Reservar consiste en contar los lugares ocupados y, si queda alguno, insertar la reserva. Si dos personas piden el último lugar al mismo tiempo, las dos pueden contar "queda 1" antes de que cualquiera inserte, y la clase queda con más gente que cupo.

## Decisión

Toda reserva se hace dentro de una transacción que primero bloquea la fila de la clase con `SELECT … FOR UPDATE` (`pessimistic_write`). Las reservas para una misma clase se atienden de a una; la segunda espera, cuenta de nuevo y recibe "La clase está completa".

El mismo bloqueo se usa al editar una clase (cambiar el cupo) y al cancelarla.

## Alternativas descartadas

- **Un contador de ocupados en la clase con `CHECK`:** hay que mantenerlo sincronizado con los cambios de estado de las reservas, incluido el vencimiento automático.
- **Aislamiento `SERIALIZABLE`:** funciona, pero obliga a reintentar las transacciones que fallan, y se agrega complejidad en toda la app.
- **Confiar en que no pase:** con pocas clases y mucha demanda (como al abrir los horarios de la semana) pasa.

## Consecuencias

- El cupo se respeta siempre. Lo prueba un test de integración con cinco reservas simultáneas para un solo lugar.
- Reservas para clases distintas no se bloquean entre sí; solo esperan las de la misma clase, y por milisegundos.
