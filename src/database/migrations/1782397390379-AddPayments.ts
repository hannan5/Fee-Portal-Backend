import { MigrationInterface, QueryRunner } from "typeorm";

export class AddPayments1782397390379 implements MigrationInterface {
    name = 'AddPayments1782397390379'

    public async up(queryRunner: QueryRunner): Promise<void> {
        // Dedicated sequence for human-facing receipt numbers (RCPT-100001, ...).
        // Starting at 100001 gives a 6-digit number from the first receipt.
        await queryRunner.query(`CREATE SEQUENCE "receipt_no_seq" START WITH 100001 INCREMENT BY 1`);
        await queryRunner.query(`CREATE TYPE "public"."payments_method_enum" AS ENUM('CASH', 'CARD', 'UPI', 'BANK_TRANSFER', 'CHEQUE')`);
        await queryRunner.query(`CREATE TABLE "payments" ("id" SERIAL NOT NULL, "receipt_no" character varying NOT NULL, "student_id" integer NOT NULL, "collected_by" integer NOT NULL, "method" "public"."payments_method_enum" NOT NULL, "amount" numeric(10,2) NOT NULL, "note" text, "paid_at" TIMESTAMP WITH TIME ZONE NOT NULL, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "UQ_3b98272cba74c32fe41248e7e3d" UNIQUE ("receipt_no"), CONSTRAINT "PK_197ab7af18c93fbb0c9b28b4a59" PRIMARY KEY ("id"))`);
        await queryRunner.query(`ALTER TABLE "fees_records" ADD "payment_id" integer`);
        await queryRunner.query(`ALTER TABLE "payments" ADD CONSTRAINT "FK_9fd5d6ef620b0140a67ff2d95c4" FOREIGN KEY ("student_id") REFERENCES "students"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "payments" ADD CONSTRAINT "FK_c30d71dc38577724cd0e248dcc8" FOREIGN KEY ("collected_by") REFERENCES "admins"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "fees_records" ADD CONSTRAINT "FK_cda7f14adf8af487983d70a48e5" FOREIGN KEY ("payment_id") REFERENCES "payments"("id") ON DELETE SET NULL ON UPDATE NO ACTION`);
        // Speeds up reverse lookups (records belonging to a receipt).
        await queryRunner.query(`CREATE INDEX "IDX_fees_records_payment_id" ON "fees_records" ("payment_id")`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DROP INDEX "public"."IDX_fees_records_payment_id"`);
        await queryRunner.query(`ALTER TABLE "fees_records" DROP CONSTRAINT "FK_cda7f14adf8af487983d70a48e5"`);
        await queryRunner.query(`ALTER TABLE "payments" DROP CONSTRAINT "FK_c30d71dc38577724cd0e248dcc8"`);
        await queryRunner.query(`ALTER TABLE "payments" DROP CONSTRAINT "FK_9fd5d6ef620b0140a67ff2d95c4"`);
        await queryRunner.query(`ALTER TABLE "fees_records" DROP COLUMN "payment_id"`);
        await queryRunner.query(`DROP TABLE "payments"`);
        await queryRunner.query(`DROP TYPE "public"."payments_method_enum"`);
        await queryRunner.query(`DROP SEQUENCE "receipt_no_seq"`);
    }

}
