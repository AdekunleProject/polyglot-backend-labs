import { useEffect, useState } from 'react';
import { LuBell, LuBellRing, LuCheckCheck } from 'react-icons/lu';
import { api, type StaffAlert } from '../api';
import { useData } from '../context/DataContext';
import { timeAgo } from '../lib/format';
import { Button, Empty, PageHeader, Spinner } from '../components/ui';

export function AlertsPage() {
  const { alertsUnread, setAlertsUnread, subscribe } = useData();
  const [items, setItems] = useState<StaffAlert[] | null>(null);

  useEffect(() => { api.alerts().then((a) => { setItems(a.items); setAlertsUnread(a.unread); }).catch(() => setItems([])); }, [setAlertsUnread]);
  useEffect(() => subscribe((e) => { if (e.type === 'staff:alert') setItems((l) => (l ? [e.alert, ...l] : l)); }), [subscribe]);

  async function readAll() {
    await api.markAlertsRead();
    setItems((l) => l?.map((a) => ({ ...a, readAt: a.readAt ?? new Date().toISOString() })) ?? l);
    setAlertsUnread(0);
  }
  async function readOne(a: StaffAlert) {
    if (a.readAt) return;
    await api.markAlertsRead([a.id]);
    setItems((l) => l?.map((x) => (x.id === a.id ? { ...x, readAt: new Date().toISOString() } : x)) ?? l);
    setAlertsUnread(Math.max(0, alertsUnread - 1));
  }

  return (
    <div className="scroll-thin h-full overflow-y-auto">
      <PageHeader max="max-w-3xl" title="Alerts">
        {alertsUnread > 0 && <Button tone="quiet" className="!h-9 !px-3" onClick={() => void readAll()}><LuCheckCheck /> Mark all read</Button>}
      </PageHeader>
      <div className="mx-auto max-w-3xl px-5 pb-10 lg:px-8">
        {items === null ? <div className="flex justify-center py-12 text-2xl text-brand"><Spinner /></div> : items.length === 0 ? (
          <Empty icon={<LuBell />} title="You’re all caught up">Reports, large transfers and new sign-ups for your role show up here.</Empty>
        ) : (
          <ul className="space-y-2.5">
            {items.map((a) => (
              <li key={a.id}>
                <button onClick={() => void readOne(a)} className={`flex w-full items-start gap-3 rounded-2xl border p-4 text-left transition ${a.readAt ? 'border-line bg-surface' : 'border-saffron/50 bg-saffron-soft'}`}>
                  <span className={`mt-0.5 text-xl ${a.readAt ? 'text-mute' : 'text-saffron'}`}>{a.readAt ? <LuBell /> : <LuBellRing />}</span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-baseline justify-between gap-3"><span className="font-semibold text-ink">{a.title}</span><span className="shrink-0 text-xs text-mute">{timeAgo(a.createdAt)}</span></span>
                    <span className="mt-0.5 block text-sm text-ink-soft">{a.body}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
