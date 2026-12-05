import { BadRequestException, ConflictException, Injectable, UnauthorizedException } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import * as bcrypt from 'bcrypt';
import { DataSource } from 'typeorm';
import type { AuthUser } from '../auth/auth-user.type';
import { AppLockService } from './app-lock.service';
import type { ScanPermitDto } from './dto/app-lock.dto';

export const SCAN_PERMIT_SECONDS = 120;

/**
 * Before any scan the person confirms who they are. A phone with the app lock
 * on answers with its passcode (or Face ID or fingerprint, which the phone
 * checks itself). A device without one uses the account password. The reply
 * is a permit that works once, for two minutes, on this device only.
 */
@Injectable()
export class ScanPermitService {
  constructor(
    @InjectDataSource() private readonly db: DataSource,
    private readonly lock: AppLockService,
  ) {}

  async issue(user: AuthUser, dto: ScanPermitDto) {
    const lockOn = user.sid ? (await this.lock.status(user)).enabled : false;
    if (lockOn) {
      if (dto.biometric) await this.lock.confirmBiometric(user);
      else if (dto.passcode) await this.lock.confirm(user, dto.passcode);
      else throw new BadRequestException('Enter your app passcode.');
    } else {
      const found = (await this.db.query(`SELECT password FROM users WHERE id = $1`, [user.id])) as {
        password: string | null;
      }[];
      const hash = found[0]?.password;
      if (!hash) {
        throw new ConflictException('Turn on the app lock or set an account password before you can scan.');
      }
      if (!dto.password) throw new BadRequestException('Enter your account password.');
      if (!(await bcrypt.compare(dto.password, hash))) throw new UnauthorizedException('Wrong password');
    }
    await this.db.query(`DELETE FROM scan_permits WHERE "expiresAt" < now()`);
    const rows = (await this.db.query(
      `INSERT INTO scan_permits ("userId", "sessionId", "expiresAt")
       VALUES ($1, $2, now() + ($3 || ' seconds')::interval) RETURNING id`,
      [user.id, user.sid ?? null, String(SCAN_PERMIT_SECONDS)],
    )) as { id: string }[];
    return { permit: rows[0].id, expiresInSeconds: SCAN_PERMIT_SECONDS };
  }
}
