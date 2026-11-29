import { useMemo, useState } from 'react';
import { LuFlame, LuTrendingUp } from 'react-icons/lu';
import { listProducts, type ProductQuery } from '../api/catalog';
import { EmptyState, ErrorState, PageLoader, useAsync } from '../components/ui';
import { ProductCard, ProductGrid } from '../components/ProductCard';
import { nameOf, percentOff } from '../lib/format';
import type { Product } from '../types';

export type CollectionKind = 'deals' | 'best';

const META: Record<CollectionKind, { eyebrow: string; title: string; blurb: string; query: ProductQuery; icon: JSX.Element }> = {
  deals: { eyebrow: 'Up to 75% off', title: 'Black Friday deals', blurb: 'Limited-time prices from our managers. Each category and brand has its own line.', query: { blackFriday: true }, icon: <LuFlame /> },
  best: { eyebrow: 'Most loved', title: 'Highest sold', blurb: 'The products customers buy most, ranked by units sold. Each category and brand has its own line.', query: { sortBy: 'soldCount', sortOrder: 'desc' }, icon: <LuTrendingUp /> },
};

async function fetchAll(q: ProductQuery): Promise<Product[]> {
  const out: Product[] = [];
  for (let page = 1; page <= 5; page += 1) {
    const r = await listProducts({ ...q, page, limit: 100 });
    out.push(...r.data);
    if (page >= (r.meta?.totalPages ?? 1)) break;
  }
  return out;
}

/** Every product in a collection, grouped so each category (or brand) sits on its own line. */
export default function Collection({ kind }: { kind: CollectionKind }) {
  const meta = META[kind];
  const [by, setBy] = useState<'category' | 'brand'>('category');
  const list = useAsync(() => fetchAll(meta.query), [kind]);

  const groups = useMemo(() => {
    const items = (list.data ?? []).filter((p) => kind === 'deals' || (p.soldCount ?? 0) > 0);
    const map = new Map<string, Product[]>();
    items.forEach((p) => {
      const key = (by === 'brand' ? nameOf(p.brand) : nameOf(p.category)) || 'Other';
      map.set(key, [...(map.get(key) ?? []), p]);
    });
    const rank = (ps: Product[]) => (kind === 'best' ? ps.reduce((s, p) => s + (p.soldCount ?? 0), 0) : 0);
    return [...map.entries()]
      .map(([name, ps]) => ({
        name,
        items: [...ps].sort((a, b) => (kind === 'best' ? (b.soldCount ?? 0) - (a.soldCount ?? 0) : percentOff(b.price, b.comparePrice) - percentOff(a.price, a.comparePrice))),
      }))
      .sort((a, b) => (kind === 'best' ? rank(b.items) - rank(a.items) : a.name.localeCompare(b.name)));
  }, [list.data, by, kind]);

  return (
    <div className="container-x py-8 sm:py-12">
      <p className="eyebrow mb-1 flex items-center gap-1.5">{meta.icon} {meta.eyebrow}</p>
      <h1 className="h-section">{meta.title}</h1>
      <p className="mt-2 max-w-2xl text-sm text-mute">{meta.blurb}</p>

      <div className="mt-6 inline-flex rounded-xl border border-line bg-white p-1 text-sm font-semibold" role="tablist" aria-label="Group by">
        {(['category', 'brand'] as const).map((v) => (
          <button key={v} role="tab" aria-selected={by === v} onClick={() => setBy(v)} className={`rounded-lg px-4 py-1.5 capitalize ${by === v ? 'bg-brand-600 text-white' : 'text-mute hover:text-ink'}`}>By {v}</button>
        ))}
      </div>

      {list.loading && !list.data ? <PageLoader /> : list.error ? <ErrorState error={list.error} onRetry={list.reload} /> : groups.length === 0 ? (
        <div className="mt-8"><EmptyState icon={meta.icon} title={kind === 'deals' ? 'No deals right now' : 'No sales yet'} text={kind === 'deals' ? 'Check back soon. Managers add Black Friday deals here.' : 'Best sellers appear here once customers start buying.'} /></div>
      ) : groups.map((g) => (
        <section key={g.name} className="mt-9" aria-label={g.name}>
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="font-display text-xl font-bold">{g.name}</h2>
            <span className="text-sm text-mute">{g.items.length} {g.items.length === 1 ? 'item' : 'items'}</span>
          </div>
          <ProductGrid className="mt-3">{g.items.map((p) => <ProductCard key={p._id} product={p} showSold={kind === 'best'} />)}</ProductGrid>
        </section>
      ))}
    </div>
  );
}
