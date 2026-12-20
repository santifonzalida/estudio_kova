import { MigrationInterface, QueryRunner } from 'typeorm';

export class UsuarioDebeCambiarPassword1797803794005 implements MigrationInterface {
  name = 'UsuarioDebeCambiarPassword1797803794005';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "users" ADD "debe_cambiar_password" boolean NOT NULL DEFAULT false`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "users" DROP COLUMN "debe_cambiar_password"`,
    );
  }
}
