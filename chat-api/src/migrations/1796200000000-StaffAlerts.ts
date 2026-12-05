import { MigrationInterface, QueryRunner } from 'typeorm';

/** An inbox for staff: alerts stay here even when the phone was off or had no push. */
export class StaffAlerts1796200000000 implements MigrationInterface {
  name = 'StaffAlerts1796200000000';

  public async up(q: QueryRunner): Promise<void> {
    await q.query(
      `CREATE TABLE "staff_alerts" (
        "id" SERIAL NOT NULL,
        "userId" integer NOT NULL,
        "event" character varying(60) NOT NULL,
        "title" character varying(120) NOT NULL,
        "body" character varying(500) NOT NULL,
        "data" jsonb NOT NULL DEFAULT '{}',
        "readAt" TIMESTAMP WITH TIME ZONE,
        "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_staff_alerts" PRIMARY KEY ("id"),
        CONSTRAINT "FK_staff_alerts_user" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE
      )`,
    );
    await q.query(`CREATE INDEX "IDX_staff_alerts_user" ON "staff_alerts" ("userId", "id" DESC)`);
  }

  public async down(q: QueryRunner): Promise<void> {
    await q.query(`DROP TABLE "staff_alerts"`);
  }
}
