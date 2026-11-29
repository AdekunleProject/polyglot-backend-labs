import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { LuSearch } from 'react-icons/lu';
import { CategoryBrowser } from '../components/CategoryBrowser';

export default function Categories() {
  const nav = useNavigate();
  const [q, setQ] = useState('');
  const submit = (e: FormEvent) => { e.preventDefault(); nav(q.trim() ? `/shop?search=${encodeURIComponent(q.trim())}` : '/shop'); };
  return (
    <div className="bg-white">
      <form onSubmit={submit} className="relative px-4 pb-3 pt-4" role="search">
        <LuSearch className="absolute left-8 top-1/2 -translate-y-[40%] text-mute" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search products" aria-label="Search products" className="field rounded-full! pl-11!" />
      </form>
      <CategoryBrowser variant="page" />
    </div>
  );
}
