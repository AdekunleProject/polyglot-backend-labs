import { useEffect, useState } from 'react';
import { LuQrCode, LuRefreshCw, LuScanLine, LuSearch } from 'react-icons/lu';
import { api, type ContactCode, type Person } from '../api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { fullName } from '../lib/format';
import { go } from '../lib/route';
import { QrCode } from '../components/QrCode';
import { ScanFlow } from '../components/ScanFlow';
import { Avatar, Button, PageHeader, Spinner } from '../components/ui';

export function ContactsPage() {
  const { user } = useAuth();
  const toast = useToast();
  const [code, setCode] = useState<ContactCode | null>(null);
  const [scanning, setScanning] = useState(false);
  const [q, setQ] = useState('');
  const [found, setFound] = useState<Person[] | null>(null);

  useEffect(() => { api.myCode().then(setCode).catch(() => toast.error('Could not load your code.')); }, [toast]);

  useEffect(() => {
    if (q.trim().length < 2) { setFound(null); return; }
    const t = setTimeout(() => { api.people(q.trim()).then(setFound).catch(() => setFound([])); }, 250);
    return () => clearTimeout(t);
  }, [q]);

  async function reset() {
    setCode(await api.resetCode());
    toast.success('New code ready. The old one no longer works.');
  }
  async function toggle() {
    if (!code) return;
    await api.setQrEnabled(!code.enabled);
    setCode({ ...code, enabled: !code.enabled });
  }
  async function open(p: Person) {
    const c = await api.openDirect(p.id);
    go('chats', c.id);
  }

  return (
    <div className="scroll-thin h-full overflow-y-auto">
      <PageHeader max="max-w-5xl" title="Contacts" />
      <div className="mx-auto grid max-w-5xl gap-6 px-5 pb-10 lg:grid-cols-[22rem_1fr] lg:px-8">
        <section aria-label="My code" className="self-start overflow-hidden rounded-3xl bg-deep text-white shadow-card">
          <div className="p-6 pb-5">
            <div className="mb-5 flex items-center gap-3">
              {user && <Avatar person={user} size={44} />}
              <div className="min-w-0">
                <p className="truncate font-display text-lg font-semibold">{user ? fullName(user) : ''}</p>
                <p className="text-sm text-white/65">@{user?.username}</p>
              </div>
            </div>
            <div className="mx-auto flex aspect-square w-full max-w-[17rem] items-center justify-center rounded-2xl bg-white p-3">
              {!code ? <Spinner className="text-2xl text-ink" /> : code.enabled ? <QrCode value={code.payload} size={248} /> : (
                <p className="px-6 text-center text-sm font-medium text-[#3d5568]">Your code is switched off. Turn it on so friends can add you or pay you.</p>
              )}
            </div>
            <p className="mt-4 text-center text-sm text-white/70">Friends scan this to chat with you or send you money.</p>
          </div>
          <div className="flex border-t border-white/10">
            <button onClick={reset} className="flex flex-1 items-center justify-center gap-2 py-3.5 text-sm font-medium text-white/85 transition hover:bg-white/5"><LuRefreshCw /> New code</button>
            <button onClick={toggle} className="flex flex-1 items-center justify-center gap-2 border-l border-white/10 py-3.5 text-sm font-medium text-white/85 transition hover:bg-white/5"><LuQrCode /> {code?.enabled === false ? 'Turn on' : 'Turn off'}</button>
          </div>
        </section>

        <div className="space-y-5">
          <Button className="w-full sm:w-auto" onClick={() => setScanning(true)}><LuScanLine /> Scan a code</Button>
          <section aria-label="Find people">
            <label className="flex h-11 items-center gap-2 rounded-xl border border-line bg-surface px-3.5 text-mute focus-within:border-brand focus-within:ring-2 focus-within:ring-brand/25">
              <LuSearch aria-hidden="true" />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find people by name or username" aria-label="Find people" className="h-full flex-1 bg-transparent text-[15px] text-ink placeholder:text-mute focus:outline-none" />
            </label>
            {found && (
              <ul className="mt-3 divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface">
                {found.length === 0 && <li className="p-4 text-sm text-mute">No one found for “{q}”.</li>}
                {found.map((p) => (
                  <li key={p.id}>
                    <button onClick={() => void open(p)} className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-raised">
                      <Avatar person={p} size={40} />
                      <span className="min-w-0"><span className="block truncate font-medium text-ink">{fullName(p)}</span><span className="text-sm text-mute">@{p.username}</span></span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
      {scanning && <ScanFlow mode="contact" onClose={() => setScanning(false)} />}
    </div>
  );
}
