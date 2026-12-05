import { CanActivate, ExecutionContext, HttpException, Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import type { AuthUser } from '../auth/auth-user.type';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Scanning a QR code (adding a contact, opening chats on a laptop, paying)
 * needs a fresh confirmation with the app passcode or account password. On by
 * default; off in tests unless REQUIRE_SCAN_CONFIRM=true; REQUIRE_SCAN_CONFIRM=false
 * switches it off anywhere.
 */
export function scanConfirmRequired(env: NodeJS.ProcessEnv = process.env): boolean {
  const setting = env.REQUIRE_SCAN_CONFIRM;
  if (setting === 'true') return true;
  if (setting === 'false') return false;
  return env.NODE_ENV !== 'test';
}

async function hasPermit(db: DataSource, context: ExecutionContext, consume: boolean): Promise<boolean> {
  if (!scanConfirmRequired()) return true;
  const request = context
    .switchToHttp()
    .getRequest<{ user?: AuthUser; headers: Record<string, string | string[] | undefined> }>();
  const header = request.headers['x-scan-permit'];
  const id = typeof header === 'string' ? header : '';
  const user = request.user;
  if (user && UUID.test(id)) {
    const params = [id, user.id, user.sid ?? null];
    const rows = (await db.query(
      consume
        ? `WITH used AS (
             DELETE FROM scan_permits
             WHERE id = $1 AND "userId" = $2 AND "sessionId" IS NOT DISTINCT FROM $3 AND "expiresAt" > now()
             RETURNING id
           ) SELECT id FROM used`
        : `SELECT id FROM scan_permits
           WHERE id = $1 AND "userId" = $2 AND "sessionId" IS NOT DISTINCT FROM $3 AND "expiresAt" > now()`,
      params,
    )) as unknown[];
    if (rows.length > 0) return true;
  }
  throw new HttpException(
    {
      statusCode: 428,
      error: 'Confirmation required',
      message: 'Confirm with your app passcode or password first (POST /app-lock/scan-permit), then send the permit in the X-Scan-Permit header.',
    },
    428,
  );
}

/** Put after JwtAuthGuard. Uses up the permit, so each scan needs its own confirmation. */
@Injectable()
export class ScanPermitGuard implements CanActivate {
  constructor(@InjectDataSource() private readonly db: DataSource) {}

  canActivate(context: ExecutionContext) {
    return hasPermit(this.db, context, true);
  }
}

/** Only checks the permit without using it, for the look-up step before a payment. */
@Injectable()
export class ScanPermitCheckGuard implements CanActivate {
  constructor(@InjectDataSource() private readonly db: DataSource) {}

  canActivate(context: ExecutionContext) {
    return hasPermit(this.db, context, false);
  }
}
