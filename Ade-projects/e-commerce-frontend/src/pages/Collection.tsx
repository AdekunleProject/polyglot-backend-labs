import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { LuArrowLeft, LuFlame, LuTrendingUp } from 'react-icons/lu';
import { listProducts, type ProductQuery } from '../api/catalog';
import { EmptyState, ErrorState, PageLoader, useAsync } from '../components/ui';
import { ProductCard, ProductGrid } from '../components/ProductCard';
import { Showcase } from '../components/Showcase';
import { idOf, nameOf, percentOff } from '../lib/format';
import type { Product } from '../types';

export type CollectionKind = 'deals' | 'best';

const META: Record<CollectionKind, { eyebrow: string; title: string; blurb: string; query: ProductQuery; icon: JSX.Element; path: string }> = {
  deals: { eyebrow: 'Up to 75% off', title: 'Black Friday deals', blurb: 'Limited-time prices from our managers. Every category and brand has its own line.', query: { blackFriday: true }, icon: <LuFlame />, path: '/deals' },
  best: { eyebrow: 'Most loved', title: 'Highest sold', blurb: 'What customers buy the most, ranked by units sold. Every category and brand has its own line.', query: { sortBy: 'soldCount', sortOrder: 'desc' }, icon: <LuTrendingUp />, path: '/best-sellers' },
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

/**
 * Every product in a collection. Each category (or brand) is its own line with its own "See all".
 * Opening one shows all of its products.
 */
export default function Collection({ kind }: { kind: CollectionKind }) {
  const meta = META[kind];
  const [params] = useSearchParams();
  const [by, setBy] = useState<'category' | 'brand'>(params.get('brand') ? 'brand' : 'category');
  const list = useAsync(() => fetchAll(meta.query), [kind]);
  const focusId = params.get('category') ?? params.get('brand') ?? '';
  const focusBy = params.get('brand') ? 'brand' : 'category';

  const groups = useMemo(() => {
    const items = (list.data ?? []).filter((p) => kind === 'deals' || (p.soldCount ?? 0) > 0);
    const map = new Map<string, { id: string; name: string; items: Product[] }>();
    items.forEach((p) => {
      const ref = by === 'brand' ? p.brand : p.category;
      const id = idOf(ref) || 'other';
      const g = map.get(id) ?? { id, name: nameOf(ref) || 'Other', items: [] };
      g.items.push(p);
      map.set(id, g);
    });
    const sold = (ps: Product[]) => ps.reduce((s, p) => s + (p.soldCount ?? 0), 0);
    return [...map.values()]
      .map((g) => ({ ...g, items: [...g.items].sort((a, b) => (kind === 'best' ? (b.soldCount ?? 0) - (a.soldCount ?? 0) : percentOff(b.price, b.comparePrice) - percentOff(a.price, a.comparePrice))) }))
      .sort((a, b) => (kind === 'best' ? sold(b.items) - sold(a.items) : a.name.localeCompare(b.name)));
  }, [list.data, by, kind]);

  const focused = focusId ? (() => {
    const all = (list.data ?? []).filter((p) => (kind === 'deals' || (p.soldCount ?? 0) > 0) && idOf((focusBy === 'brand' ? p.brand : p.category)) === focusId);
    const first = all[0];
    return { name: first ? nameOf((focusBy === 'brand' ? first.brand : first.category)) : '', items: all };
  })() : null;

  return (
    <div className="container-x py-8 sm:py-12">
      {focused ? (
        <Link to={meta.path} className="mb-3 inline-flex items-center gap-1.5 text-sm font-semibold text-brand-600 hover:underline"><LuArrowLeft /> All {meta.title.toLowerCase()}</Link>
      ) : <p className="eyebrow mb-1 flex items-center gap-1.5">{meta.icon} {meta.eyebrow}</p>}
      <h1 className="h-section">{focused?.name ? `${focused.name} · ${meta.title}` : meta.title}</h1>
      {!focused && <p className="mt-2 max-w-2xl text-sm text-mute">{meta.blurb}</p>}

      {!focused && (
        <div className="mt-6 inline-flex rounded-xl border border-line bg-white p-1 text-sm font-semibold" role="tablist" aria-label="Group by">
          {(['category', 'brand'] as const).map((v) => (
            <button key={v} role="tab" aria-selected={by === v} onClick={() => setBy(v)} className={`rounded-lg px-4 py-1.5 capitalize ${by === v ? 'bg-brand-600 text-white' : 'text-mute hover:text-ink'}`}>By {v}</button>
          ))}
        </div>
      )}

      {list.loading && !list.data ? <PageLoader /> : list.error ? <ErrorState error={list.error} onRetry={list.reload} /> : focused ? (
        focused.items.length === 0 ? <div className="mt-8"><EmptyState icon={meta.icon} title="Nothing here" text="This line has no products right now." /></div> : (
          <ProductGrid className="mt-6">{focused.items.map((p) => <ProductCard key={p._id} product={p} showSold={kind === 'best'} />)}</ProductGrid>
        )
      ) : groups.length === 0 ? (
        <div className="mt-8"><EmptyState icon={meta.icon} title={kind === 'deals' ? 'No deals right now' : 'No sales yet'} text={kind === 'deals' ? 'Check back soon. Managers add Black Friday deals here.' : 'Best sellers appear here once customers start buying.'} /></div>
      ) : (
        <div className="mt-6 space-y-5">
          {groups.map((g, i) => (
            <Showcase key={g.id} title={g.name} to={`${meta.path}?${by}=${g.id}`} products={g.items} showSold={kind === 'best'} variant={i % 2 === 0 ? 'plain' : 'tint'}
              subtitle={kind === 'deals' ? `Up to ${Math.max(...g.items.map((p) => percentOff(p.price, p.comparePrice)))}% off` : `${g.items.length} ${g.items.length === 1 ? 'item' : 'items'}`} />
          ))}
        </div>
      )}
    </div>
  );
}
