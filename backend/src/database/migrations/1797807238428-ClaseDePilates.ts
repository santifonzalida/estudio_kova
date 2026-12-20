import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Pilates es una sola clase, que ya no se carga desde Servicios: se crea acá
 * si no existe (en la categoría que permite clases) y sus datos se editan
 * desde el Calendario de clases.
 */
export class ClaseDePilates1797807238428 implements MigrationInterface {
  name = 'ClaseDePilates1797807238428';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `INSERT INTO "servicios" ("categoria_id", "nombre", "tipo", "duracion_min", "descripcion", "descripcion_larga", "indicaciones")
       SELECT c."id", 'Clase de Pilates', 'CLASE', 50, $1, $2, $3
       FROM "categorias" c
       WHERE c."permite_clases"
         AND NOT EXISTS (SELECT 1 FROM "servicios" WHERE "tipo" = 'CLASE')
       ORDER BY c."orden", c."id"
       LIMIT 1`,
      [
        'Clases en grupos reducidos para todos los niveles. Trabajamos fuerza, postura, respiración y movilidad, con atención personalizada.',
        'Clases en grupos reducidos, abiertas a todas las personas sin importar su experiencia. La profesional adapta cada ejercicio a quien lo hace, para trabajar fuerza, postura, respiración y movilidad de forma segura.',
        'Llegá 10 minutos antes y traé medias antideslizantes.',
      ],
    );
  }

  public async down(): Promise<void> {
    // No se borra: puede tener clases y reservas.
  }
}
