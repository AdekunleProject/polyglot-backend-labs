import { useState, type FormEvent } from 'react';
import { LuCircleCheck } from 'react-icons/lu';
import { api, ApiError, type Person } from '../api';
import { useToast } from '../context/ToastContext';
import { money, fullName, toKobo } from '../lib/format';
import { go } from '../lib/route';
import { ConfirmSheet } from './ConfirmSheet';
import { Scanner } from './Scanner';
import { Avatar, Button, Field, Sheet } from './ui';

/** Confirm → scan → (add the contact | enter an amount and pay). */
export function ScanFlow({ mode, onClose }: { mode: 'contact' | 'pay'; onClose: () => void }) {
  const toast = useToast();
  const [permit, setPermit] = useState<string | null>(null);
  const [code, setCode] = useState<string | null>(null);
  const [payee, setPayee] = useState<Person | null>(null);
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [paid, setPaid] = useState<{ amount: number; who: Person } | null>(null);
  const [key] = useState(() => crypto.randomUUID());

  if (!permit) {
    return <ConfirmSheet reason={mode === 'pay' ? 'Paying from a code needs a quick confirmation.' : 'Scanning a code needs a quick confirmation.'} onPermit={setPermit} onClose={onClose} />;
  }

  async function onCode(scanned: string) {
    if (code || busy) return;
    setCode(scanned);
    setBusy(true);
    setError('');
    try {
      if (mode === 'contact') {
        const r = await api.scan(scanned, permit!);
        toast.success(`${fullName(r.user)} is now in your chats`);
        onClose();
        go('chats', r.conversation.id);
      } else {
        setPayee(await api.resolveQr(scanned, permit!));
      }
    } catch (err) {
      const text = err instanceof ApiError ? err.message : 'Could not read that code.';
      if (err instanceof ApiError && err.status === 428) setPermit(null);
      setError(text);
      setCode(null);
    } finally {
      setBusy(false);
    }
  }

  async function pay(e: FormEvent) {
    e.preventDefault();
    const value = Number(amount);
    if (!value || value <= 0) { setError('Enter an amount greater than zero.'); return; }
    setBusy(true);
    setError('');
    try {
      const r = await api.payQr(code!, toKobo(value), note.trim(), key, permit!);
      setPaid({ amount: r.transaction.amount, who: r.payee ?? payee! });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'The payment did not go through.');
      if (err instanceof ApiError && err.status === 428) { setPermit(null); }
    } finally {
      setBusy(false);
    }
  }

  if (paid) {
    return (
      <Sheet title="Payment sent" onClose={onClose}>
        <div className="flex flex-col items-center py-4 text-center">
          <LuCircleCheck className="mb-3 text-5xl text-success" />
          <p className="font-display text-3xl font-semibold text-ink">{money(paid.amount)}</p>
          <p className="mt-1 text-sm text-mute">to {fullName(paid.who)}</p>
        </div>
        <Button className="w-full" onClick={onClose}>Done</Button>
      </Sheet>
    );
  }

  if (payee) {
    return (
      <Sheet title="Pay with code" onClose={onClose}>
        <form onSubmit={pay} className="space-y-4">
          <div className="flex items-center gap-3 rounded-xl bg-raised p-3.5">
            <Avatar person={payee} />
            <div className="min-w-0">
              <p className="truncate font-semibold text-ink">{fullName(payee)}</p>
              <p className="text-sm text-mute">@{payee.username}</p>
            </div>
          </div>
          <Field label="Amount (₦)" type="number" inputMode="decimal" min="1" step="0.01" autoFocus value={amount} onChange={(e) => setAmount(e.target.value)} />
          <Field label="Note (optional)" maxLength={80} value={note} onChange={(e) => setNote(e.target.value)} />
          {error && <p className="text-sm text-danger">{error}</p>}
          <Button type="submit" tone="money" className="w-full" busy={busy}>Pay {amount ? money(toKobo(Number(amount))) : ''}</Button>
        </form>
      </Sheet>
    );
  }

  return (
    <Sheet title={mode === 'pay' ? 'Scan to pay' : 'Scan a code'} onClose={onClose}>
      <Scanner onCode={onCode} />
      {error && <p className="mt-3 text-sm text-danger">{error}</p>}
    </Sheet>
  );
}
