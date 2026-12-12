# 0003. Reservar sin cuenta y confirmar por correo

- **Estado:** Aceptada
- **Fecha:** 2026-12-10
- **Commit:** 5d4ec21

## Contexto

El diseño parte de que reservar una clase tiene que ser rápido: pedir registro y contraseña a alguien que quiere probar una clase espanta reservas. A la vez, hace falta un contacto verificado para no retener lugares con correos inventados.

## Decisión

La persona reserva **como invitada** con nombre, apellido, teléfono y correo. La reserva nace **pendiente**, ocupando el lugar, y se confirma desde un enlace que llega por correo. Cada persona (`cliente`) se identifica por su correo y no tiene contraseña.

Se eliminó el registro público de usuarios: `users` es solo para administradores.

## Alternativas descartadas

- **Cuenta obligatoria:** más fricción para algo que se hace una o dos veces por semana.
- **Reservar sin confirmar:** cualquiera podría ocupar todos los lugares con correos falsos.

## Consecuencias

- El correo es el único medio de identificación. Ver [0007](0007-no-pisar-datos-de-clientes.md) para lo que eso implica.
- Hasta que exista el envío real de correos, el flujo se prueba con los enlaces que el backend escribe en la consola.
- Un "alumno" del panel es un cliente que confirmó al menos una reserva; el estado se calcula, no se guarda (ver [0010](0010-estado-del-alumno-calculado.md)).
