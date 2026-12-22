# 0018. Generar una cuota por mes con el precio del momento

- **Estado:** Aceptada
- **Fecha:** 2026-12-22
- **Commit:** (el que agrega las cuotas de Pilates)

## Contexto

Cada alumno de Pilates ([0016](0016-alumnos-con-horario-fijo.md)) paga una cuota mensual según su plan, hasta el día 10. Quien empieza a mitad de mes paga la parte que le queda. El estudio necesita saber quién pagó, quién debe y cuánto cobró, y quien registra el pago puede cobrar otro monto (descuentos). Los precios de los planes pueden cambiar en cualquier momento, y un alumno puede cambiar de plan a mitad de mes.

## Decisión

Una fila de `cuotas` por alumno y por mes, que **copia el plan y sus precios del momento en que se crea**:

- Se crean al inscribir (desde el mes en que empieza hasta el actual) y todos los días una tarea crea las que falten del mes en curso; también al arrancar. Así el día 1 aparecen las del mes nuevo.
- **Primer mes:** proporcional a las clases que le quedan según el calendario (días de la semana de sus horarios desde que empieza ÷ los del mes completo), redondeado al peso. Vence el día 10 o, si empieza después, el día que empieza. Si ese mes no le queda ninguna clase, no hay cuota.
- **Meses completos:** el precio del plan; vencen el día 10. Feriados y clases que cancela el estudio no cambian la cuota.
- **Cambios:** si cambian los precios o el plan, las cuotas ya creadas no cambian; el plan nuevo se cobra desde el mes siguiente.
- **Pago:** en la misma fila (fecha, efectivo o transferencia, monto cobrado, nota y quién lo registró). Se puede deshacer para corregir un error.
- **Estado calculado**, como en [0010](0010-estado-del-alumno-calculado.md): pagada si tiene pago; vencida si pasó el vencimiento; pendiente si no.
- **Baja:** se borran las cuotas sin pagar de los meses posteriores a la baja.

## Alternativas descartadas

- **Calcular la cuota al consultarla con el precio actual:** cambiar un precio cambiaría lo que ya se debía y lo ya cobrado dejaría de cuadrar.
- **Una tabla de pagos aparte:** permitiría pagos parciales, que el estudio no usa; con el pago en la cuota, "quién debe" es una consulta simple.
- **Proporcional por días:** cobra distinto a dos alumnos que tienen las mismas clases restantes según en qué día de la semana caiga el alta.

## Consecuencias

- Una cuota vencida solo se marca: el alumno conserva su lugar fijo. Avisarle en su portal queda para cuando exista.
- Si el servidor estuvo apagado varios meses, al arrancar se crean las cuotas que falten con los precios de ese momento.
- Para cobrar otro monto en un mes (por ejemplo, un descuento permanente) se registra el pago con ese monto; no hay precios por alumno.
