# 0015. Manejar Pilates como una sola clase, fuera de Servicios

- **Estado:** Aceptada
- **Fecha:** 2026-12-20
- **Commit:** (el que saca Pilates de Servicios)

## Contexto

Con el panel dividido en áreas ([0014](0014-areas-del-panel.md)), Servicios quedaba mezclando los turnos con la clase de Pilates, que es del área Pilates. Además, todas las clases de Pilates son iguales: no hay niveles ni tipos. Lo que varía es el día, la hora y quién la da.

## Decisión

Pilates tiene un único servicio de tipo `CLASE`, "Clase de Pilates", que crea una migración si no existe.

- **Servicios** muestra solo las categorías sin clases.
- **Datos de la clase:** nombre, duración, precios y textos se editan desde el Calendario de clases, con un endpoint propio del área (`/admin/pilates/clase`, permisos `clases.*`).
- **Instructores:** en Profesionales, una casilla "Instructor de pilates" asigna ese servicio. Es lo que el sistema ya pedía para dar una clase.

## Alternativas descartadas

- **Un campo `es_instructor` en el profesional:** hubiera cambiado la regla de quién puede dar una clase y migrado datos, sin ganar nada mientras haya una sola clase.
- **Bloquear en el backend los servicios nuevos en Pilates:** se deja abierto. Si algún día hay varios tipos de clase, el modelo y el formulario "Nueva clase" ya los soportan: aparece el selector de tipo y la casilla de instructor marca todos.

## Consecuencias

- El área Pilates maneja su clase sin pasar por Administración.
- La clase sigue siendo un servicio: el sitio público, las reservas y el calendario no cambian.
- Si el estudio quisiera distinguir clases (niveles, Reformer), habría que darle a Pilates su propia pantalla de tipos de clase.
