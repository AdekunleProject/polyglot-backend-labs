import { useState } from 'react';
import { Link } from 'react-router-dom';
import { LuSparkles } from 'react-icons/lu';
import { listCategories, listProducts } from '../api/catalog';
import { idOf } from '../lib/format';
import type { Category, Product } from '../types';
import { ProductImage } from './ProductCard';
import { Spinner, useAsync } from './ui';

export interface CategoryTile { category: Category; products: Product[] }

/** Every category with the products inside it, so each category can show a real photo. */
export function useCategoryTiles() {
  return useAsync<CategoryTile[]>(async () => {
    const [categories, page] = await Promise.all([listCategories(), listProducts({ limit: 100, sortBy: 'createdAt', sortOrder: 'desc' })]);
    return categories.map((category) => ({ category, products: page.data.filter((p) => idOf(p.category) === category._id) }));
  }, []);
}

function Circle({ to, label, product, hot, onPick }: { to: string; label: string; product?: Product; hot?: boolean; onPick?: () => void }) {
  return (
    <Link to={to} onClick={onPick} className="group flex flex-col items-center gap-2 text-center">
      <span className="relative block">
        <span className="block h-16 w-16 overflow-hidden rounded-full bg-brand-50 ring-1 ring-line transition group-hover:ring-2 group-hover:ring-brand-500 sm:h-[88px] sm:w-[88px]">
          {product ? <ProductImage product={product} className="transition duration-300 group-hover:scale-110" /> : <span className="grid h-full w-full place-items-center text-2xl text-brand-500"><LuSparkles /></span>}
        </span>
        {hot && <span className="absolute -right-2 -top-1 rounded-md bg-flame-500 px-1.5 py-0.5 text-[10px] font-bold text-white">HOT</span>}
      </span>
      <span className="line-clamp-3 text-xs leading-snug text-ink sm:text-sm">{label}</span>
    </Link>
  );
}

/**
 * Left list of categories, and on the right a grid of round pictures.
 * "Featured" shows the categories themselves; a category shows its products.
 */
export function CategoryBrowser({ variant, onPick }: { variant: 'panel' | 'page'; onPick?: () => void }) {
  const tiles = useCategoryTiles();
  const [active, setActive] = useState('');
  const page = variant === 'page';

  if (tiles.loading && !tiles.data) return <div className="grid h-60 place-items-center"><Spinner /></div>;
  const list = tiles.data ?? [];
  const current = list.find((t) => t.category._id === active);

  const row = (id: string, label: string) => (
    <button key={id || 'featured'} onClick={() => setActive(id)} aria-pressed={active === id}
      className={`relative block w-full px-4 text-left font-medium transition ${page ? 'py-4 text-[15px] leading-tight' : 'py-3 text-[15px]'} ${active === id ? 'bg-white text-ink' : 'text-ink/80 hover:bg-white/70'}`}>
      {active === id && <span className="absolute inset-y-2 left-0 w-1 rounded-r bg-brand-600" />}
      {label}
    </button>
  );

  return (
    <div className={`flex ${page ? 'min-h-[60vh]' : 'h-[min(540px,calc(100vh-130px))]'}`}>
      <div className={`shrink-0 overflow-y-auto bg-paper ${page ? 'w-[28%] max-w-40' : 'w-64'}`} role="tablist" aria-label="Categories">
        {row('', 'Featured')}
        {list.map((t) => row(t.category._id, t.category.name))}
      </div>
      <div className="min-w-0 flex-1 overflow-y-auto p-3 sm:p-6">
        {!current ? (
          <>
            <h2 className="mb-4 font-display text-lg font-bold">Shop by category</h2>
            <div className={`grid gap-x-3 gap-y-6 ${page ? 'grid-cols-3 gap-x-1.5!' : 'grid-cols-3 lg:grid-cols-4 xl:grid-cols-5'}`}>
              {list.map((t) => <Circle key={t.category._id} to={`/shop?category=${t.category._id}`} label={t.category.name} product={t.products[0]} hot={t.products.some((p) => !!p.dealEndsAt && new Date(p.dealEndsAt) > new Date())} onPick={onPick} />)}
            </div>
          </>
        ) : (
          <>
            <div className="mb-4 flex items-baseline justify-between gap-3">
              <h2 className="font-display text-lg font-bold">{current.category.name}</h2>
              <Link to={`/shop?category=${current.category._id}`} onClick={onPick} className="shrink-0 text-sm font-semibold text-brand-600 hover:underline">See all →</Link>
            </div>
            {current.products.length === 0 ? <p className="py-10 text-center text-sm text-mute">Nothing in this category yet.</p> : (
              <div className={`grid gap-x-3 gap-y-6 ${page ? 'grid-cols-3 gap-x-1.5!' : 'grid-cols-3 lg:grid-cols-4 xl:grid-cols-5'}`}>
                {current.products.slice(0, 20).map((p) => <Circle key={p._id} to={`/product/${p._id}`} label={p.name} product={p} hot={!!p.dealEndsAt && new Date(p.dealEndsAt) > new Date()} onPick={onPick} />)}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
