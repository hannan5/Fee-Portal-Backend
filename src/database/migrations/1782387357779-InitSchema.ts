import { MigrationInterface, QueryRunner } from "typeorm";

export class InitSchema1782387357779 implements MigrationInterface {
    name = 'InitSchema1782387357779'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TYPE "public"."admins_role_enum" AS ENUM('STAFF', 'OWNER')`);
        await queryRunner.query(`CREATE TABLE "admins" ("id" SERIAL NOT NULL, "email" character varying NOT NULL, "password" character varying NOT NULL, "role" "public"."admins_role_enum" NOT NULL DEFAULT 'STAFF', CONSTRAINT "UQ_051db7d37d478a69a7432df1479" UNIQUE ("email"), CONSTRAINT "PK_e3b38270c97a854c48d2e80874e" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TABLE "students" ("id" SERIAL NOT NULL, "fullName" character varying NOT NULL, "fatherName" character varying NOT NULL, "phone" character varying NOT NULL, "class" character varying NOT NULL, "fee" numeric(10,2) NOT NULL, "is_active" boolean NOT NULL DEFAULT true, "enrolled_date" date NOT NULL, CONSTRAINT "PK_7d7f07271ad4ce999880713f05e" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TYPE "public"."fees_records_status_enum" AS ENUM('PAID', 'PENDING', 'OVERDUE')`);
        await queryRunner.query(`CREATE TABLE "fees_records" ("id" SERIAL NOT NULL, "student_id" integer NOT NULL, "month" integer NOT NULL, "year" integer NOT NULL, "amount_paid" numeric(10,2) NOT NULL, "status" "public"."fees_records_status_enum" NOT NULL DEFAULT 'PENDING', "paid_at" TIMESTAMP WITH TIME ZONE, CONSTRAINT "UQ_a41436f91a97c8f972d023fce28" UNIQUE ("student_id", "month", "year"), CONSTRAINT "PK_02ccd3e1997725b00785f189258" PRIMARY KEY ("id"))`);
        await queryRunner.query(`ALTER TABLE "fees_records" ADD CONSTRAINT "FK_a9bef6b7f5b788de073ddba20bc" FOREIGN KEY ("student_id") REFERENCES "students"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "fees_records" DROP CONSTRAINT "FK_a9bef6b7f5b788de073ddba20bc"`);
        await queryRunner.query(`DROP TABLE "fees_records"`);
        await queryRunner.query(`DROP TYPE "public"."fees_records_status_enum"`);
        await queryRunner.query(`DROP TABLE "students"`);
        await queryRunner.query(`DROP TABLE "admins"`);
        await queryRunner.query(`DROP TYPE "public"."admins_role_enum"`);
    }

}
