# 0014. Dividir el panel en áreas con un rol por usuario

- **Estado:** Aceptada
- **Fecha:** 2026-12-20
- **Commit:** (el que agrega las áreas Pilates y Turnos)

## Contexto

El panel mezclaba clases de Pilates y turnos en un mismo dashboard y un mismo calendario. El estudio quiere que cada parte la maneje su gente: quien organiza Pilates no tiene por qué ver la agenda de masajes y al revés. Pero hay cosas compartidas: una sola lista de clientes, los mismos profesionales (un instructor de Pilates también puede atender turnos) y el mismo sitio público.

## Decisión

El panel tiene dos áreas, Pilates y Turnos, más una sección General. Cada usuario tiene **un** rol, que es su área: `ADMIN` (todo), `PILATES` o `TURNOS`. Los permisos de cada rol están en código (`roles.constants.ts`) y se sincronizan con la base al arrancar. Las acciones sobre una reserva (confirmar, cancelar, reenviar) se autorizan según si la reserva es de una clase o de un turno.

Los usuarios los da de alta un administrador con una contraseña inicial; la persona la cambia al entrar por primera vez (`debe_cambiar_password`).

## Alternativas descartadas

- **Dos paneles o dos aplicaciones:** duplicaba clientes, profesionales y la sesión, y el bloqueo cruzado (una clase ocupa la agenda de turnos del instructor) quedaba repartido.
- **Permisos sueltos por usuario:** más flexible, pero el estudio piensa en "quién es de Pilates y quién de Turnos". Si hace falta, los roles pueden crecer después sin cambiar el modelo.
- **Varios roles por usuario:** el modelo lo permite (`user_roles`), pero la pantalla asigna uno solo para que sea simple de entender. Quien necesita las dos áreas es Administración.

## Consecuencias

- Las rutas del backend se protegen con permisos por área (`clases.*`, `turnos.*`); el frontend solo esconde lo que no corresponde.
- Cambiar el área, desactivar o poner una contraseña nueva cierra las sesiones de esa persona (refresh tokens revocados y `tokenVersion` incrementado, ver [0011](0011-token-version.md)).
- Una contraseña actual incorrecta al cambiarla responde 400 y no 401: el panel toma cualquier 401 como sesión vencida.
- Agregar un área nueva es: un rol con sus permisos en `roles.constants.ts`, su sección en el menú y sus rutas.
