import { useState, type FormEvent } from 'react';
import { api, ApiError } from '../api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { DEMO } from '../lib/env';
import { DEMO_ACCOUNTS } from '../demo/server';
import { Button, Field, Logo } from '../components/ui';

type Step = 'in' | 'up' | 'verify';

export function AuthPage() {
  const { login } = useAuth();
  const toast = useToast();
  const [step, setStep] = useState<Step>('in');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [form, setForm] = useState({ firstname: '', lastname: '', username: '', email: '', password: '', code: '' });
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm((f) => ({ ...f, [k]: e.target.value }));

  async function run(fn: () => Promise<void>) {
    setBusy(true);
    setError('');
    try { await fn(); } catch (err) { setError(err instanceof ApiError ? err.message : 'Something went wrong. Try again.'); } finally { setBusy(false); }
  }

  const signIn = (e: FormEvent) => { e.preventDefault(); void run(async () => {
    const r = await login(form.email, form.password);
    if ('twoFactorRequired' in r) setError('This account uses two-factor sign-in, which the web app does not support yet.');
  }); };

  const signUp = (e: FormEvent) => { e.preventDefault(); void run(async () => {
    await api.register({ firstname: form.firstname, lastname: form.lastname, username: form.username, email: form.email, password: form.password });
    setStep('verify');
  }); };

  const verify = (e: FormEvent) => { e.preventDefault(); void run(async () => {
    await api.verifyEmail(form.email, form.code);
    toast.success('Email verified. You can sign in now.');
    setStep('in');
  }); };

  return (
    <div className="grid min-h-full lg:grid-cols-[1.05fr_1fr]">
      <aside className="relative hidden overflow-hidden bg-deep p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <div className="flex items-center gap-3"><Logo size={40} /><span className="font-display text-2xl font-semibold">Harlim Chat</span></div>
        <div className="max-w-md">
          <h2 className="font-display text-5xl font-semibold leading-[1.05]">Message people. Pay them in the same thread.</h2>
          <p className="mt-5 text-lg text-white/70">Share your code, scan a friend’s, and send naira without leaving the conversation.</p>
        </div>
        <div className="flex items-end gap-4" aria-hidden="true">
          <div className="max-w-[15rem] rounded-2xl rounded-bl-md bg-white/10 px-4 py-3 text-sm">Did the fabric arrive?</div>
          <div className="rounded-2xl rounded-br-md border border-saffron/50 bg-saffron/15 px-4 py-3">
            <p className="text-xs text-white/60">You sent</p>
            <p className="font-display text-2xl font-semibold text-saffron">₦15,000.00</p>
          </div>
        </div>
      </aside>
      <main className="flex items-center justify-center px-5 py-10">
        <div className="w-full max-w-sm">
          <div className="mb-8 flex items-center gap-3 lg:hidden"><Logo /><span className="font-display text-xl font-semibold text-ink">Harlim Chat</span></div>
          {step === 'in' && (
            <form onSubmit={signIn} className="space-y-4">
              <h1 className="text-3xl font-semibold text-ink">Welcome back</h1>
              <Field label="Email" type="email" autoComplete="email" value={form.email} onChange={set('email')} required />
              <Field label="Password" type="password" autoComplete="current-password" value={form.password} onChange={set('password')} required />
              {error && <p className="text-sm text-danger" role="alert">{error}</p>}
              <Button type="submit" className="w-full" busy={busy}>Sign in</Button>
              {DEMO && (
                <div className="rounded-xl border border-dashed border-line p-3.5 text-sm">
                  <p className="mb-2 font-medium text-ink">Demo accounts</p>
                  <div className="flex flex-wrap gap-2">
                    <button type="button" className="rounded-lg bg-raised px-3 py-1.5 font-medium text-ink hover:bg-sent-soft" onClick={() => setForm((f) => ({ ...f, ...DEMO_ACCOUNTS.customer }))}>Customer</button>
                    <button type="button" className="rounded-lg bg-raised px-3 py-1.5 font-medium text-ink hover:bg-sent-soft" onClick={() => setForm((f) => ({ ...f, ...DEMO_ACCOUNTS.manager }))}>Manager</button>
                  </div>
                </div>
              )}
              <p className="text-center text-sm text-mute">New here? <button type="button" className="font-semibold text-brand" onClick={() => { setError(''); setStep('up'); }}>Create an account</button></p>
            </form>
          )}
          {step === 'up' && (
            <form onSubmit={signUp} className="space-y-4">
              <h1 className="text-3xl font-semibold text-ink">Create your account</h1>
              <div className="grid grid-cols-2 gap-3">
                <Field label="First name" value={form.firstname} onChange={set('firstname')} required />
                <Field label="Last name" value={form.lastname} onChange={set('lastname')} required />
              </div>
              <Field label="Username" hint="Lowercase letters, digits and underscores." value={form.username} onChange={set('username')} pattern="[a-z0-9_]{3,30}" required />
              <Field label="Email" type="email" autoComplete="email" value={form.email} onChange={set('email')} required />
              <Field label="Password" type="password" autoComplete="new-password" minLength={8} value={form.password} onChange={set('password')} required />
              {error && <p className="text-sm text-danger" role="alert">{error}</p>}
              <Button type="submit" className="w-full" busy={busy}>Create account</Button>
              <p className="text-center text-sm text-mute">Have an account? <button type="button" className="font-semibold text-brand" onClick={() => { setError(''); setStep('in'); }}>Sign in</button></p>
            </form>
          )}
          {step === 'verify' && (
            <form onSubmit={verify} className="space-y-4">
              <h1 className="text-3xl font-semibold text-ink">Check your email</h1>
              <p className="text-sm text-ink-soft">We sent a 6-digit code to {form.email}.{DEMO ? ' In the demo, use 123456.' : ''}</p>
              <Field label="Verification code" inputMode="numeric" maxLength={6} autoFocus value={form.code} onChange={set('code')} required />
              {error && <p className="text-sm text-danger" role="alert">{error}</p>}
              <Button type="submit" className="w-full" busy={busy}>Verify email</Button>
              <button type="button" className="w-full text-sm font-semibold text-brand" onClick={() => { void api.resendVerification(form.email).then(() => toast.success('A new code is on its way.')); }}>Send a new code</button>
            </form>
          )}
        </div>
      </main>
    </div>
  );
}
