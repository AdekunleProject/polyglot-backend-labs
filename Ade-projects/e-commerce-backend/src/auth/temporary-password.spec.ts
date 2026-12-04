import {
  isTemporaryPasswordExpired,
  temporaryPasswordExpiry,
} from './temporary-password';

describe('temporary password expiry', () => {
  const now = new Date('2026-12-04T10:00:00Z');

  it('expires 72 hours after it is issued', () => {
    expect(temporaryPasswordExpiry(72, now).toISOString()).toBe('2026-12-07T10:00:00.000Z');
  });

  it('is still valid just before the deadline and expired at it', () => {
    const expires = temporaryPasswordExpiry(72, now);
    const user = { mustChangePassword: true, temporaryPasswordExpiresAt: expires };
    expect(isTemporaryPasswordExpired(user, new Date(expires.getTime() - 1))).toBe(false);
    expect(isTemporaryPasswordExpired(user, expires)).toBe(true);
  });

  it('never expires once the person has chosen their own password', () => {
    const user = { mustChangePassword: false, temporaryPasswordExpiresAt: new Date(0) };
    expect(isTemporaryPasswordExpired(user, now)).toBe(false);
  });

  it('does not expire accounts created before this rule existed', () => {
    expect(isTemporaryPasswordExpired({ mustChangePassword: true }, now)).toBe(false);
    expect(
      isTemporaryPasswordExpired({ mustChangePassword: true, temporaryPasswordExpiresAt: null }, now),
    ).toBe(false);
  });
});
