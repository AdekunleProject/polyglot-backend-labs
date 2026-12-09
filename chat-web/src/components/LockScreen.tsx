import { useState, type FormEvent } from 'react';
import { LuLock } from 'react-icons/lu';
import { api, ApiError } from '../api';
import { Button, Field, Logo } from './ui';

export function LockScreen({ onUnlock }: { onUnlock: () => void }) {
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try { await api.unlock(code); onUnlock(); } catch (err) { setError(err instanceof ApiError ? err.message : 'Could not unlock.'); setCode(''); setBusy(false); }
  }
  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center bg-deep px-5">
      <form onSubmit={submit} className="w-full max-w-xs text-center text-white">
        <div className="mb-5 flex justify-center"><Logo size={48} /></div>
        <h1 className="font-display text-2xl font-semibold">Harlim Chat is locked</h1>
        <p className="mt-1 text-sm text-white/65">Enter your app passcode to continue.</p>
        <div className="mt-6 text-left">
          <Field label="Passcode" type="password" inputMode="numeric" maxLength={8} autoFocus value={code} onChange={(e) => setCode(e.target.value)} error={error} />
        </div>
        <Button type="submit" className="mt-4 w-full" busy={busy} disabled={code.length < 4}><LuLock /> Unlock</Button>
      </form>
    </div>
  );
}
