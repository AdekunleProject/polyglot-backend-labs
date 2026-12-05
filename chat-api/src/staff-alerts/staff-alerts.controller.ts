import { Body, Controller, Get, HttpCode, Post, Query, UseGuards } from '@nestjs/common';
import type { AuthUser } from '../auth/auth-user.type';
import { CurrentUser } from '../auth/current-user.decorator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { Role } from '../common/enums/role.enum';
import { ListStaffAlertsQueryDto, MarkReadDto } from './dto/staff-alerts.dto';
import { StaffAlertsService } from './staff-alerts.service';

/** Each staff member's own inbox of alerts. See staff-alerts.policy.ts for who gets which. */
@Controller('staff-alerts')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.MANAGER, Role.ADMIN, Role.SUPERADMIN)
export class StaffAlertsController {
  constructor(private readonly alerts: StaffAlertsService) {}

  @Get()
  list(@CurrentUser() user: AuthUser, @Query() query: ListStaffAlertsQueryDto) {
    return this.alerts.list(user.id, query.unreadOnly ?? false, query.limit);
  }

  @Post('read')
  @HttpCode(200)
  read(@CurrentUser() user: AuthUser, @Body() dto: MarkReadDto) {
    return this.alerts.markRead(user.id, dto.ids);
  }
}
