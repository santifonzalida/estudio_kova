import { MigrationInterface, QueryRunner } from 'typeorm';

export class SesionPersistente1796955101829 implements MigrationInterface {
  name = 'SesionPersistente1796955101829';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "refresh_tokens" ADD "persistente" boolean NOT NULL DEFAULT true`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "refresh_tokens" DROP COLUMN "persistente"`,
    );
  }
}
