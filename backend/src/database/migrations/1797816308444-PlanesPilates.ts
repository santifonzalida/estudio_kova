import { MigrationInterface, QueryRunner } from 'typeorm';

/** Planes mensuales de Pilates: 1, 2 y 3 clases por semana, sin precio. */
export class PlanesPilates1797816308444 implements MigrationInterface {
  name = 'PlanesPilates1797816308444';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "planes_pilates" ("id" SERIAL NOT NULL, "clases_semanales" smallint NOT NULL, "precio_efectivo" numeric(12,2), "precio_transferencia" numeric(12,2), "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "UQ_0d2f15bb1ef77df5ce6bec56fda" UNIQUE ("clases_semanales"), CONSTRAINT "PK_ca0e5f4fbba89edf684ccb0ff4d" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `INSERT INTO "planes_pilates" ("clases_semanales") VALUES (1), (2), (3)`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "planes_pilates"`);
  }
}
