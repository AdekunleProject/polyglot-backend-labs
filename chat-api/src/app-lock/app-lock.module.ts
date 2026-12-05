import { Module } from '@nestjs/common';
import { AuditModule } from '../audit/audit.module';
import { AppLockController } from './app-lock.controller';
import { AppLockService } from './app-lock.service';
import { ScanPermitService } from './scan-permit.service';

@Module({
  imports: [AuditModule],
  controllers: [AppLockController],
  providers: [AppLockService, ScanPermitService],
})
export class AppLockModule {}
