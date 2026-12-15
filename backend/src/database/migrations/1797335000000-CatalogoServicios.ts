import { MigrationInterface, QueryRunner } from 'typeorm';

export class CatalogoServicios1797335000000 implements MigrationInterface {
  name = 'CatalogoServicios1797335000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "servicios" ADD "indicaciones" text`);
    // Este texto estaba fijo en la pantalla de confirmación.
    await queryRunner.query(
      `UPDATE "servicios"
       SET "indicaciones" = 'Llegá 10 minutos antes y traé medias antideslizantes.'
       WHERE "nombre" = 'Clase de Pilates' AND "tipo" = 'CLASE'`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "UQ_servicios_categoria_nombre"
       ON "servicios" ("categoria_id", lower("nombre"))`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "UQ_categorias_nombre_lower"
       ON "categorias" (lower("nombre"))`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX "UQ_categorias_nombre_lower"`);
    await queryRunner.query(`DROP INDEX "UQ_servicios_categoria_nombre"`);
    await queryRunner.query(
      `ALTER TABLE "servicios" DROP COLUMN "indicaciones"`,
    );
  }
}
