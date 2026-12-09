import { useEffect, useState, type FormEvent } from 'react';
import { LuLaptop, LuLock, LuLogOut, LuMonitor, LuMoon, LuSmartphone, LuSun } from 'react-icons/lu';
import { api, ApiError, type AppLockStatus, type SessionRow } from '../api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { fullName, timeAgo } from '../lib/format';
import { useTheme, type Theme } from '../lib/theme';
import { Avatar, Button, Field, PageHeader, Sheet } from '../components/ui';

const ROLE: Record<string, string> = { customer: 'Customer', manager: 'Manager', admin: 'Admin', superadmin: 'Super admin' };

function PasscodeSheet({ mode, onClose, onDone }: { mode: 'on' | 'off'; onClose: () => void; onDone: () => void }) {
  const toast = useToast();
  const [value, setValue] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      if (mode === 'on') await api.lockEnable(value); else await api.lockDisable(value);
      toast.success(mode === 'on' ? 'App lock is on' : 'App lock is off');
      onDone();
      onClose();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Something went wrong.');
      setBusy(false);
    }
  }
  return (
    <Sheet title={mode === 'on' ? 'Set an app passcode' : 'Turn off app lock'} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <Field label={mode === 'on' ? 'New passcode' : 'Current passcode'} type="password" inputMode="numeric" maxLength={8} autoFocus value={value} onChange={(e) => setValue(e.target.value)} error={error} hint={mode === 'on' ? '4 to 8 digits. You’ll also use it to confirm scans and payments.' : undefined} />
        <Button type="submit" className="w-full" busy={busy} disabled={value.length < 4}>{mode === 'on' ? 'Turn on' : 'Turn off'}</Button>
      </form>
    </Sheet>
  );
}

export function SettingsPage({ onLock }: { onLock: () => void }) {
  const { user, logout } = useAuth();
  const [theme, setTheme] = useTheme();
  const [lock, setLock] = useState<AppLockStatus | null>(null);
  const [sheet, setSheet] = useState<'on' | 'off' | null>(null);
  const [sessions, setSessions] = useState<SessionRow[]>([]);

  const loadLock = () => { void api.lockStatus().then(setLock).catch(() => setLock({ enabled: false })); };
  useEffect(() => { loadLock(); void api.sessions().then(setSessions).catch(() => undefined); }, []);

  async function revoke(id: string) {
    await api.revokeSession(id);
    setSessions((l) => l.filter((s) => s.id !== id));
  }
  if (!user) return null;

  const themes: { id: Theme; label: string; icon: React.ReactNode }[] = [
    { id: 'system', label: 'System', icon: <LuMonitor /> }, { id: 'light', label: 'Light', icon: <LuSun /> }, { id: 'dark', label: 'Dark', icon: <LuMoon /> },
  ];
  const card = 'rounded-2xl border border-line bg-surface p-5';

  return (
    <div className="scroll-thin h-full overflow-y-auto">
      <PageHeader max="max-w-2xl" title="Settings" />
      <div className="mx-auto max-w-2xl space-y-5 px-5 pb-10 lg:px-8">
        <section className={`${card} flex items-center gap-4`}>
          <Avatar person={user} size={56} />
          <div className="min-w-0 flex-1">
            <p className="truncate font-display text-xl font-semibold text-ink">{fullName(user)}</p>
            <p className="truncate text-sm text-mute">{user.email}</p>
          </div>
          <span className="rounded-full bg-sent-soft px-3 py-1 text-xs font-semibold text-brand">{ROLE[user.role]}</span>
        </section>

        <section className={card} aria-label="App lock">
          <div className="flex items-start gap-3">
            <span className="mt-0.5 text-xl text-brand"><LuLock /></span>
            <div className="min-w-0 flex-1">
              <h2 className="text-base font-semibold text-ink">App lock</h2>
              <p className="mt-0.5 text-sm text-mute">{lock?.enabled ? 'On. You confirm with this passcode before scanning a code or paying from one.' : 'Off. Scans and code payments ask for your account password instead.'}</p>
            </div>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            {lock?.enabled ? (<>
              <Button tone="quiet" onClick={() => { void api.lockNow(); onLock(); }}>Lock now</Button>
              <Button tone="quiet" onClick={() => setSheet('off')}>Turn off</Button>
            </>) : <Button onClick={() => setSheet('on')} disabled={!lock}>Set a passcode</Button>}
          </div>
        </section>

        <section className={card} aria-label="Appearance">
          <h2 className="mb-3 text-base font-semibold text-ink">Appearance</h2>
          <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Theme">
            {themes.map((t) => (
              <button key={t.id} role="radio" aria-checked={theme === t.id} onClick={() => setTheme(t.id)}
                className={`flex h-11 items-center justify-center gap-2 rounded-xl border text-sm font-medium transition ${theme === t.id ? 'border-brand bg-sent-soft text-brand' : 'border-line text-ink-soft hover:bg-raised'}`}>{t.icon}{t.label}</button>
            ))}
          </div>
        </section>

        <section className={card} aria-label="Devices">
          <h2 className="mb-3 text-base font-semibold text-ink">Signed-in devices</h2>
          <ul className="divide-y divide-line">
            {sessions.map((s) => (
              <li key={s.id} className="flex items-center gap-3 py-3">
                <span className="text-xl text-ink-soft">{/web|mac|windows/i.test(s.deviceName ?? '') ? <LuLaptop /> : <LuSmartphone />}</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium text-ink">{s.deviceName ?? 'Unknown device'}{s.current && <span className="ml-2 rounded-full bg-success-soft px-2 py-0.5 text-xs font-semibold text-success">This device</span>}</span>
                  <span className="text-xs text-mute">Signed in {timeAgo(s.createdAt)}</span>
                </span>
                {!s.current && <button onClick={() => void revoke(s.id)} className="text-sm font-semibold text-danger hover:underline">Sign out</button>}
              </li>
            ))}
          </ul>
        </section>

        <Button tone="quiet" className="w-full" onClick={() => void logout()}><LuLogOut /> Sign out</Button>
      </div>
      {sheet && <PasscodeSheet mode={sheet} onClose={() => setSheet(null)} onDone={loadLock} />}
    </div>
  );
}
