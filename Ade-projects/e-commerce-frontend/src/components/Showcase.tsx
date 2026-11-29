import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { LuChevronLeft, LuChevronRight } from 'react-icons/lu';
import type { Product } from '../types';
import { ProductCard } from './ProductCard';

type Variant = 'dark' | 'tint' | 'plain';

const SHELL: Record<Variant, string> = {
  dark: 'hero-bg text-white',
  tint: 'border border-brand-100 bg-linear-to-br from-brand-50 via-white to-gold-300/10 text-ink',
  plain: 'border border-line bg-white text-ink',
};
const TILE: Record<Variant, string> = {
  dark: 'rounded-2xl bg-white p-2 text-ink shadow-sm',
  tint: 'rounded-2xl bg-white p-2 shadow-sm ring-1 ring-line',
  plain: '',
};
const PILL: Record<Variant, string> = {
  dark: 'bg-white text-ink hover:bg-gold-300',
  tint: 'bg-ink text-white hover:bg-brand-700',
  plain: 'bg-ink text-white hover:bg-brand-700',
};

/**
 * A titled panel of products with a "See all" button.
 * Phones get a tidy 2 by 2 block. Tablets and laptops get one row that scrolls sideways, with arrows.
 */
export function Showcase({ title, subtitle, to, products, variant = 'dark', showSold = false, max = 12, badge }: {
  title: string; subtitle?: string; to: string; products: Product[]; variant?: Variant; showSold?: boolean; max?: number; badge?: ReactNode;
}) {
  const row = useRef<HTMLDivElement>(null);
  const [edge, setEdge] = useState({ left: false, right: false });
  const measure = useCallback(() => {
    const el = row.current;
    if (el) setEdge({ left: el.scrollLeft > 4, right: el.scrollLeft + el.clientWidth < el.scrollWidth - 4 });
  }, []);
  useEffect(() => {
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [measure, products.length]);
  const go = (dir: 1 | -1) => row.current?.scrollBy({ left: dir * Math.max(240, row.current.clientWidth * 0.8), behavior: 'smooth' });

  if (!products.length) return null;
  const dark = variant === 'dark';
  const arrow = 'absolute top-1/2 z-10 hidden h-10 w-10 -translate-y-1/2 place-items-center rounded-full bg-white text-lg text-ink shadow-lift ring-1 ring-line transition hover:scale-105 md:grid';

  return (
    <div className={`relative isolate overflow-hidden rounded-3xl p-3 sm:p-5 ${SHELL[variant]}`}>
      {dark && <div className="grid-lines absolute inset-0 -z-10 opacity-50" />}
      <div className="mb-3 flex items-center justify-between gap-3 sm:mb-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-display text-xl font-extrabold leading-tight sm:text-2xl">{title}</h2>
            {badge}
          </div>
          {subtitle && <p className={`mt-0.5 text-sm font-medium ${dark ? 'text-gold-300' : 'text-mute'}`}>{subtitle}</p>}
        </div>
        <Link to={to} className={`shrink-0 rounded-full px-4 py-2 text-sm font-bold transition ${PILL[variant]}`}>See all →</Link>
      </div>

      <div className="grid grid-cols-2 gap-2.5 md:hidden">
        {products.slice(0, 4).map((p) => <div key={p._id} className={TILE[variant]}><ProductCard product={p} showSold={showSold} /></div>)}
      </div>

      <div className="relative hidden md:block">
        {edge.left && <button type="button" aria-label="Scroll left" onClick={() => go(-1)} className={`${arrow} -left-2`}><LuChevronLeft /></button>}
        <div ref={row} onScroll={measure} className="flex snap-x gap-3 overflow-x-auto scroll-smooth pb-1 scrollbar-none lg:gap-4">
          {products.slice(0, max).map((p) => <div key={p._id} className={`w-56 shrink-0 snap-start lg:w-60 ${TILE[variant]}`}><ProductCard product={p} showSold={showSold} /></div>)}
        </div>
        {edge.right && <button type="button" aria-label="Scroll right" onClick={() => go(1)} className={`${arrow} -right-2`}><LuChevronRight /></button>}
      </div>
    </div>
  );
}
