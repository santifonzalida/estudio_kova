# 0017. Editar una serie completa: los fijos se mueven, las sueltas se cancelan

- **Estado:** Aceptada
- **Fecha:** 2026-12-20
- **Commit:** (el que agrega "Editar todas las semanas")

## Contexto

Con alumnos fijos ([0016](0016-alumnos-con-horario-fijo.md)), cambiar el horario de una clase que se repite deja de ser cancelarla y crear otra: la clase de los lunes 18:00 puede pasar a las 19:00, o cambiar de instructor o de cupo, y sus alumnos fijos tienen que seguirla. Hasta acá solo se podía editar cada clase por separado, y una clase con reservas no podía cambiar de día ni de hora.

En esas mismas clases puede haber reservas sueltas o de prueba de personas que eligieron ese día y hora puntual.

## Decisión

"Editar todas las semanas" cambia la serie y **todas sus clases activas que todavía no empezaron**:

- **Día u hora:** cada clase pasa al día pedido dentro de su misma semana (de lunes a domingo) y a la hora nueva. Los alumnos fijos se mueven con ella. Las **reservas sueltas se cancelan y se avisa por correo** con el horario nuevo, para que la persona decida si vuelve a reservar. Si el horario nuevo de una clase ya pasó (por ejemplo, adelantarla dentro de la semana en curso), esa clase queda como estaba.
- **Instructor:** tiene que dar la clase de Pilates y estar libre en todos los horarios (sin otras clases ni turnos); las reservas pasan a su nombre.
- **Cupo:** no puede quedar por debajo de los alumnos fijos de la serie ni de los anotados en alguna clase.
- **Duración y sala:** se aplican igual a todas.

Las semanas que se generan después ya salen con los datos nuevos.

## Alternativas descartadas

- **Mover también las reservas sueltas y avisar:** quien reservó un lunes a las 18 puede no poder a las 19; el estudio prefirió cancelar y que cada uno vuelva a elegir.
- **Cancelar las clases viejas y generar nuevas:** el calendario se llenaría de clases canceladas, una por semana, y los alumnos fijos perderían las faltas ya cargadas.

## Consecuencias

- El historial no se pierde: son las mismas filas de `clases` con otro horario, y las reservas canceladas quedan registradas.
- Hasta que haya un proveedor de correo, el aviso solo se escribe en el log del backend.
- Cambiar la serie no cambia las clases que ya pasaron ni las canceladas.
