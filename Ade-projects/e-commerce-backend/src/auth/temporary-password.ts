export const DEFAULT_TEMP_PASSWORD_HOURS = 72;

/** When a temporary password stops working, counted from now. */
export function temporaryPasswordExpiry(hours: number, now = new Date()): Date {
  return new Date(now.getTime() + hours * 60 * 60 * 1000);
}

/**
 * An emailed temporary password only works for a limited time. Once the person
 * has chosen their own password (mustChangePassword is false) there is nothing
 * left to expire.
 */
export function isTemporaryPasswordExpired(
  user: { mustChangePassword?: boolean; temporaryPasswordExpiresAt?: Date | null },
  now = new Date(),
): boolean {
  if (!user.mustChangePassword || !user.temporaryPasswordExpiresAt) return false;
  return user.temporaryPasswordExpiresAt.getTime() <= now.getTime();
}
