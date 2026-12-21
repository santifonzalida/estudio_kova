# 0016. Dar a cada alumno de Pilates sus reservas fijas como filas

- **Estado:** Aceptada
- **Fecha:** 2026-12-20
- **Commit:** (el que agrega los alumnos de Pilates)

## Contexto

En el estudio, un alumno de Pilates elige un plan mensual (1, 2 o 3 clases por semana) y el estudio le asigna días y horarios fijos: por ejemplo, lunes y jueves a las 18 con Lucía. Ese lugar es suyo todas las semanas. A la vez, las mismas clases siguen recibiendo reservas sueltas o de prueba desde el sitio, cada clase puede cancelarse sola, y más adelante el alumno va a poder reprogramar una clase por mes.

Hasta acá todo lo que ocupaba lugar en una clase era una reserva, y el cupo se contaba sobre las reservas ([0005](0005-bloqueo-de-la-clase-para-el-cupo.md)). Las clases de una serie ya se generan como filas ([0008](0008-series-semanales-materializadas.md)).

## Decisión

Una **inscripción** une a la persona con su plan (`planes_pilates`) y con sus series semanales (`inscripcion_series`), desde una fecha y, al darla de baja, hasta otra. Mientras está vigente, el alumno tiene una **reserva confirmada en cada clase** de esas series, marcada con `inscripcion_id`.

- Al inscribir se crean sus reservas en las clases ya generadas. Cuando la tarea diaria genera clases nuevas de una serie, crea también las reservas de sus inscriptos, **solo en las clases recién creadas**: si el alumno faltó y se canceló su reserva de una fecha, no vuelve a aparecer.
- La cantidad de horarios es la del plan. Una serie no admite más alumnos fijos que su cupo. Si una clase puntual ya está llena (por reservas sueltas), el alumno queda sin esa fecha y el panel lo avisa.
- Cambiar los horarios cancela sus reservas fijas futuras de los horarios que deja y crea las de los nuevos. La baja cancela las posteriores al último día.
- Si la persona ya existía (por ejemplo, reservó una clase de prueba), se usa la misma ficha y se actualizan sus datos con los que carga el estudio.

## Alternativas descartadas

- **Calcular el lugar del alumno sobre la marcha** (la clase cuenta a sus inscriptos sin tener filas): el cupo, el detalle de la clase, el resumen y la agenda deberían sumar dos fuentes, y faltar a una fecha o reprogramarla necesitaría una tabla de excepciones.
- **Guardar los horarios fijos en el cliente:** no deja historial de altas y bajas, y la cuota mensual (que viene después) necesita saber desde cuándo y con qué plan estuvo.

## Consecuencias

- Todo lo que ya cuenta reservas (cupo, detalle de la clase, resúmenes, agenda del instructor) incluye a los alumnos fijos sin cambios.
- Faltar a una clase es quitar esa reserva desde el calendario; reprogramar va a ser cancelar una y crear otra.
- Mover una serie completa de día u horario todavía no existe; cuando se haga, tiene que mover también las reservas de sus inscriptos.
- El estado Activo de Clientes sigue siendo "confirmó alguna reserva" ([0010](0010-estado-del-alumno-calculado.md)); un alumno inscripto lo cumple desde su primera reserva fija.
