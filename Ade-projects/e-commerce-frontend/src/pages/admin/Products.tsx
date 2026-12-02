import { useEffect, useState, type FormEvent } from 'react';
import { LuBoxes, LuLayers, LuPencil, LuPlus, LuSearch, LuTrash2, LuUndo2, LuX } from 'react-icons/lu';
import { useSearchParams } from 'react-router-dom';
import { Countdown } from '../../components/Countdown';
import { signatureFromSource } from '../../lib/visual';
import * as cat from '../../api/catalog';
import { errorMessage } from '../../api/client';
import { PriceTag, ProductImage } from '../../components/ProductCard';
import { Alert, EmptyState, ErrorState, Field, Modal, PageLoader, Pager, StatusBadge, useAsync } from '../../components/ui';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { dateShort, dateTime, idOf, money, nameOf, timeLeftText, titleCase } from '../../lib/format';
import { mediaUrl } from '../../lib/media';
import type { Brand, Category, Product, Variant } from '../../types';
import { PageHead } from './AdminLayout';

const LIMIT = 10;

export default function Products() {
  const toast = useToast();
  const { user } = useAuth();
  const isManager = user?.role === 'manager';
  const isSuper = user?.role === 'superadmin';
  const canEdit = isManager || user?.role === 'admin' || isSuper;
  const [view, setView] = useState<'live' | 'deleted'>('live');
  const [params, setParams] = useSearchParams();
  useEffect(() => { if (isSuper && params.get('view') === 'deleted') { setView('deleted'); setParams({}, { replace: true }); } }, [isSuper, params, setParams]);
  const editId = params.get('edit');
  const [search, setSearch] = useState('');
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<Product | 'new' | null>(null);
  const [managing, setManaging] = useState<Product | null>(null);
  const [removing, setRemoving] = useState<Product | null>(null);
  useEffect(() => { const t = setTimeout(() => { setQ(search.trim()); setPage(1); }, 300); return () => clearTimeout(t); }, [search]);

  const list = useAsync(() => (view === 'deleted' ? cat.listDeletedProducts : cat.listStaffProducts)({ search: q || undefined, page, limit: LIMIT, sortBy: 'createdAt', sortOrder: 'desc' }), [q, page, view]);
  useEffect(() => {
    if (!editId || !canEdit) return;
    cat.getProduct(editId).then((p) => setEditing(p)).catch(() => toast.error('That product was not found. It may have been deleted.')).finally(() => setParams({}, { replace: true }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editId]);
  const restore = async (p: Product) => {
    try { await cat.restoreProduct(p._id); toast.success(`${p.name} was restored`); list.reload(); }
    catch (e) { toast.error(errorMessage(e)); }
  };
  const taxo = useAsync(async () => ({ brands: await cat.listBrands(), categories: await cat.listCategories() }), []);

  const confirmDelete = async () => {
    if (!removing) return;
    try { await cat.deleteProduct(removing._id); toast.success(`${removing.name} was deleted`); setRemoving(null); list.reload(); }
    catch (e) { toast.error(errorMessage(e)); }
  };

  return (
    <div>
      <PageHead title="Products" sub={isManager ? 'Create, edit and stock the catalogue. Changes are recorded in the audit log.' : isSuper ? 'Everything your managers post. You can edit or delete any product, and restore deleted ones. Managers create the products.' : 'Edit deal times, prices and photos, or remove any product. Changes are recorded in the audit log.'}
        action={isManager ? <button className="btn-primary" onClick={() => setEditing('new')}><LuPlus /> New product</button> : undefined} />
      {isSuper && (
        <div className="mb-4 inline-flex rounded-xl border border-line bg-white p-1 text-sm font-semibold" role="tablist">
          {(['live', 'deleted'] as const).map((v) => (
            <button key={v} role="tab" aria-selected={view === v} onClick={() => { setView(v); setPage(1); }} className={`rounded-lg px-4 py-1.5 ${view === v ? 'bg-brand-600 text-white' : 'text-mute hover:text-ink'}`}>{v === 'live' ? 'Products' : 'Deleted'}</button>
          ))}
        </div>
      )}
      <div className="relative mb-4 max-w-md">
        <LuSearch className="absolute left-3.5 top-1/2 -translate-y-1/2 text-mute" />
        <input className="field pl-10" placeholder="Search by name or SKU" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Search products" />
      </div>
      {list.loading && !list.data ? <PageLoader /> : list.error ? <ErrorState error={list.error} onRetry={list.reload} /> : !list.data?.data.length ? (
        <EmptyState icon={<LuBoxes />} title={view === 'deleted' ? 'Nothing deleted' : 'No products found'} text={view === 'deleted' ? 'Products removed by your team will appear here, and you can restore them.' : 'Try another search, or add your first product.'} />
      ) : view === 'deleted' ? (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto"><table className="w-full min-w-[820px]">
            <thead className="border-b border-line bg-paper"><tr><th className="table-th">Product</th><th className="table-th">SKU</th><th className="table-th">Added by</th><th className="table-th">Deleted by</th><th className="table-th text-right">Actions</th></tr></thead>
            <tbody className="divide-y divide-line">
              {list.data.data.map((p) => (
                <tr key={p._id}>
                  <td className="table-td"><div className="flex items-center gap-3"><ProductImage product={p} className="h-12 w-12 rounded-xl" /><div className="min-w-0"><p className="truncate font-semibold">{p.name}</p><p className="text-xs text-mute">{nameOf(p.brand)}</p></div></div></td>
                  <td className="table-td font-mono text-xs text-mute">{p.sku}</td>
                  <td className="table-td text-sm">{typeof p.createdBy === 'object' && p.createdBy ? <><p className="font-semibold">{p.createdBy.firstname} {p.createdBy.lastname}</p><p className="text-xs text-mute">{dateShort(p.createdAt)}</p></> : <span className="text-mute">—</span>}</td>
                  <td className="table-td text-sm">{typeof p.deletedBy === 'object' && p.deletedBy ? <><p className="font-semibold">{p.deletedBy.firstname} {p.deletedBy.lastname}</p><p className="text-xs text-mute">{titleCase(p.deletedBy.role ?? '')} · {p.deletedAt ? dateTime(p.deletedAt) : ''}</p></> : <span className="text-mute">—</span>}</td>
                  <td className="table-td"><div className="flex justify-end"><button className="btn-primary btn-sm" onClick={() => restore(p)}><LuUndo2 /> Restore</button></div></td>
                </tr>
              ))}
            </tbody></table></div>
        </div>
      ) : (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto"><table className="w-full min-w-[1080px]">
            <thead className="border-b border-line bg-paper"><tr><th className="table-th">Product</th><th className="table-th">SKU</th><th className="table-th">Category</th><th className="table-th">Price</th><th className="table-th">Added by</th><th className="table-th">Deal ends</th><th className="table-th">Status</th><th className="table-th text-right">Actions</th></tr></thead>
            <tbody className="divide-y divide-line">
              {list.data.data.map((p) => (
                <tr key={p._id} className="hover:bg-paper/60">
                  <td className="table-td"><div className="flex items-center gap-3"><ProductImage product={p} className="h-12 w-12 rounded-xl" /><div className="min-w-0"><p className="truncate font-semibold">{p.name}</p><p className="text-xs text-mute">{nameOf(p.brand)}</p></div></div></td>
                  <td className="table-td font-mono text-xs text-mute">{p.sku}</td>
                  <td className="table-td">{nameOf(p.category) || '—'}</td>
                  <td className="table-td font-semibold"><PriceTag price={p.price} compare={p.comparePrice} /></td>
                  <td className="table-td text-sm">{typeof p.createdBy === 'object' && p.createdBy ? <><p className="font-semibold">{p.createdBy.firstname} {p.createdBy.lastname}</p><p className="text-xs text-mute">{dateShort(p.createdAt)}</p></> : <span className="text-mute">—</span>}</td>
                  <td className="table-td text-sm">{p.dealEndsAt ? <><p className="font-semibold">{dateTime(p.dealEndsAt)}</p><p className={`text-xs font-semibold ${new Date(p.dealEndsAt).getTime() > Date.now() ? 'text-flame-500' : 'text-mute'}`}>{timeLeftText(p.dealEndsAt)}</p></> : <span className="text-mute">No deal</span>}</td>
                  <td className="table-td"><div className="flex gap-1.5"><StatusBadge tone={p.isActive ? 'green' : 'gray'}>{p.isActive ? 'Active' : 'Hidden'}</StatusBadge>{p.featured && <StatusBadge tone="violet">Featured</StatusBadge>}{p.blackFriday && <StatusBadge tone="red">Black Friday</StatusBadge>}</div></td>
                  <td className="table-td"><div className="flex justify-end gap-1.5">
                    {isManager && <button className="btn-ghost btn-sm" onClick={() => setManaging(p)}><LuLayers /> Variants</button>}
                    {canEdit && <button className="btn-ghost btn-sm" aria-label={`Edit ${p.name}`} onClick={() => setEditing(p)}><LuPencil /></button>}
                    {canEdit && <button className="btn-ghost btn-sm text-rose-600" aria-label={`Delete ${p.name}`} onClick={() => setRemoving(p)}><LuTrash2 /></button>}
                  </div></td>
                </tr>
              ))}
            </tbody></table></div>
        </div>
      )}
      <Pager page={page} pages={list.data?.meta.totalPages ?? 1} onChange={setPage} />

      {editing && <ProductForm product={editing === 'new' ? null : editing} brands={taxo.data?.brands ?? []} categories={taxo.data?.categories ?? []}
        onClose={() => setEditing(null)} onSaved={() => { setEditing(null); list.reload(); }} />}
      {managing && <Variants product={managing} onClose={() => setManaging(null)} />}
      <Modal open={!!removing} onClose={() => setRemoving(null)} title="Delete this product?">
        <p className="text-sm text-mute">{removing?.name} will be removed from the store and moved to the Deleted list. The superadmin can restore it. Existing orders keep their own copy of the details.</p>
        <div className="mt-5 flex justify-end gap-2"><button className="btn-ghost" onClick={() => setRemoving(null)}>Cancel</button><button className="btn-danger" onClick={confirmDelete}>Delete product</button></div>
      </Modal>
    </div>
  );
}

function ProductForm({ product, brands, categories, onClose, onSaved }: { product: Product | null; brands: Brand[]; categories: Category[]; onClose: () => void; onSaved: () => void }) {
  const toast = useToast();
  const [f, setF] = useState({ name: product?.name ?? '', sku: product?.sku ?? '', price: String(product?.price ?? ''), description: product?.description ?? '',
    category: idOf(product?.category as Category | string | undefined), brand: idOf(product?.brand as Brand | string | undefined), featured: !!product?.featured, blackFriday: !!product?.blackFriday, isActive: product?.isActive ?? true, dealDays: '', dealHours: '', comparePrice: product?.comparePrice ? String(product.comparePrice) : '' });
  const [files, setFiles] = useState<File[]>([]);
  const [photos, setPhotos] = useState<string[]>(product?.images ?? []);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const set = (k: keyof typeof f, v: string | boolean) => setF((x) => ({ ...x, [k]: v }));

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setErr('');
    if (!f.name.trim() || !f.sku.trim() || !(Number(f.price) > 0) || !f.category || !f.brand || !f.description.trim()) { setErr('Name, SKU, price, category, brand and description are all required.'); return; }
    if (f.comparePrice.trim() && !(Number(f.comparePrice) > Number(f.price))) { setErr('Original price must be higher than the selling price, or leave it empty.'); return; }
    if (f.blackFriday) {
      const off = Math.round((1 - Number(f.price) / Number(f.comparePrice)) * 100);
      if (!f.comparePrice.trim() || !(Number(f.comparePrice) > Number(f.price))) { setErr('A Black Friday deal needs an original price higher than the selling price.'); return; }
      if (off > 75) { setErr(`Black Friday deals can be at most 75% off. This one is ${off}%.`); return; }
    }
    setBusy(true);
    const hasDeal = f.dealDays.trim() !== '' || f.dealHours.trim() !== '';
    const days = Math.max(0, Math.floor(Number(f.dealDays) || 0));
    const hours = Math.max(0, Math.floor(Number(f.dealHours) || 0));
    if (hasDeal && (days > 365 || hours > 23)) { setErr('Countdown: days up to 365 and hours up to 23.'); return; }
    const dealPayload = hasDeal ? { dealDays: days, dealHours: hours } : {};
    try {
      if (product) {
        await cat.updateProduct(product._id, { name: f.name.trim(), sku: f.sku.trim(), price: Number(f.price), description: f.description.trim(), category: f.category, brand: f.brand, featured: f.featured, blackFriday: f.blackFriday, isActive: f.isActive, comparePrice: Number(f.comparePrice) || 0, ...dealPayload });
        if (files.length) {
          const fd = new FormData();
          files.forEach((file) => fd.append('images', file));
          if (!photos.length) { try { fd.append('visualSignature', JSON.stringify(await signatureFromSource(files[0]))); } catch { /* photos are still added */ } }
          await cat.addProductImages(product._id, fd);
        }
        toast.success('Product updated');
      } else {
        const fd = new FormData();
        fd.append('name', f.name.trim()); fd.append('sku', f.sku.trim()); fd.append('price', f.price); fd.append('description', f.description.trim());
        fd.append('category', f.category); fd.append('brand', f.brand); fd.append('featured', String(f.featured)); fd.append('blackFriday', String(f.blackFriday));
        if (f.comparePrice.trim()) fd.append('comparePrice', f.comparePrice);
        if (hasDeal) { fd.append('dealDays', String(days)); fd.append('dealHours', String(hours)); }
        files.forEach((file) => fd.append('images', file));
        if (files.length) { try { fd.append('visualSignature', JSON.stringify(await signatureFromSource(files[0]))); } catch { /* the product is still created without a visual signature */ } }
        await cat.createProduct(fd);
        toast.success('Product created. Add variants to make it purchasable.');
      }
      onSaved();
    } catch (e2) { setErr(errorMessage(e2)); } finally { setBusy(false); }
  };

  return (
    <Modal open onClose={onClose} title={product ? 'Edit product' : 'New product'} wide>
      <form onSubmit={submit} className="space-y-4">
        {err && <Alert>{err}</Alert>}
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Name"><input className="field" value={f.name} onChange={(e) => set('name', e.target.value)} /></Field>
          <Field label="SKU"><input className="field font-mono" value={f.sku} onChange={(e) => set('sku', e.target.value)} placeholder="HSA-1042" /></Field>
          <Field label="Selling price (₦)" hint="What the customer pays. Used when a variant has no price of its own."><input className="field" inputMode="decimal" value={f.price} onChange={(e) => set('price', e.target.value.replace(/[^\d.]/g, ''))} /></Field>
          <Field label="Original price (₦)" hint="Optional. Shown crossed out beside the selling price, so it must be higher. Use a price the product was really sold at."><input className="field" inputMode="decimal" placeholder="e.g. 45000" value={f.comparePrice} onChange={(e) => set('comparePrice', e.target.value.replace(/[^\d.]/g, ''))} /></Field>
          <Field label="Category"><select className="field" value={f.category} onChange={(e) => set('category', e.target.value)}><option value="">Choose…</option>{categories.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}</select></Field>
          <Field label="Brand"><select className="field" value={f.brand} onChange={(e) => set('brand', e.target.value)}><option value="">Choose…</option>{brands.map((b) => <option key={b._id} value={b._id}>{b.name}</option>)}</select></Field>
          <Field label={product ? 'Add photos' : 'Photos'} hint={`Up to 10 images in total.`}><input type="file" accept="image/*" multiple className="field file:mr-3 file:rounded-lg file:border-0 file:bg-brand-50 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-brand-700" onChange={(e) => setFiles([...(e.target.files ?? [])].slice(0, 10))} /></Field>
        </div>
        {product && photos.length > 0 && (
          <div>
            <p className="label">Current photos</p>
            <div className="flex flex-wrap gap-3">
              {photos.map((url) => (
                <div key={url} className="relative h-20 w-20 overflow-hidden rounded-xl border border-line">
                  <img src={mediaUrl(url)} alt="" className="h-full w-full object-cover" />
                  <button type="button" aria-label="Remove photo" className="absolute right-1 top-1 grid h-6 w-6 place-items-center rounded-full bg-black/70 text-white hover:bg-rose-600"
                    onClick={async () => { try { const updated = await cat.removeProductImage(product._id, url); setPhotos(updated.images ?? photos.filter((x) => x !== url)); } catch (e3) { setErr(errorMessage(e3)); } }}><LuX size={14} /></button>
                </div>
              ))}
            </div>
          </div>
        )}
        <Field label="Description"><textarea className="field min-h-24" value={f.description} onChange={(e) => set('description', e.target.value)} /></Field>
        <div className="rounded-2xl border border-line bg-brand-50/40 p-4">
          <p className="font-display text-sm font-bold">Deal countdown</p>
          <p className="mt-0.5 text-xs text-mute">Shows a ticking timer on the product. Enter how long it should run from now. Enter 0 and 0 to remove it. Leave both empty to keep it as it is.</p>
          {product?.dealEndsAt && new Date(product.dealEndsAt).getTime() > Date.now() && <Countdown endsAt={product.dealEndsAt} variant="block" className="mt-3" />}
          <div className="mt-3 grid grid-cols-2 gap-3">
            <Field label="Days"><input className="field" type="number" min={0} max={365} inputMode="numeric" placeholder="e.g. 3" value={f.dealDays} onChange={(e) => set('dealDays', e.target.value)} /></Field>
            <Field label="Hours"><input className="field" type="number" min={0} max={23} inputMode="numeric" placeholder="e.g. 12" value={f.dealHours} onChange={(e) => set('dealHours', e.target.value)} /></Field>
          </div>
        </div>
        <div className="flex flex-wrap gap-6 text-sm font-medium">
          <label className="flex items-center gap-2"><input type="checkbox" checked={f.featured} onChange={(e) => set('featured', e.target.checked)} className="h-4 w-4 accent-brand-600" /> Featured on the home page</label>
          <label className="flex items-center gap-2"><input type="checkbox" checked={f.blackFriday} onChange={(e) => set('blackFriday', e.target.checked)} className="h-4 w-4 accent-brand-600" /> Black Friday deal {f.blackFriday && Number(f.comparePrice) > Number(f.price) ? <span className="text-xs font-semibold text-emerald-700">({Math.round((1 - Number(f.price) / Number(f.comparePrice)) * 100)}% off)</span> : <span className="text-xs font-normal text-mute">(needs an original price, at most 75% off)</span>}</label>
          {product && <label className="flex items-center gap-2"><input type="checkbox" checked={f.isActive} onChange={(e) => set('isActive', e.target.checked)} className="h-4 w-4 accent-brand-600" /> Visible in the store</label>}
        </div>
        <div className="flex justify-end gap-2 pt-2"><button type="button" className="btn-ghost" onClick={onClose}>Cancel</button><button className="btn-primary" disabled={busy}>{busy ? 'Saving…' : product ? 'Save changes' : 'Create product'}</button></div>
      </form>
    </Modal>
  );
}

function Variants({ product, onClose }: { product: Product; onClose: () => void }) {
  const toast = useToast();
  const list = useAsync(() => cat.listVariants(product._id), [product._id]);
  const [adding, setAdding] = useState(false);
  const [stock, setStock] = useState<Record<string, string>>({});
  const [form, setForm] = useState({ sku: '', price: '', stock: '', attrs: '' });
  const [err, setErr] = useState('');

  const saveStock = async (v: Variant) => {
    const n = Number(stock[v._id]);
    if (!Number.isInteger(n) || n < 0) { toast.error('Stock must be a whole number, zero or more.'); return; }
    try { await cat.updateStock(v._id, n); toast.success('Stock updated'); setStock((s) => { const c = { ...s }; delete c[v._id]; return c; }); list.reload(); }
    catch (e) { toast.error(errorMessage(e)); }
  };
  const remove = async (v: Variant) => { try { await cat.deleteVariant(v._id); toast.success('Variant removed'); list.reload(); } catch (e) { toast.error(errorMessage(e)); } };
  const create = async (e: FormEvent) => {
    e.preventDefault(); setErr('');
    const attributes: Record<string, string> = {};
    for (const part of form.attrs.split(',').map((s) => s.trim()).filter(Boolean)) {
      const [k, ...rest] = part.split(':');
      if (!k || !rest.length) { setErr('Write attributes like  Colour: Black, Size: M'); return; }
      attributes[k.trim()] = rest.join(':').trim();
    }
    if (!form.sku.trim() || !Object.keys(attributes).length || form.stock === '') { setErr('SKU, stock and at least one attribute are required.'); return; }
    const fd = new FormData();
    fd.append('product', product._id); fd.append('sku', form.sku.trim()); fd.append('stock', form.stock);
    if (form.price) fd.append('price', form.price);
    fd.append('attributes', JSON.stringify(attributes));
    try { await cat.createVariant(fd); toast.success('Variant added'); setForm({ sku: '', price: '', stock: '', attrs: '' }); setAdding(false); list.reload(); }
    catch (e2) { setErr(errorMessage(e2)); }
  };

  return (
    <Modal open onClose={onClose} title={`Variants · ${product.name}`} wide>
      {list.loading && !list.data ? <PageLoader /> : list.error ? <ErrorState error={list.error} onRetry={list.reload} /> : (
        <div className="space-y-3">
          {(list.data ?? []).length === 0 && <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-800">This product has no variants yet, so customers cannot buy it.</p>}
          {(list.data ?? []).map((v) => (
            <div key={v._id} className="flex flex-wrap items-center gap-3 rounded-xl border border-line p-3">
              <div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold">{Object.entries(v.attributes).map(([k, val]) => `${k}: ${val}`).join(' · ')}</p><p className="font-mono text-xs text-mute">{v.sku} · {v.price && v.price > 0 ? money(v.price) : 'Product price'}</p></div>
              <input aria-label={`Stock for ${v.sku}`} className="field w-24 py-2" inputMode="numeric" value={stock[v._id] ?? String(v.stock)} onChange={(e) => setStock((s) => ({ ...s, [v._id]: e.target.value.replace(/\D/g, '') }))} />
              {stock[v._id] !== undefined && stock[v._id] !== String(v.stock) && <button className="btn-primary btn-sm" onClick={() => saveStock(v)}>Save</button>}
              <StatusBadge tone={v.stock === 0 ? 'red' : v.stock <= 10 ? 'amber' : 'green'}>{v.stock === 0 ? 'Out' : v.stock <= 10 ? 'Low' : 'In stock'}</StatusBadge>
              <button className="text-rose-600" aria-label={`Delete ${v.sku}`} onClick={() => remove(v)}><LuTrash2 /></button>
            </div>
          ))}
          {adding ? (
            <form onSubmit={create} className="space-y-3 rounded-xl bg-paper p-4">
              {err && <Alert>{err}</Alert>}
              <div className="grid gap-3 sm:grid-cols-3">
                <Field label="SKU"><input className="field font-mono" value={form.sku} onChange={(e) => setForm({ ...form, sku: e.target.value })} /></Field>
                <Field label="Stock"><input className="field" inputMode="numeric" value={form.stock} onChange={(e) => setForm({ ...form, stock: e.target.value.replace(/\D/g, '') })} /></Field>
                <Field label="Price (₦)" hint="Optional"><input className="field" inputMode="decimal" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value.replace(/[^\d.]/g, '') })} /></Field>
              </div>
              <Field label="Attributes" hint="Comma separated, like  Colour: Black, Size: M"><input className="field" value={form.attrs} onChange={(e) => setForm({ ...form, attrs: e.target.value })} /></Field>
              <div className="flex justify-end gap-2"><button type="button" className="btn-ghost btn-sm" onClick={() => setAdding(false)}>Cancel</button><button className="btn-primary btn-sm">Add variant</button></div>
            </form>
          ) : <button className="btn-ghost w-full" onClick={() => setAdding(true)}><LuPlus /> Add a variant</button>}
        </div>
      )}
    </Modal>
  );
}
