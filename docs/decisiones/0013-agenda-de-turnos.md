# 0013. Calcular los horarios de turnos y bloquear la agenda al reservar

- **Estado:** Aceptada
- **Fecha:** 2026-12-15
- **Commit:** el que agrega este archivo

## Contexto

Un turno no tiene un horario creado de antemano, como una clase: puede empezar en cualquier momento libre de la profesional. Ese tiempo libre depende de sus horarios de atención, los bloqueos (vacaciones, feriados), sus clases, los otros turnos y la duración de cada servicio.

## Decisión

Los horarios libres **se calculan en cada consulta** y no se guardan. Un turno es una `reserva` sin clase.

Al reservar se bloquea la fila de la profesional (`FOR NO KEY UPDATE`) y recién entonces se recalcula si el horario sigue libre. Crear o mover una clase toma el mismo bloqueo. Con "Sin preferencia" se bloquean todas las candidatas, en orden de id para evitar esperas cruzadas, y atiende quien tenga menos turnos ese día.

Reglas acordadas:

- se ofrece un horario cada 30 minutos desde el inicio de cada franja;
- se puede reservar hasta 30 días adelante (`TURNOS_DIAS_ADELANTE`);
- el margen después del turno (0 min por defecto) y la anticipación mínima (2 h por defecto) se configuran **en cada servicio**;
- los plazos para confirmar y cancelar son los mismos que en las clases ([0004](0004-plazos-de-confirmacion-y-cancelacion.md)).

## Alternativas descartadas

- **Generar los horarios como filas, igual que las clases ([0008](0008-series-semanales-materializadas.md)):** habría que regenerarlos con cada cambio de horario, bloqueo o duración, y un turno de 90 minutos ocupa varios.
- **Una restricción de exclusión de Postgres:** no cubre el cruce entre clases y turnos, que están en tablas distintas, ni las pendientes que ya vencieron.
- **Controlar cabinas o equipos compartidos:** hoy no se comparten. Si cambia, es otro recurso a bloquear.

## Consecuencias

- Cambiar los horarios o crear un bloqueo no modifica lo ya reservado. Al crear un bloqueo, la API informa cuántos turnos y clases quedan adentro, para resolverlos a mano.
- El margen se copia en la reserva: cambiarlo en el servicio solo afecta a los turnos nuevos.
- Todo código nuevo que ocupe tiempo de una profesional tiene que llamar antes a `bloquearAgenda`.
