import { Injectable, Logger } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { PushService } from '../devices/push.service';
import { RealtimeService } from '../realtime/realtime.service';
import { StaffAlertEvent, audienceFor } from './staff-alerts.policy';

interface Alert {
  title: string;
  body: string;
  data?: Record<string, unknown>;
  /** The person who did it. They are not told about their own action. */
  actorId?: number;
}

export interface AlertRow {
  id: number;
  event: string;
  title: string;
  body: string;
  data: Record<string, unknown>;
  readAt: Date | null;
  createdAt: Date;
}

/**
 * Tells the right staff about what happened. Every alert is saved in the
 * person's inbox first, so it is there when they open the app even if the push
 * never arrived, then sent live to open apps and as a phone notification.
 * notify() never throws: an alert problem must not break the action itself.
 */
@Injectable()
export class StaffAlertsService {
  private readonly logger = new Logger(StaffAlertsService.name);

  constructor(
    @InjectDataSource() private readonly db: DataSource,
    private readonly realtime: RealtimeService,
    private readonly push: PushService,
  ) {}

  async notify(event: StaffAlertEvent, alert: Alert): Promise<void> {
    try {
      const people = (await this.db.query(
        `SELECT id FROM users
         WHERE role::text = ANY($1::text[]) AND "isActive" = true AND "deletedAt" IS NULL AND id <> $2`,
        [audienceFor(event), alert.actorId ?? 0],
      )) as { id: number }[];
      if (people.length === 0) return;
      const saved = (await this.db.query(
        `INSERT INTO staff_alerts ("userId", event, title, body, data)
         SELECT unnest($1::int[]), $2, $3, $4, $5::jsonb RETURNING id, "userId"`,
        [people.map((p) => p.id), event, alert.title, alert.body, JSON.stringify(alert.data ?? {})],
      )) as { id: number; userId: number }[];
      for (const row of saved) {
        this.realtime.emitToUsers([row.userId], 'staff:alert', {
          id: row.id,
          event,
          title: alert.title,
          body: alert.body,
          data: alert.data ?? {},
        });
        void this.push.send(row.userId, alert.title, alert.body, { type: 'staff', event, alertId: row.id, ...alert.data });
      }
    } catch (error) {
      this.logger.warn(`Could not send a staff alert: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  async list(userId: number, unreadOnly: boolean, limit: number) {
    const items = (await this.db.query(
      `SELECT id, event, title, body, data, "readAt", "createdAt" FROM staff_alerts
       WHERE "userId" = $1 AND ($2::boolean = false OR "readAt" IS NULL)
       ORDER BY id DESC LIMIT $3`,
      [userId, unreadOnly, limit],
    )) as AlertRow[];
    const unread = (await this.db.query(
      `SELECT COUNT(*)::int AS total FROM staff_alerts WHERE "userId" = $1 AND "readAt" IS NULL`,
      [userId],
    )) as { total: number }[];
    return { unread: unread[0].total, items };
  }

  async markRead(userId: number, ids?: number[]) {
    const rows = (await this.db.query(
      `WITH done AS (
         UPDATE staff_alerts SET "readAt" = now()
         WHERE "userId" = $1 AND "readAt" IS NULL AND ($2::int[] IS NULL OR id = ANY($2::int[]))
         RETURNING id
       ) SELECT COUNT(*)::int AS total FROM done`,
      [userId, ids && ids.length > 0 ? ids : null],
    )) as { total: number }[];
    return { marked: rows[0].total };
  }
}
