# 0011. Invalidar access tokens al instante con `tokenVersion`

- **Estado:** Aceptada
- **Fecha:** 2026-12-11
- **Commit:** a608b40

## Contexto

Con [0009](0009-refresh-token-rotativo-en-cookie.md), el access token se validaba solo por firma. Eso significa que seguía sirviendo hasta 15 minutos después de cerrar sesión, de desactivar al usuario o de detectar el robo de su refresh token. Un atacante con un token de administrador podía usar esos minutos para crearse un acceso permanente.

## Decisión

Cada usuario tiene una columna `token_version`. Su valor va dentro de cada access token (`ver`), y en cada request la estrategia JWT lo compara contra la base, junto con que el usuario siga activo. Si no coinciden, responde 401.

La versión se incrementa:
- en el **logout**;
- al **detectar el reuso de un refresh token** (robo);
- con `UsersService.invalidarSesiones(id)`, que hay que llamar al desactivar a un usuario o cambiarle roles, permisos o contraseña.

## Alternativas descartadas

- **Lista negra de tokens revocados:** hay que guardarlos hasta que venzan y limpiarlos, para el mismo resultado.
- **Access tokens más cortos** (por ejemplo, 1 minuto): reduce la ventana pero no la elimina, y multiplica los refresh.
- **Aceptar la ventana de 15 minutos:** es lo habitual, pero en un panel con permisos de administración el riesgo no compensa.

## Consecuencias

- Cuesta una consulta por clave primaria en cada request autenticada. Si hiciera falta, se puede cachear unos segundos.
- El logout invalida los access tokens de **todas** las sesiones del usuario, no solo la actual. Las demás sesiones no se cierran: renuevan su token con su propio refresh token sin que la persona lo note.
- Los tokens emitidos antes de este cambio, sin `ver`, se rechazan una vez y el frontend los renueva solo.
