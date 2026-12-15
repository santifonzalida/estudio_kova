import { MigrationInterface, QueryRunner } from 'typeorm';

export class Turnos1797362226366 implements MigrationInterface {
  name = 'Turnos1797362226366';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "horarios_profesional" ("id" SERIAL NOT NULL, "profesional_id" integer NOT NULL, "dia_semana" smallint NOT NULL, "desde" character varying(5) NOT NULL, "hasta" character varying(5) NOT NULL, CONSTRAINT "PK_d612981ec71c5acc4cc2f22ea0a" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_c970801ecbd9330d41d088a699" ON "horarios_profesional" ("profesional_id", "dia_semana") `,
    );
    await queryRunner.query(
      `CREATE TABLE "bloqueos" ("id" SERIAL NOT NULL, "profesional_id" integer, "inicio" TIMESTAMP WITH TIME ZONE NOT NULL, "fin" TIMESTAMP WITH TIME ZONE NOT NULL, "motivo" character varying(150), "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_c65354d727a61620c40d0b279d4" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_d33a185f30200419f72b2bc364" ON "bloqueos" ("inicio", "fin") `,
    );
    await queryRunner.query(
      `ALTER TABLE "servicios" ADD "margen_min" integer NOT NULL DEFAULT '0'`,
    );
    await queryRunner.query(
      `ALTER TABLE "servicios" ADD "anticipacion_min_horas" integer NOT NULL DEFAULT '2'`,
    );
    await queryRunner.query(
      `ALTER TABLE "reservas" ADD "margen_min" integer NOT NULL DEFAULT '0'`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_6b25f69c18db2f3d7bea6f93ce" ON "reservas" ("profesional_id", "inicio") `,
    );
    await queryRunner.query(
      `ALTER TABLE "horarios_profesional" ADD CONSTRAINT "FK_fd93d2f3c95e91e6a216010076b" FOREIGN KEY ("profesional_id") REFERENCES "profesionales"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "bloqueos" ADD CONSTRAINT "FK_158d2796cb49d4d6117eb0b4fa1" FOREIGN KEY ("profesional_id") REFERENCES "profesionales"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "bloqueos" DROP CONSTRAINT "FK_158d2796cb49d4d6117eb0b4fa1"`,
    );
    await queryRunner.query(
      `ALTER TABLE "horarios_profesional" DROP CONSTRAINT "FK_fd93d2f3c95e91e6a216010076b"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_6b25f69c18db2f3d7bea6f93ce"`,
    );
    await queryRunner.query(`ALTER TABLE "reservas" DROP COLUMN "margen_min"`);
    await queryRunner.query(
      `ALTER TABLE "servicios" DROP COLUMN "anticipacion_min_horas"`,
    );
    await queryRunner.query(`ALTER TABLE "servicios" DROP COLUMN "margen_min"`);
    await queryRunner.query(
      `DROP INDEX "public"."IDX_d33a185f30200419f72b2bc364"`,
    );
    await queryRunner.query(`DROP TABLE "bloqueos"`);
    await queryRunner.query(
      `DROP INDEX "public"."IDX_c970801ecbd9330d41d088a699"`,
    );
    await queryRunner.query(`DROP TABLE "horarios_profesional"`);
  }
}
