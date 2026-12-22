# Registro de decisiones

Cada archivo explica **una** decisión de arquitectura o de producto que no se deduce leyendo el código: el contexto, lo que se decidió, las alternativas descartadas y lo que implica. Responden la pregunta "¿por qué está hecho así?".

| # | Decisión | Estado |
| --- | --- | --- |
| [0001](0001-usar-migraciones.md) | Usar migraciones en lugar de `synchronize` | Aceptada |
| [0002](0002-fechas-en-utc-y-hora-del-estudio.md) | Guardar instantes en UTC y hablar en la hora del estudio | Aceptada |
| [0003](0003-reservar-sin-cuenta.md) | Reservar sin cuenta y confirmar por correo | Aceptada |
| [0004](0004-plazos-de-confirmacion-y-cancelacion.md) | Plazos para confirmar y cancelar | Aceptada |
| [0005](0005-bloqueo-de-la-clase-para-el-cupo.md) | Bloquear la clase al reservar para respetar el cupo | Aceptada |
| [0006](0006-enlaces-del-correo.md) | Enlaces del correo: tokens como hash y POST desde el frontend | Aceptada |
| [0007](0007-no-pisar-datos-de-clientes.md) | No pisar los datos de un cliente que ya existe | Aceptada |
| [0008](0008-series-semanales-materializadas.md) | Generar las clases de una serie semanal como filas | Aceptada |
| [0009](0009-refresh-token-rotativo-en-cookie.md) | Access token corto en memoria y refresh token rotativo en cookie | Aceptada |
| [0010](0010-estado-del-alumno-calculado.md) | Calcular el estado del alumno en lugar de guardarlo | Aceptada |
| [0011](0011-token-version.md) | Invalidar access tokens al instante con `tokenVersion` | Aceptada |
| [0012](0012-desactivar-servicios-sin-cancelar.md) | Desactivar servicios sin cancelar sus clases | Aceptada |
| [0013](0013-agenda-de-turnos.md) | Calcular los horarios de turnos y bloquear la agenda al reservar | Aceptada |
| [0014](0014-areas-del-panel.md) | Dividir el panel en áreas con un rol por usuario | Aceptada |
| [0015](0015-una-sola-clase-de-pilates.md) | Manejar Pilates como una sola clase, fuera de Servicios | Aceptada |
| [0016](0016-alumnos-con-horario-fijo.md) | Dar a cada alumno de Pilates sus reservas fijas como filas | Aceptada |
| [0017](0017-editar-series-completas.md) | Editar una serie completa: los fijos se mueven, las sueltas se cancelan | Aceptada |
| [0018](0018-cuotas-mensuales.md) | Generar una cuota por mes con el precio del momento | Aceptada |

## Cómo agregar una

1. Copiá [`plantilla.md`](plantilla.md) con el número siguiente y un nombre corto: `0012-enviar-correos-con-x.md`.
2. Completala en el mismo commit (o PR) que implementa la decisión.
3. Agregala a la tabla de arriba.

**Cuándo escribir una:** cuando se elige entre opciones razonables y la elegida no es obvia, cuando la decisión es difícil de revertir o cuando alguien podría "arreglar" el código sin saber por qué es así.

**Las decisiones no se editan.** Si una deja de valer, se escribe una nueva y en la vieja se cambia el estado a "Reemplazada por NNNN". Así queda el historial de por qué se cambió.
