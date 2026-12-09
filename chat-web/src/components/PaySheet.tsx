import { useState, type FormEvent } from 'react';
import { api, ApiError, type Person } from '../api';
import { useToast } from '../context/ToastContext';
import { fullName, money, toKobo } from '../lib/format';
import { Avatar, Button, Field, Sheet } from './ui';

export function PaySheet({ conversationId, peer, onClose }: { conversationId: string; peer: Person; onClose: () => void }) {
  const toast = useToast();
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [key] = useState(() => crypto.randomUUID());

  async function submit(e: FormEvent) {
    e.preventDefault();
    const value = Number(amount);
    if (!value || value <= 0) { setError('Enter an amount greater than zero.'); return; }
    setBusy(true);
    setError('');
    try {
      await api.payInChat(conversationId, toKobo(value), note.trim(), key);
      toast.success(`${money(toKobo(value))} sent to ${peer.firstname}`);
      onClose();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'The payment did not go through.');
      setBusy(false);
    }
  }

  return (
    <Sheet title={`Send money to ${peer.firstname}`} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <div className="flex items-center gap-3 rounded-xl bg-raised p-3.5">
          <Avatar person={peer} />
          <div className="min-w-0">
            <p className="truncate font-semibold text-ink">{fullName(peer)}</p>
            <p className="text-sm text-mute">@{peer.username}</p>
          </div>
        </div>
        <Field label="Amount (₦)" type="number" inputMode="decimal" min="1" step="0.01" autoFocus value={amount} onChange={(e) => setAmount(e.target.value)} />
        <Field label="Note (optional)" maxLength={80} value={note} onChange={(e) => setNote(e.target.value)} />
        {error && <p className="text-sm text-danger">{error}</p>}
        <Button type="submit" tone="money" className="w-full" busy={busy}>Send {amount ? money(toKobo(Number(amount))) : ''}</Button>
      </form>
    </Sheet>
  );
}
