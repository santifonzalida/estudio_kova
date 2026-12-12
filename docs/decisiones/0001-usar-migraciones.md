# 0001. Usar migraciones en lugar de `synchronize`

- **Estado:** Aceptada
- **Fecha:** 2026-12-10
- **Commit:** cc82209

## Contexto

Al principio TypeORM corría con `synchronize: true`: en cada arranque comparaba las entidades con la base y la modificaba sola. Es cómodo mientras no hay datos, pero el proyecto empezaba a tener datos reales (catálogo, clases, reservas) y una base de tests aparte.

`synchronize` interpreta un cambio de nombre de un campo como "borrar la columna y crear otra", así que pierde datos. Además no deja registro de qué cambió y no se puede revisar ni revertir.

## Decisión

El esquema se maneja **solo con migraciones** en `backend/src/database/migrations/`, generadas con `npm run migration:generate` y revisadas antes del commit. La app aplica las pendientes al arrancar si `DB_MIGRATIONS_RUN=true`.

## Alternativas descartadas

- **Seguir con `synchronize`:** puede borrar datos sin avisar.
- **SQL escrito a mano por fuera de TypeORM:** pierde la generación automática y el registro de lo aplicado.

## Consecuencias

- Cada cambio de esquema queda versionado junto al código que lo necesita.
- La base de desarrollo, la de tests, la del CI y la de producción llegan al mismo esquema por el mismo camino.
- Hay que acordarse de generar la migración al tocar una entidad. Si no, la app falla al consultar la columna que falta.
- Una migración que ya se aplicó en otro entorno no se edita; se corrige con una nueva.
