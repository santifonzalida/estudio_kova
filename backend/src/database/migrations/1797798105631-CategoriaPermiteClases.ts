import { MigrationInterface, QueryRunner } from 'typeorm';

export class CategoriaPermiteClases1797798105631 implements MigrationInterface {
  name = 'CategoriaPermiteClases1797798105631';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "categorias" ADD "permite_clases" boolean NOT NULL DEFAULT false`,
    );
    await queryRunner.query(
      `UPDATE "categorias" SET "permite_clases" = true WHERE "nombre" = 'Pilates'`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "categorias" DROP COLUMN "permite_clases"`,
    );
  }
}
