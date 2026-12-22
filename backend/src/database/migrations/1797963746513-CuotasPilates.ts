import { MigrationInterface, QueryRunner } from 'typeorm';

export class CuotasPilates1797963746513 implements MigrationInterface {
  name = 'CuotasPilates1797963746513';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TYPE "public"."medio_pago" AS ENUM('EFECTIVO', 'TRANSFERENCIA')`,
    );
    await queryRunner.query(
      `CREATE TABLE "cuotas" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "inscripcion_id" uuid NOT NULL, "periodo" date NOT NULL, "clases_semanales" smallint NOT NULL, "clases_mes" smallint NOT NULL, "clases_cobradas" smallint NOT NULL, "precio_efectivo" numeric(12,2), "precio_transferencia" numeric(12,2), "vence" date NOT NULL, "pagada_el" date, "medio_pago" "public"."medio_pago", "monto_pagado" numeric(12,2), "nota_pago" character varying(200), "pago_registrado_por" uuid, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_fb728d76452f13f226db1943bdb" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_909d77c0c649fadc5e4e3ea043" ON "cuotas" ("periodo") `,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_915daaa2968a9e816cf931ac93" ON "cuotas" ("inscripcion_id", "periodo") `,
    );
    await queryRunner.query(
      `ALTER TABLE "cuotas" ADD CONSTRAINT "FK_b6b6b5e39d6199187aa593f83bc" FOREIGN KEY ("inscripcion_id") REFERENCES "inscripciones"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "cuotas" ADD CONSTRAINT "FK_4081b120755bf124ce24b8ba4ae" FOREIGN KEY ("pago_registrado_por") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "cuotas" DROP CONSTRAINT "FK_4081b120755bf124ce24b8ba4ae"`,
    );
    await queryRunner.query(
      `ALTER TABLE "cuotas" DROP CONSTRAINT "FK_b6b6b5e39d6199187aa593f83bc"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_915daaa2968a9e816cf931ac93"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_909d77c0c649fadc5e4e3ea043"`,
    );
    await queryRunner.query(`DROP TABLE "cuotas"`);
    await queryRunner.query(`DROP TYPE "public"."medio_pago"`);
  }
}
