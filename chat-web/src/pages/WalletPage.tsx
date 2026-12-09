import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { LuArrowDownLeft, LuArrowUpRight, LuPlus, LuReceipt, LuScanLine } from 'react-icons/lu';
import { api, ApiError, type WalletInfo, type WalletTx } from '../api';
import { useData } from '../context/DataContext';
import { useToast } from '../context/ToastContext';
import { fullName, money, timeAgo, toKobo } from '../lib/format';
import { ScanFlow } from '../components/ScanFlow';
import { Button, Empty, Field, PageHeader, Sheet, Spinner } from '../components/ui';

function FundSheet({ onClose, onDone }: { onClose: () => void; onDone: () => void }) {
  const toast = useToast();
  const [amount, setAmount] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function submit(e: FormEvent) {
    e.preventDefault();
    const value = Number(amount);
    if (!value || value <= 0) { setError('Enter an amount greater than zero.'); return; }
    setBusy(true);
    try {
      const r = await api.fund(toKobo(value));
      if (r.authorizationUrl) window.open(r.authorizationUrl, '_blank', 'noopener');
      else toast.success(`${money(toKobo(value))} added to your wallet`);
      onDone();
      onClose();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not start the top-up.');
      setBusy(false);
    }
  }
  return (
    <Sheet title="Add money" onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <Field label="Amount (₦)" type="number" inputMode="decimal" min="100" step="0.01" autoFocus value={amount} onChange={(e) => setAmount(e.target.value)} error={error} hint="You’ll finish the payment on the card page." />
        <Button type="submit" className="w-full" busy={busy}>Continue</Button>
      </form>
    </Sheet>
  );
}

export function WalletPage() {
  const { walletVersion } = useData();
  const [wallet, setWallet] = useState<WalletInfo | null>(null);
  const [items, setItems] = useState<WalletTx[] | null>(null);
  const [funding, setFunding] = useState(false);
  const [scanning, setScanning] = useState(false);

  const load = useCallback(() => {
    void api.wallet().then(setWallet).catch(() => undefined);
    void api.transactions().then((p) => setItems(p.items)).catch(() => setItems([]));
  }, []);
  useEffect(load, [load, walletVersion]);

  return (
    <div className="scroll-thin h-full overflow-y-auto">
      <PageHeader max="max-w-3xl" title="Wallet" />
      <div className="mx-auto max-w-3xl space-y-6 px-5 pb-10 lg:px-8">
        <section className="rounded-3xl bg-deep p-6 text-white shadow-card">
          <p className="text-sm text-white/65">Available balance</p>
          <p className="mt-1 font-display text-5xl font-semibold tracking-tight text-saffron">{wallet ? money(wallet.balance) : '—'}</p>
          {wallet?.frozen && <p className="mt-3 rounded-lg bg-danger/25 px-3 py-2 text-sm">This wallet is frozen. Contact support to unfreeze it.</p>}
          <div className="mt-6 grid grid-cols-2 gap-3">
            <button onClick={() => setFunding(true)} className="flex h-11 items-center justify-center gap-2 rounded-xl bg-white/10 text-sm font-semibold transition hover:bg-white/15"><LuPlus /> Add money</button>
            <button onClick={() => setScanning(true)} className="flex h-11 items-center justify-center gap-2 rounded-xl bg-saffron text-sm font-semibold text-[#1d1403] transition hover:brightness-105"><LuScanLine /> Scan to pay</button>
          </div>
        </section>

        <section aria-label="Activity">
          <h2 className="mb-3 text-lg font-semibold text-ink">Activity</h2>
          {items === null ? <div className="flex justify-center py-10 text-2xl text-brand"><Spinner /></div> : items.length === 0 ? (
            <Empty icon={<LuReceipt />} title="No activity yet">Money you send and receive will show up here.</Empty>
          ) : (
            <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface">
              {items.map((t) => (
                <li key={t.id} className="flex items-center gap-3 px-4 py-3.5">
                  <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-lg ${t.direction === 'in' ? 'bg-success-soft text-success' : 'bg-raised text-ink-soft'}`}>
                    {t.direction === 'in' ? <LuArrowDownLeft /> : <LuArrowUpRight />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium text-ink">{t.counterparty ? fullName(t.counterparty) : t.note ?? 'Wallet top-up'}</span>
                    <span className="block truncate text-sm text-mute">{t.counterparty && t.note ? `${t.note} · ` : ''}{timeAgo(t.createdAt)}</span>
                  </span>
                  <span className={`shrink-0 font-semibold tabular-nums ${t.direction === 'in' ? 'text-success' : 'text-ink'}`}>{t.direction === 'in' ? '+' : '−'}{money(t.amount)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
      {funding && <FundSheet onClose={() => setFunding(false)} onDone={load} />}
      {scanning && <ScanFlow mode="pay" onClose={() => { setScanning(false); load(); }} />}
    </div>
  );
}
