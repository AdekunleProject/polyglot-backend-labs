import { useEffect, useState, type FormEvent } from 'react';
import { LuShieldCheck } from 'react-icons/lu';
import { api, ApiError } from '../api';
import { Button, Field, Sheet, Spinner } from './ui';

/**
 * Asks for the app passcode (or the account password when there is no app
 * lock) before anything is scanned. On success it hands back a single-use
 * permit that the scan or payment request carries.
 */
export function ConfirmSheet({ reason, onPermit, onClose }: { reason: string; onPermit: (permit: string) => void; onClose: () => void }) {
  const [lockOn, setLockOn] = useState<boolean | null>(null);
  const [secret, setSecret] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => { api.lockStatus().then((s) => setLockOn(s.enabled)).catch(() => setLockOn(false)); }, []);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const permit = await api.scanPermit(lockOn ? { passcode: secret } : { password: secret });
      onPermit(permit);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Something went wrong. Try again.');
      setBusy(false);
    }
  }

  return (
    <Sheet title="Confirm it’s you" onClose={onClose}>
      {lockOn === null ? (
        <div className="flex justify-center py-10 text-2xl text-brand"><Spinner /></div>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          <div className="flex items-start gap-3 rounded-xl bg-sent-soft p-3.5 text-sm text-ink">
            <LuShieldCheck className="mt-0.5 shrink-0 text-lg text-brand" />
            <p>{reason} You’ll confirm each time, so nobody can scan from an unlocked screen.</p>
          </div>
          <Field
            label={lockOn ? 'App passcode' : 'Account password'}
            type="password"
            inputMode={lockOn ? 'numeric' : undefined}
            autoComplete={lockOn ? 'off' : 'current-password'}
            autoFocus
            value={secret}
            onChange={(e) => setSecret(e.target.value)}
            error={error}
            hint={lockOn ? undefined : 'You have no app passcode yet, so we use your account password.'}
          />
          <Button type="submit" className="w-full" busy={busy} disabled={!secret}>Confirm</Button>
        </form>
      )}
    </Sheet>
  );
}
