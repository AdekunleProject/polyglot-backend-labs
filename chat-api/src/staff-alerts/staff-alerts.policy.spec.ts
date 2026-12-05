import { Role } from '../common/enums/role.enum';
import { ALERT_AUDIENCE, StaffAlertEvent, hearsAbout } from './staff-alerts.policy';

describe('who hears about what', () => {
  it('sends new reports to managers only, and verified ones to admins only', () => {
    expect(hearsAbout(Role.MANAGER, 'report.new')).toBe(true);
    expect(hearsAbout(Role.ADMIN, 'report.new')).toBe(false);
    expect(hearsAbout(Role.SUPERADMIN, 'report.new')).toBe(false);
    expect(hearsAbout(Role.ADMIN, 'report.verified')).toBe(true);
    expect(hearsAbout(Role.MANAGER, 'report.verified')).toBe(false);
  });

  it('keeps money alerts away from managers and lets the superadmin oversee them', () => {
    for (const event of ['wallet.frozen', 'wallet.unfrozen', 'wallet.reversed', 'wallet.books_do_not_balance'] as StaffAlertEvent[]) {
      expect(hearsAbout(Role.MANAGER, event)).toBe(false);
      expect(hearsAbout(Role.ADMIN, event)).toBe(true);
      expect(hearsAbout(Role.SUPERADMIN, event)).toBe(true);
    }
  });

  it('tells only the superadmin about changes to the team', () => {
    for (const event of ['staff.created', 'staff.role_changed'] as StaffAlertEvent[]) {
      expect(ALERT_AUDIENCE[event]).toEqual([Role.SUPERADMIN]);
    }
  });

  it('never sends anything to ordinary users', () => {
    for (const roles of Object.values(ALERT_AUDIENCE)) expect(roles).not.toContain(Role.USER);
  });
});
