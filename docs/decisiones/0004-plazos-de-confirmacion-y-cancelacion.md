# 0004. Plazos para confirmar y cancelar

- **Estado:** Aceptada
- **Fecha:** 2026-12-10
- **Commit:** 5d4ec21

## Contexto

Una reserva pendiente retiene el lugar. Si nadie la confirma, el estudio tiene que poder recuperarlo con tiempo para que otra persona lo tome. Pero alguien que reserva a último momento también necesita tiempo para abrir el correo.

Por otro lado, si alguien cancela a minutos de la clase, el lugar ya no se puede volver a ocupar.

## Decisión

- **Vencimiento normal:** una reserva pendiente vence **12 h antes** de la clase (`RESERVA_VENCE_HORAS_ANTES`).
- **Reserva de último momento:** si se reserva cuando faltan menos de 12 h, hay **60 minutos** para confirmar (`RESERVA_PLAZO_CORTO_MIN`), sin pasar del inicio de la clase.
- **Cancelación:** la persona puede cancelar por su cuenta hasta **3 h antes** (`CANCELACION_HORAS_ANTES`). Después tiene que hablar con el estudio. El administrador puede cancelar sin ese límite.
- **Estados:** solo cuatro por ahora: `PENDIENTE`, `CONFIRMADA`, `VENCIDA` y `CANCELADA`.

La lógica está en una función pura, [`reservas/reglas.ts`](../../backend/src/reservas/reglas.ts), con sus tests.

## Alternativas descartadas

- **Un plazo fijo desde la reserva** (por ejemplo, 24 h para confirmar): no funciona para clases cercanas.
- **Sin vencimiento:** los lugares quedarían retenidos por correos que nadie abre.

## Consecuencias

- Los tres plazos se configuran por variables de entorno sin tocar código.
- Un cron marca las vencidas cada minuto, pero el conteo de cupo compara directamente contra `vence_en`. Así una pendiente vencida no ocupa lugar aunque el cron todavía no haya corrido.
