import { Role } from '../common/enums/role.enum';

/**
 * Who is told about what. Each staff role hears about the work that is theirs:
 * managers check evidence, admins decide and handle money, and the superadmin
 * oversees, so they also hear about money and changes to the team.
 * The person who did the thing is never told about their own action.
 */
export type StaffAlertEvent =
  | 'report.new'
  | 'report.verified'
  | 'wallet.frozen'
  | 'wallet.unfrozen'
  | 'wallet.reversed'
  | 'wallet.books_do_not_balance'
  | 'staff.created'
  | 'staff.role_changed';

export const ALERT_AUDIENCE: Record<StaffAlertEvent, Role[]> = {
  'report.new': [Role.MANAGER],
  'report.verified': [Role.ADMIN],
  'wallet.frozen': [Role.ADMIN, Role.SUPERADMIN],
  'wallet.unfrozen': [Role.ADMIN, Role.SUPERADMIN],
  'wallet.reversed': [Role.ADMIN, Role.SUPERADMIN],
  'wallet.books_do_not_balance': [Role.ADMIN, Role.SUPERADMIN],
  'staff.created': [Role.SUPERADMIN],
  'staff.role_changed': [Role.SUPERADMIN],
};

export const audienceFor = (event: StaffAlertEvent): Role[] => ALERT_AUDIENCE[event];

/** Whether someone with this role is told about this event. */
export const hearsAbout = (role: Role, event: StaffAlertEvent): boolean => audienceFor(event).includes(role);
