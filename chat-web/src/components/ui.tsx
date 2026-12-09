import { useEffect, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode } from 'react';
import { LuLoaderCircle, LuX } from 'react-icons/lu';
import { initials } from '../lib/format';

const HUES = ['#0e5e5a', '#7a4b1e', '#3b4f8c', '#7b2d4f', '#4b6a2a', '#5b3f8f', '#8a3b2b'];
export function Avatar({ person, size = 44 }: { person: { id: number; firstname: string; lastname: string }; size?: number }) {
  return (
    <span
      aria-hidden="true"
      className="inline-flex shrink-0 items-center justify-center rounded-full font-display font-semibold text-white"
      style={{ width: size, height: size, background: HUES[person.id % HUES.length], fontSize: size * 0.36 }}
    >
      {initials(person)}
    </span>
  );
}

export function Spinner({ className = '' }: { className?: string }) {
  return <LuLoaderCircle className={`animate-spin ${className}`} aria-label="Loading" />;
}

type Tone = 'primary' | 'quiet' | 'danger' | 'money';
const TONES: Record<Tone, string> = {
  primary: 'bg-sent text-sent-ink hover:brightness-110',
  quiet: 'border border-line bg-surface text-ink hover:bg-raised',
  danger: 'bg-danger text-white hover:brightness-110',
  money: 'bg-saffron text-[#1d1403] hover:brightness-105',
};

export function Button({ tone = 'primary', busy, className = '', children, disabled, ...rest }:
  ButtonHTMLAttributes<HTMLButtonElement> & { tone?: Tone; busy?: boolean }) {
  return (
    <button
      {...rest}
      disabled={disabled || busy}
      className={`inline-flex h-11 items-center justify-center gap-2 rounded-xl px-5 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-55 ${TONES[tone]} ${className}`}
    >
      {busy && <Spinner />}
      {children}
    </button>
  );
}

export function IconButton({ label, className = '', children, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <button {...rest} aria-label={label} title={label}
      className={`inline-flex h-10 w-10 items-center justify-center rounded-xl text-lg text-ink-soft transition hover:bg-raised hover:text-ink ${className}`}>
      {children}
    </button>
  );
}

export function Field({ label, hint, error, ...rest }: InputHTMLAttributes<HTMLInputElement> & { label: string; hint?: string; error?: string }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-medium text-ink">{label}</span>
      <input
        {...rest}
        className="h-11 w-full rounded-xl border border-line bg-surface px-3.5 text-[15px] text-ink placeholder:text-mute focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/25"
      />
      {error ? <span className="mt-1 block text-xs text-danger">{error}</span> : hint ? <span className="mt-1 block text-xs text-mute">{hint}</span> : null}
    </label>
  );
}

export function Sheet({ title, onClose, children, wide }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  useEffect(() => {
    const on = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', on);
    return () => window.removeEventListener('keydown', on);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center" role="dialog" aria-modal="true" aria-label={title}>
      <button aria-label="Close" onClick={onClose} className="anim-fade absolute inset-0 bg-[#06121b]/55" />
      <div className={`anim-sheet relative max-h-[92dvh] w-full overflow-y-auto rounded-t-3xl bg-surface p-5 shadow-card sm:rounded-3xl sm:p-6 ${wide ? 'sm:max-w-lg' : 'sm:max-w-md'}`}>
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="text-xl font-semibold text-ink">{title}</h2>
          <IconButton label="Close" onClick={onClose}><LuX /></IconButton>
        </div>
        {children}
      </div>
    </div>
  );
}

export function Empty({ icon, title, children }: { icon: ReactNode; title: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center px-8 py-14 text-center">
      <span className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-sent-soft text-2xl text-brand">{icon}</span>
      <h3 className="text-lg font-semibold text-ink">{title}</h3>
      {children && <p className="mt-1.5 max-w-xs text-sm text-mute">{children}</p>}
    </div>
  );
}

export function PageHeader({ title, children, max = '' }: { title: string; children?: ReactNode; max?: string }) {
  return (
    <header className={`mx-auto flex w-full items-center justify-between gap-3 px-5 pb-3 pt-6 lg:px-8 ${max}`}>
      <h1 className="text-[28px] font-semibold leading-tight text-ink">{title}</h1>
      <div className="flex items-center gap-1">{children}</div>
    </header>
  );
}

export function Logo({ size = 36 }: { size?: number }) {
  return (
    <span className="inline-flex items-center justify-center rounded-xl bg-deep" style={{ width: size, height: size }}>
      <svg viewBox="0 0 32 32" width={size * 0.62} height={size * 0.62} aria-hidden="true">
        <path d="M5 8a3 3 0 0 1 3-3h16a3 3 0 0 1 3 3v11a3 3 0 0 1-3 3H15l-6 5v-5H8a3 3 0 0 1-3-3Z" fill="#3fb8ae" />
        <path d="M11 11v7M11 14.5h10M21 11v7" stroke="#0f2a3d" strokeWidth="2.2" strokeLinecap="round" />
      </svg>
    </span>
  );
}
