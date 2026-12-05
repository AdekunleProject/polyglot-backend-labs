import { Module } from '@nestjs/common';
import { DevicesModule } from '../devices/devices.module';
import { StaffAlertsController } from './staff-alerts.controller';
import { StaffAlertsService } from './staff-alerts.service';

@Module({
  imports: [DevicesModule],
  controllers: [StaffAlertsController],
  providers: [StaffAlertsService],
  exports: [StaffAlertsService],
})
export class StaffAlertsModule {}
