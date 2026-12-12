# 0008. Generar las clases de una serie semanal como filas

- **Estado:** Aceptada
- **Fecha:** 2026-12-10
- **Commit:** cc82209

## Contexto

La mayoría de las clases se repiten todas las semanas ("lunes 18:00 con Lucía"). Pero cada clase concreta tiene sus propias reservas, puede cancelarse sola o cambiar de cupo o de profesional sin afectar a las demás.

## Decisión

Una `serie_clase` guarda la regla (día, hora, vigencia), y a partir de ella se **generan filas reales en `clases`** para las próximas `CLASES_HORIZONTE_SEMANAS` (8). Un cron diario y el arranque de la app extienden la generación hacia adelante. Las reservas siempre apuntan a una fila de `clases`.

Un índice único `(serie_id, inicio)` evita duplicados si la generación corre dos veces.

## Alternativas descartadas

- **Calcular las clases sobre la marcha a partir de la regla:** cada excepción (cancelar una fecha, cambiar el cupo de un día) necesita una tabla de excepciones, y las reservas no tendrían a qué fila apuntar.
- **Generar todas las clases de un año:** más filas de las necesarias, y editar la serie obliga a tocar muchas.

## Consecuencias

- Cada clase se edita o cancela de forma independiente, con un modelo simple.
- Las clases más allá del horizonte no existen todavía. Si el cron no corre (servidor apagado), se ponen al día al arrancar.
- Pendiente: editar o terminar una serie completa, por ejemplo cambiar el horario de todas las clases futuras.
