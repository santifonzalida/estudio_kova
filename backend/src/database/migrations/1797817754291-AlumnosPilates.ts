import { MigrationInterface, QueryRunner } from 'typeorm';

export class AlumnosPilates1797817754291 implements MigrationInterface {
  name = 'AlumnosPilates1797817754291';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "inscripciones" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "cliente_id" uuid NOT NULL, "plan_id" integer NOT NULL, "desde" date NOT NULL, "hasta" date, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_17a12f6ab342f6762d81e940d19" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_2a293e2d64bf693fb8c48eb8dd" ON "inscripciones" ("cliente_id") WHERE "hasta" IS NULL`,
    );
    await queryRunner.query(
      `CREATE TABLE "inscripcion_series" ("inscripcion_id" uuid NOT NULL, "serie_id" integer NOT NULL, CONSTRAINT "PK_1a243a40e3b265bb43e077e95bd" PRIMARY KEY ("inscripcion_id", "serie_id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_b663413e4d23791519a9de946a" ON "inscripcion_series" ("inscripcion_id") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_d9d0d32366d1e6b8879ab63fef" ON "inscripcion_series" ("serie_id") `,
    );
    await queryRunner.query(`ALTER TABLE "reservas" ADD "inscripcion_id" uuid`);
    await queryRunner.query(
      `CREATE INDEX "IDX_b6151317a7848553ac80b48b8c" ON "reservas" ("inscripcion_id") `,
    );
    await queryRunner.query(
      `ALTER TABLE "inscripciones" ADD CONSTRAINT "FK_fdaba89c9b993929425fa7dfc13" FOREIGN KEY ("cliente_id") REFERENCES "clientes"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "inscripciones" ADD CONSTRAINT "FK_6a5a3c956047a101254eac5e485" FOREIGN KEY ("plan_id") REFERENCES "planes_pilates"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "reservas" ADD CONSTRAINT "FK_b6151317a7848553ac80b48b8cd" FOREIGN KEY ("inscripcion_id") REFERENCES "inscripciones"("id") ON DELETE SET NULL ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "inscripcion_series" ADD CONSTRAINT "FK_b663413e4d23791519a9de946ad" FOREIGN KEY ("inscripcion_id") REFERENCES "inscripciones"("id") ON DELETE CASCADE ON UPDATE CASCADE`,
    );
    await queryRunner.query(
      `ALTER TABLE "inscripcion_series" ADD CONSTRAINT "FK_d9d0d32366d1e6b8879ab63fef9" FOREIGN KEY ("serie_id") REFERENCES "series_clase"("id") ON DELETE CASCADE ON UPDATE CASCADE`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "inscripcion_series" DROP CONSTRAINT "FK_d9d0d32366d1e6b8879ab63fef9"`,
    );
    await queryRunner.query(
      `ALTER TABLE "inscripcion_series" DROP CONSTRAINT "FK_b663413e4d23791519a9de946ad"`,
    );
    await queryRunner.query(
      `ALTER TABLE "reservas" DROP CONSTRAINT "FK_b6151317a7848553ac80b48b8cd"`,
    );
    await queryRunner.query(
      `ALTER TABLE "inscripciones" DROP CONSTRAINT "FK_6a5a3c956047a101254eac5e485"`,
    );
    await queryRunner.query(
      `ALTER TABLE "inscripciones" DROP CONSTRAINT "FK_fdaba89c9b993929425fa7dfc13"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_b6151317a7848553ac80b48b8c"`,
    );
    await queryRunner.query(
      `ALTER TABLE "reservas" DROP COLUMN "inscripcion_id"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_d9d0d32366d1e6b8879ab63fef"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_b663413e4d23791519a9de946a"`,
    );
    await queryRunner.query(`DROP TABLE "inscripcion_series"`);
    await queryRunner.query(
      `DROP INDEX "public"."IDX_2a293e2d64bf693fb8c48eb8dd"`,
    );
    await queryRunner.query(`DROP TABLE "inscripciones"`);
  }
}
