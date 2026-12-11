import { MigrationInterface, QueryRunner } from 'typeorm';

export class TokenVersion1796999292380 implements MigrationInterface {
  name = 'TokenVersion1796999292380';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "users" ADD "token_version" integer NOT NULL DEFAULT '0'`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "users" DROP COLUMN "token_version"`);
  }
}
