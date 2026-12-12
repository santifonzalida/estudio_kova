# 0007. No pisar los datos de un cliente que ya existe

- **Estado:** Aceptada
- **Fecha:** 2026-12-10
- **Commit:** 5d4ec21

## Contexto

Como no hay cuentas ([0003](0003-reservar-sin-cuenta.md)), cada reserva trae nombre, apellido y teléfono junto al correo. Si ese correo ya existe, hay que decidir qué hacer con los datos nuevos.

Cualquiera puede escribir un correo ajeno en el formulario. Si los datos del formulario reemplazaran a los guardados, una persona podría cambiar el nombre o el teléfono de otra con solo conocer su correo.

## Decisión

Al reservar, el cliente se busca por correo (normalizado a minúsculas). Si existe, **se usa tal como está**, ignorando los datos del formulario; si no, se crea. Los datos de un cliente existente solo se editan desde el panel.

## Alternativas descartadas

- **Actualizar siempre con lo último que se escribió:** permite modificar datos ajenos.
- **Rechazar la reserva si los datos no coinciden:** confunde a quien cambió de teléfono y no le dice qué hacer.

## Consecuencias

- Si alguien cambió de teléfono, el estudio tiene que actualizarlo desde la ficha del alumno.
- Quien escribe un correo ajeno igual genera una reserva pendiente, pero el correo de confirmación le llega al dueño de esa dirección y, si no la confirma, vence.
