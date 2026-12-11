import { MigrationInterface, QueryRunner } from 'typeorm';

export class Inicial1796948417900 implements MigrationInterface {
  name = 'Inicial1796948417900';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "permissions" ("id" SERIAL NOT NULL, "name" character varying NOT NULL, "description" character varying, CONSTRAINT "UQ_48ce552495d14eae9b187bb6716" UNIQUE ("name"), CONSTRAINT "PK_920331560282b8bd21bb02290df" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "roles" ("id" SERIAL NOT NULL, "name" character varying NOT NULL, "description" character varying, CONSTRAINT "UQ_648e3f5447f725579d7d4ffdfb7" UNIQUE ("name"), CONSTRAINT "PK_c1433d71a4838793a49dcad46ab" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "users" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "email" character varying NOT NULL, "password_hash" character varying NOT NULL, "nombre" character varying NOT NULL, "apellido" character varying NOT NULL, "activo" boolean NOT NULL DEFAULT true, "created_at" TIMESTAMP NOT NULL DEFAULT now(), "updated_at" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "UQ_97672ac88f789774dd47f7c8be3" UNIQUE ("email"), CONSTRAINT "PK_a3ffb1c0c8416b9fc6f907b7433" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "profesionales" ("id" SERIAL NOT NULL, "nombre" character varying(150) NOT NULL, "especialidad" character varying(150) NOT NULL DEFAULT '', "email" character varying(255), "telefono" character varying(50), "activo" boolean NOT NULL DEFAULT true, "mostrar_en_sitio" boolean NOT NULL DEFAULT true, "orden" integer NOT NULL DEFAULT '0', "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "UQ_273cf898b5d36c10a0cf1b79380" UNIQUE ("email"), CONSTRAINT "PK_5c489772acbab3f3028abb2e323" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "categorias" ("id" SERIAL NOT NULL, "nombre" character varying(100) NOT NULL, "orden" integer NOT NULL DEFAULT '0', "activa" boolean NOT NULL DEFAULT true, CONSTRAINT "UQ_ccdf6cd1a34ea90a7233325063d" UNIQUE ("nombre"), CONSTRAINT "PK_3886a26251605c571c6b4f861fe" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."tipo_servicio" AS ENUM('CLASE', 'TURNO')`,
    );
    await queryRunner.query(
      `CREATE TABLE "servicios" ("id" SERIAL NOT NULL, "categoria_id" integer NOT NULL, "nombre" character varying(150) NOT NULL, "tipo" "public"."tipo_servicio" NOT NULL, "duracion_min" integer NOT NULL, "precio_efectivo" numeric(12,2), "precio_transferencia" numeric(12,2), "descripcion" text NOT NULL DEFAULT '', "descripcion_larga" text NOT NULL DEFAULT '', "incluye" text, "activo" boolean NOT NULL DEFAULT true, "orden" integer NOT NULL DEFAULT '0', "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_fefcdbfeaf506ca485a6dcfb0d8" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "series_clase" ("id" SERIAL NOT NULL, "servicio_id" integer NOT NULL, "profesional_id" integer NOT NULL, "dia_semana" smallint NOT NULL, "hora" character varying(5) NOT NULL, "duracion_min" integer NOT NULL, "cupo" integer NOT NULL, "sala" character varying(100), "desde" date NOT NULL, "hasta" date, "generada_hasta" date, "activa" boolean NOT NULL DEFAULT true, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_e671ddcb04ce8d72b953e2015fc" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."estado_clase" AS ENUM('ACTIVA', 'CANCELADA')`,
    );
    await queryRunner.query(
      `CREATE TABLE "clases" ("id" SERIAL NOT NULL, "servicio_id" integer NOT NULL, "profesional_id" integer NOT NULL, "inicio" TIMESTAMP WITH TIME ZONE NOT NULL, "duracion_min" integer NOT NULL, "cupo" integer NOT NULL, "sala" character varying(100), "estado" "public"."estado_clase" NOT NULL DEFAULT 'ACTIVA', "cancelada_en" TIMESTAMP WITH TIME ZONE, "serie_id" integer, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_c903e73c1efeb60c60fe9193b0b" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_1990f08b7c326c02ff493e3ecb" ON "clases" ("serie_id", "inicio") WHERE "serie_id" IS NOT NULL`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_672542e7497097eced3a8f6eb0" ON "clases" ("inicio") `,
    );
    await queryRunner.query(
      `CREATE TABLE "clientes" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "nombre" character varying(100) NOT NULL, "apellido" character varying(100) NOT NULL, "email" character varying(255) NOT NULL, "telefono" character varying(50) NOT NULL, "activo" boolean NOT NULL DEFAULT true, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "UQ_3cd5652ab34ca1a0a2c7a255313" UNIQUE ("email"), CONSTRAINT "PK_d76bf3571d906e4e86470482c08" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."estado_reserva" AS ENUM('PENDIENTE', 'CONFIRMADA', 'VENCIDA', 'CANCELADA')`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."origen_accion" AS ENUM('CLIENTE', 'ADMIN')`,
    );
    await queryRunner.query(
      `CREATE TABLE "reservas" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "clase_id" integer, "servicio_id" integer NOT NULL, "profesional_id" integer NOT NULL, "cliente_id" uuid NOT NULL, "inicio" TIMESTAMP WITH TIME ZONE NOT NULL, "fin" TIMESTAMP WITH TIME ZONE NOT NULL, "estado" "public"."estado_reserva" NOT NULL DEFAULT 'PENDIENTE', "primera_vez" boolean NOT NULL DEFAULT false, "token_confirmacion_hash" character varying(64) NOT NULL, "token_cancelacion_hash" character varying(64) NOT NULL, "vence_en" TIMESTAMP WITH TIME ZONE NOT NULL, "confirmada_en" TIMESTAMP WITH TIME ZONE, "confirmada_por" "public"."origen_accion", "cancelada_en" TIMESTAMP WITH TIME ZONE, "cancelada_por" "public"."origen_accion", "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_309c659053bcf5e56f8e40a2b42" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_92354bf32b67322c5d97c7515a" ON "reservas" ("token_confirmacion_hash") `,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_7a55be17bb6ca2db2e15d89395" ON "reservas" ("token_cancelacion_hash") `,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_f9dcc79eed90f847db8a98a694" ON "reservas" ("clase_id", "cliente_id") WHERE "clase_id" IS NOT NULL AND "estado" IN ('PENDIENTE', 'CONFIRMADA')`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_c0894d434365973f8b75935926" ON "reservas" ("estado", "vence_en") `,
    );
    await queryRunner.query(
      `CREATE TABLE "refresh_tokens" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "token_hash" character varying(64) NOT NULL, "user_id" uuid NOT NULL, "expires_at" TIMESTAMP WITH TIME ZONE NOT NULL, "revoked_at" TIMESTAMP WITH TIME ZONE, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_7d8bee0204106019488c4c50ffa" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_a7838d2ba25be1342091b6695f" ON "refresh_tokens" ("token_hash") `,
    );
    await queryRunner.query(
      `CREATE TABLE "role_permissions" ("role_id" integer NOT NULL, "permission_id" integer NOT NULL, CONSTRAINT "PK_25d24010f53bb80b78e412c9656" PRIMARY KEY ("role_id", "permission_id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_178199805b901ccd220ab7740e" ON "role_permissions" ("role_id") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_17022daf3f885f7d35423e9971" ON "role_permissions" ("permission_id") `,
    );
    await queryRunner.query(
      `CREATE TABLE "user_roles" ("user_id" uuid NOT NULL, "role_id" integer NOT NULL, CONSTRAINT "PK_23ed6f04fe43066df08379fd034" PRIMARY KEY ("user_id", "role_id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_87b8888186ca9769c960e92687" ON "user_roles" ("user_id") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_b23c65e50a758245a33ee35fda" ON "user_roles" ("role_id") `,
    );
    await queryRunner.query(
      `CREATE TABLE "profesional_servicios" ("profesional_id" integer NOT NULL, "servicio_id" integer NOT NULL, CONSTRAINT "PK_223da49df512ecb7d7fe5be3840" PRIMARY KEY ("profesional_id", "servicio_id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_260510ec5a87d2fc78b964f47d" ON "profesional_servicios" ("profesional_id") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_b67db5d266c641a389f478f86d" ON "profesional_servicios" ("servicio_id") `,
    );
    await queryRunner.query(
      `ALTER TABLE "servicios" ADD CONSTRAINT "FK_310b7605f80ddc14ec7ef070700" FOREIGN KEY ("categoria_id") REFERENCES "categorias"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "series_clase" ADD CONSTRAINT "FK_e4c8a2059bf2a1c7a78abef0e98" FOREIGN KEY ("servicio_id") REFERENCES "servicios"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "series_clase" ADD CONSTRAINT "FK_92418b8492d2418130eccb2348b" FOREIGN KEY ("profesional_id") REFERENCES "profesionales"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "clases" ADD CONSTRAINT "FK_2b17307b1a6829b81d9749d1564" FOREIGN KEY ("servicio_id") REFERENCES "servicios"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "clases" ADD CONSTRAINT "FK_e4ec9eceda84e3aebc05ffc1724" FOREIGN KEY ("profesional_id") REFERENCES "profesionales"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "clases" ADD CONSTRAINT "FK_6f966c4f49d5d4ef10a01ed003d" FOREIGN KEY ("serie_id") REFERENCES "series_clase"("id") ON DELETE SET NULL ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "reservas" ADD CONSTRAINT "FK_d1b0f9c3eec32a5bec48336b19e" FOREIGN KEY ("clase_id") REFERENCES "clases"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "reservas" ADD CONSTRAINT "FK_bb1654e4f9b329cc854e5ab7df5" FOREIGN KEY ("servicio_id") REFERENCES "servicios"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "reservas" ADD CONSTRAINT "FK_95a50c832ee5d9ae1f384f6680e" FOREIGN KEY ("profesional_id") REFERENCES "profesionales"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "reservas" ADD CONSTRAINT "FK_f5a0559320f5dec880533a41d2e" FOREIGN KEY ("cliente_id") REFERENCES "clientes"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "refresh_tokens" ADD CONSTRAINT "FK_3ddc983c5f7bcf132fd8732c3f4" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "role_permissions" ADD CONSTRAINT "FK_178199805b901ccd220ab7740ec" FOREIGN KEY ("role_id") REFERENCES "roles"("id") ON DELETE CASCADE ON UPDATE CASCADE`,
    );
    await queryRunner.query(
      `ALTER TABLE "role_permissions" ADD CONSTRAINT "FK_17022daf3f885f7d35423e9971e" FOREIGN KEY ("permission_id") REFERENCES "permissions"("id") ON DELETE CASCADE ON UPDATE CASCADE`,
    );
    await queryRunner.query(
      `ALTER TABLE "user_roles" ADD CONSTRAINT "FK_87b8888186ca9769c960e926870" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE`,
    );
    await queryRunner.query(
      `ALTER TABLE "user_roles" ADD CONSTRAINT "FK_b23c65e50a758245a33ee35fda1" FOREIGN KEY ("role_id") REFERENCES "roles"("id") ON DELETE CASCADE ON UPDATE CASCADE`,
    );
    await queryRunner.query(
      `ALTER TABLE "profesional_servicios" ADD CONSTRAINT "FK_260510ec5a87d2fc78b964f47d5" FOREIGN KEY ("profesional_id") REFERENCES "profesionales"("id") ON DELETE CASCADE ON UPDATE CASCADE`,
    );
    await queryRunner.query(
      `ALTER TABLE "profesional_servicios" ADD CONSTRAINT "FK_b67db5d266c641a389f478f86da" FOREIGN KEY ("servicio_id") REFERENCES "servicios"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "profesional_servicios" DROP CONSTRAINT "FK_b67db5d266c641a389f478f86da"`,
    );
    await queryRunner.query(
      `ALTER TABLE "profesional_servicios" DROP CONSTRAINT "FK_260510ec5a87d2fc78b964f47d5"`,
    );
    await queryRunner.query(
      `ALTER TABLE "user_roles" DROP CONSTRAINT "FK_b23c65e50a758245a33ee35fda1"`,
    );
    await queryRunner.query(
      `ALTER TABLE "user_roles" DROP CONSTRAINT "FK_87b8888186ca9769c960e926870"`,
    );
    await queryRunner.query(
      `ALTER TABLE "role_permissions" DROP CONSTRAINT "FK_17022daf3f885f7d35423e9971e"`,
    );
    await queryRunner.query(
      `ALTER TABLE "role_permissions" DROP CONSTRAINT "FK_178199805b901ccd220ab7740ec"`,
    );
    await queryRunner.query(
      `ALTER TABLE "refresh_tokens" DROP CONSTRAINT "FK_3ddc983c5f7bcf132fd8732c3f4"`,
    );
    await queryRunner.query(
      `ALTER TABLE "reservas" DROP CONSTRAINT "FK_f5a0559320f5dec880533a41d2e"`,
    );
    await queryRunner.query(
      `ALTER TABLE "reservas" DROP CONSTRAINT "FK_95a50c832ee5d9ae1f384f6680e"`,
    );
    await queryRunner.query(
      `ALTER TABLE "reservas" DROP CONSTRAINT "FK_bb1654e4f9b329cc854e5ab7df5"`,
    );
    await queryRunner.query(
      `ALTER TABLE "reservas" DROP CONSTRAINT "FK_d1b0f9c3eec32a5bec48336b19e"`,
    );
    await queryRunner.query(
      `ALTER TABLE "clases" DROP CONSTRAINT "FK_6f966c4f49d5d4ef10a01ed003d"`,
    );
    await queryRunner.query(
      `ALTER TABLE "clases" DROP CONSTRAINT "FK_e4ec9eceda84e3aebc05ffc1724"`,
    );
    await queryRunner.query(
      `ALTER TABLE "clases" DROP CONSTRAINT "FK_2b17307b1a6829b81d9749d1564"`,
    );
    await queryRunner.query(
      `ALTER TABLE "series_clase" DROP CONSTRAINT "FK_92418b8492d2418130eccb2348b"`,
    );
    await queryRunner.query(
      `ALTER TABLE "series_clase" DROP CONSTRAINT "FK_e4c8a2059bf2a1c7a78abef0e98"`,
    );
    await queryRunner.query(
      `ALTER TABLE "servicios" DROP CONSTRAINT "FK_310b7605f80ddc14ec7ef070700"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_b67db5d266c641a389f478f86d"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_260510ec5a87d2fc78b964f47d"`,
    );
    await queryRunner.query(`DROP TABLE "profesional_servicios"`);
    await queryRunner.query(
      `DROP INDEX "public"."IDX_b23c65e50a758245a33ee35fda"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_87b8888186ca9769c960e92687"`,
    );
    await queryRunner.query(`DROP TABLE "user_roles"`);
    await queryRunner.query(
      `DROP INDEX "public"."IDX_17022daf3f885f7d35423e9971"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_178199805b901ccd220ab7740e"`,
    );
    await queryRunner.query(`DROP TABLE "role_permissions"`);
    await queryRunner.query(
      `DROP INDEX "public"."IDX_a7838d2ba25be1342091b6695f"`,
    );
    await queryRunner.query(`DROP TABLE "refresh_tokens"`);
    await queryRunner.query(
      `DROP INDEX "public"."IDX_c0894d434365973f8b75935926"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_f9dcc79eed90f847db8a98a694"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_7a55be17bb6ca2db2e15d89395"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_92354bf32b67322c5d97c7515a"`,
    );
    await queryRunner.query(`DROP TABLE "reservas"`);
    await queryRunner.query(`DROP TYPE "public"."origen_accion"`);
    await queryRunner.query(`DROP TYPE "public"."estado_reserva"`);
    await queryRunner.query(`DROP TABLE "clientes"`);
    await queryRunner.query(
      `DROP INDEX "public"."IDX_672542e7497097eced3a8f6eb0"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_1990f08b7c326c02ff493e3ecb"`,
    );
    await queryRunner.query(`DROP TABLE "clases"`);
    await queryRunner.query(`DROP TYPE "public"."estado_clase"`);
    await queryRunner.query(`DROP TABLE "series_clase"`);
    await queryRunner.query(`DROP TABLE "servicios"`);
    await queryRunner.query(`DROP TYPE "public"."tipo_servicio"`);
    await queryRunner.query(`DROP TABLE "categorias"`);
    await queryRunner.query(`DROP TABLE "profesionales"`);
    await queryRunner.query(`DROP TABLE "users"`);
    await queryRunner.query(`DROP TABLE "roles"`);
    await queryRunner.query(`DROP TABLE "permissions"`);
  }
}
