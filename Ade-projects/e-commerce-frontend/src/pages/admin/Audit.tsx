import { useState } from 'react';
import { LuPencil, LuScrollText, LuUndo2 } from 'react-icons/lu';
import { Link } from 'react-router-dom';
import * as adm from '../../api/admin';
import { useAuth } from '../../context/AuthContext';
import { EmptyState, ErrorState, PageLoader, Pager, useAsync } from '../../components/ui';
import { dateTime, money, titleCase } from '../../lib/format';
import type { AuditEntry } from '../../types';
import { PageHead } from './AdminLayout';

const LIMIT = 20;
const GROUPS: [string, string][] = [['', 'Everything'], ['product.', 'Products'], ['review.', 'Feedback'], ['order.', 'Orders'], ['user.', 'People'], ['variant.', 'Stock']];

const show = (field: string, v: unknown): string => {
  if (v === null || v === undefined || v === '' || (v === 0 && field === 'comparePrice')) return 'none';
  if (field === 'price' || field === 'comparePrice') return money(Number(v));
  if (field === 'dealEndsAt') return dateTime(String(v));
  if (typeof v === 'boolean') return v ? 'yes' : 'no';
  const t = typeof v === 'object' ? JSON.stringify(v) : String(v);
  return t.length > 60 ? `${t.slice(0, 57)}…` : t;
};
const LABELS: Record<string, string> = { comparePrice: 'Original price', dealEndsAt: 'Deal ends', isActive: 'Visible in store', price: 'Selling price' };
const label = (f: string) => LABELS[f] ?? titleCase(f.replace(/([A-Z])/g, ' $1'));

function summary(a: AuditEntry): { text: string; lines: string[] } {
  const d = (a.details ?? {}) as Record<string, unknown>;
  const name = typeof d.name === 'string' ? `“${d.name}”` : a.target ? `#${a.target.id.slice(-6)}` : '';
  switch (a.action) {
    case 'product.create': return { text: `Added the product ${name}`, lines: [] };
    case 'product.delete': return { text: `Deleted the product ${name}`, lines: [] };
    case 'product.restore': return { text: `Restored the product ${name}`, lines: [] };
    case 'product.update': {
      const changes = (d.changes ?? {}) as Record<string, { from?: unknown; to?: unknown }>;
      const keys = Object.keys(changes);
      const fields = Array.isArray(d.fields) ? (d.fields as string[]) : keys;
      const lines = keys.length ? keys.map((k) => `${label(k)}: ${show(k, changes[k].from)} → ${show(k, changes[k].to)}`) : fields.map((f) => `${label(f)} changed`);
      return { text: `Edited the product ${name}`, lines };
    }
    case 'review.reply': return { text: 'Replied to a customer review', lines: [] };
    case 'review.reply.delete': return { text: 'Removed a reply on a review', lines: [] };
    case 'review.update': return { text: 'Edited a customer review', lines: [] };
    case 'review.delete': return { text: 'Deleted a customer review', lines: [] };
    default: {
      const bits = Object.entries(d).filter(([, v]) => typeof v !== 'object').map(([k, v]) => `${label(k)}: ${show(k, v)}`);
      return { text: titleCase(a.action), lines: bits };
    }
  }
}

export default function Audit() {
  const [page, setPage] = useState(1);
  const [group, setGroup] = useState('');
  const [actor, setActor] = useState('');
  const log = useAsync(() => adm.auditLog({ page, limit: LIMIT, action: group || undefined, actorId: actor || undefined }), [page, group, actor]);
  const people = useAsync(async () => {
    const r = await adm.listUsers({ page: 1, limit: 50 });
    return r.items.filter((u) => u.role !== 'customer');
  }, []);
  const { user } = useAuth();
  const byId = new Map((people.data ?? []).map((u) => [u.id, u]));
  if (user) byId.set(user.id, { ...user });
  return (
    <div>
      <PageHead title="Team activity" sub="Everything your managers and admins change, with who did it, when, and what it was before. Open a product to edit it. Only the superadmin can read this." />
      <div className="mb-4 flex flex-wrap items-center gap-2">
        {GROUPS.map(([id, name]) => (
          <button key={id || 'all'} onClick={() => { setGroup(id); setPage(1); }} className={`rounded-full border px-3.5 py-1.5 text-sm font-semibold ${group === id ? 'border-brand-600 bg-brand-600 text-white' : 'border-line bg-white text-mute hover:text-ink'}`}>{name}</button>
        ))}
        <select className="field ml-auto w-auto py-1.5 text-sm" value={actor} onChange={(e) => { setActor(e.target.value); setPage(1); }} aria-label="Filter by person">
          <option value="">Everyone</option>
          {(people.data ?? []).map((u) => <option key={u.id} value={u.id}>{u.firstname} {u.lastname} · {titleCase(u.role)}</option>)}
        </select>
      </div>
      {log.loading && !log.data ? <PageLoader /> : log.error ? <ErrorState error={log.error} onRetry={log.reload} /> : !log.data?.items.length ? <EmptyState icon={<LuScrollText />} title="No entries" text="Nothing matches this filter." /> : (
        <div className="card overflow-hidden"><div className="overflow-x-auto"><table className="w-full min-w-[820px]">
          <thead className="border-b border-line bg-paper"><tr><th className="table-th">When</th><th className="table-th">Who</th><th className="table-th">What changed</th><th className="table-th text-right">Actions</th></tr></thead>
          <tbody className="divide-y divide-line">
            {log.data.items.map((a) => {
              const who = a.actorId ? byId.get(a.actorId) : undefined;
              const s = summary(a);
              const pid = a.target?.type === 'product' ? a.target.id : '';
              return (
                <tr key={a._id}>
                  <td className="table-td whitespace-nowrap text-mute">{dateTime(a.createdAt)}</td>
                  <td className="table-td"><p className="font-medium">{who ? `${who.firstname} ${who.lastname}` : a.actorId ? `#${a.actorId.slice(-6)}` : 'System'}</p>{who && <p className="text-xs text-mute">{titleCase(who.role)}</p>}</td>
                  <td className="table-td"><p className="font-medium">{s.text}</p>{s.lines.map((l) => <p key={l} className="text-xs text-mute">{l}</p>)}</td>
                  <td className="table-td"><div className="flex justify-end gap-1.5">
                    {pid && a.action !== 'product.delete' && <Link to={`/admin/products?edit=${pid}`} className="btn-ghost btn-sm"><LuPencil /> Edit</Link>}
                    {pid && a.action === 'product.delete' && <Link to="/admin/products?view=deleted" className="btn-ghost btn-sm"><LuUndo2 /> Deleted list</Link>}
                    {a.target?.type === 'review' && <Link to="/admin/feedback" className="btn-ghost btn-sm">Open feedback</Link>}
                  </div></td>
                </tr>
              );
            })}
          </tbody></table></div></div>
      )}
      <Pager page={page} pages={Math.max(1, Math.ceil((log.data?.total ?? 0) / LIMIT))} onChange={setPage} />
    </div>
  );
}
