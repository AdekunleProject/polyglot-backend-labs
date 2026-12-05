import { MigrationInterface, QueryRunner } from 'typeorm';

/** A short-lived, single-use proof that the person just confirmed with their passcode or password before scanning a QR code. */
export class ScanPermits1796100000000 implements MigrationInterface {
  name = 'ScanPermits1796100000000';

  public async up(q: QueryRunner): Promise<void> {
    await q.query(
      `CREATE TABLE "scan_permits" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "userId" integer NOT NULL,
        "sessionId" uuid,
        "expiresAt" TIMESTAMP WITH TIME ZONE NOT NULL,
        CONSTRAINT "PK_scan_permits" PRIMARY KEY ("id"),
        CONSTRAINT "FK_scan_permits_user" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE
      )`,
    );
    await q.query(`CREATE INDEX "IDX_scan_permits_expires" ON "scan_permits" ("expiresAt")`);
  }

  public async down(q: QueryRunner): Promise<void> {
    await q.query(`DROP TABLE "scan_permits"`);
  }
}
