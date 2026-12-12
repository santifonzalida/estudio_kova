# 0006. Enlaces del correo: tokens como hash y POST desde el frontend

- **Estado:** Aceptada
- **Fecha:** 2026-12-10
- **Commits:** 5d4ec21, 1a28659

## Contexto

Confirmar y cancelar se hacen desde enlaces del correo, sin login. El enlace lleva un token que actúa como contraseña de un solo uso para esa reserva. Hay dos riesgos:

1. **Base filtrada:** si los tokens se guardan tal cual, una copia de la base permite confirmar o cancelar reservas ajenas.
2. **Escáneres de correo:** muchos proveedores y antivirus abren todos los enlaces de un correo, con `GET`, para revisarlos. Si la API confirmara o cancelara por `GET`, las reservas se confirmarían o cancelarían solas.

## Decisión

- Cada reserva tiene dos tokens (confirmar y cancelar) de 32 bytes aleatorios. La base guarda **solo su SHA-256**. Es suficiente sin bcrypt porque son aleatorios y largos, no contraseñas elegidas por personas.
- El enlace del correo abre una **página del frontend** (`/reserva/confirmar`, `/reserva/cancelar`), que es la que hace el `POST` a la API. Los escáneres no ejecutan JavaScript.
- **Confirmar** se dispara al abrir la página. **Cancelar** espera a que la persona toque el botón, porque es destructivo.
- "Reenviar correo" genera tokens nuevos y los anteriores dejan de servir.
- Las dos operaciones son idempotentes: confirmar dos veces da el mismo resultado.

## Alternativas descartadas

- **`GET` directo a la API:** las confirmaciones las harían los escáneres.
- **Guardar el token tal cual:** expone las reservas si se filtra la base.
- **Tokens JWT firmados:** no se pueden revocar individualmente ni reemplazar al reenviar.

## Consecuencias

- Un token perdido no se puede recuperar, solo reemplazar (reenviando el correo).
- Los endpoints públicos que reciben tokens tienen un límite de 10 requests por minuto por IP para frenar intentos de adivinarlos.
