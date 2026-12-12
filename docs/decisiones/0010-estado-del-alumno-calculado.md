# 0010. Calcular el estado del alumno en lugar de guardarlo

- **Estado:** Aceptada
- **Fecha:** 2026-12-10
- **Commit:** 90576c5

## Contexto

El panel muestra a cada persona como **Invitado**, **Activo** o **Inactivo**. La regla del diseño es que un invitado pasa a alumno cuando confirma su primera reserva. Ese evento puede ocurrir por varios caminos: el enlace del correo, la confirmación manual en el dashboard o "Agregar alumno" en el calendario.

## Decisión

El estado se **calcula en cada consulta**:

- **Inactivo:** se lo dio de baja (`clientes.activo = false`).
- **Activo:** existe alguna reserva suya con `confirmada_en` no nulo, aunque después se haya cancelado.
- **Invitado:** el resto.

Solo se guarda `activo`, que es una decisión explícita del administrador.

## Alternativas descartadas

- **Una columna `estado` que se actualiza al confirmar:** cada camino de confirmación tendría que acordarse de actualizarla, y si alguno no lo hace queda desincronizada.

## Consecuencias

- El estado nunca contradice a las reservas.
- La consulta del listado es algo más compleja (un `EXISTS` por cliente). Con la cantidad de alumnos de un estudio no se nota; si creciera mucho, se puede indexar o pasar a una vista materializada.
- Cuando se agregue el abono, el estado "Activo" probablemente pase a depender de él. Esa regla va a ir en el mismo lugar.
