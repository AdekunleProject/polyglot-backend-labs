import { useEffect, useRef, useState } from 'react';
import { FaApple, FaGoogle } from 'react-icons/fa6';
import { errorMessage } from '../api/client';
import type { SocialProvider, TwoFactorChallenge } from '../api/auth';
import { useAuth } from '../context/AuthContext';
import { appleSignIn, FAKE_ACCOUNTS, fakeToken, renderGoogleButton, socialMode, type SocialResult } from '../lib/social';
import type { User } from '../types';
import { Spinner } from './ui';

interface Props {
  onUser: (user: User) => void;
  onChallenge: (c: TwoFactorChallenge) => void;
  onError: (message: string) => void;
}

const NAMES: Record<SocialProvider, string> = { google: 'Google', apple: 'Apple' };

export function SocialButtons({ onUser, onChallenge, onError }: Props) {
  const { signInSocial } = useAuth();
  const [busy, setBusy] = useState<SocialProvider | null>(null);
  const [picker, setPicker] = useState<SocialProvider | null>(null);
  const googleBox = useRef<HTMLDivElement>(null);
  const google = socialMode('google');

  const finish = async (provider: SocialProvider, r: SocialResult) => {
    setBusy(provider); onError('');
    try {
      const out = await signInSocial(provider, r.idToken, { firstname: r.firstname, lastname: r.lastname });
      if ('twoFactorRequired' in out) onChallenge(out); else onUser(out);
    } catch (err) { onError(errorMessage(err)); } finally { setBusy(null); setPicker(null); }
  };

  useEffect(() => {
    if (google !== 'real' || !googleBox.current) return;
    renderGoogleButton(googleBox.current, (idToken) => { void finish('google', { idToken }); }).catch((e: Error) => onError(e.message));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [google]);

  const click = async (provider: SocialProvider) => {
    const mode = socialMode(provider);
    if (mode === 'off') { onError(`Sign in with ${NAMES[provider]} is not switched on yet.`); return; }
    if (mode === 'fake') { setPicker(provider); return; }
    try { await finish(provider, await appleSignIn()); } catch (e) { if (e instanceof Error && !/popup_closed|user_cancelled/i.test(JSON.stringify(e))) onError(e.message || 'Apple sign-in was cancelled.'); }
  };

  const btn = 'flex w-full items-center justify-center gap-3 rounded-xl border border-line bg-white px-4 py-3 text-sm font-semibold text-ink transition hover:bg-paper disabled:opacity-60';

  return (
    <div className="space-y-3">
      {google === 'real' ? <div ref={googleBox} className="flex min-h-11 justify-center" /> : (
        <button type="button" className={btn} onClick={() => click('google')} disabled={!!busy}>{busy === 'google' ? <Spinner /> : <FaGoogle className="text-[#ea4335]" />} Continue with Google</button>
      )}
      <button type="button" className={btn} onClick={() => click('apple')} disabled={!!busy}>{busy === 'apple' ? <Spinner /> : <FaApple className="text-lg" />} Continue with Apple</button>
      {picker && (
        <div className="rounded-2xl border border-dashed border-brand-300 bg-brand-50/60 p-3" role="dialog" aria-label={`Pick a ${NAMES[picker]} account`}>
          <p className="text-xs font-bold uppercase tracking-wider text-brand-700">Test mode · pick a {NAMES[picker]} account</p>
          <div className="mt-2 space-y-2">
            {FAKE_ACCOUNTS.map((a) => (
              <button key={a.email} type="button" disabled={!!busy} onClick={() => finish(picker, { idToken: fakeToken(picker, a.email, a.name), firstname: a.name.split(' ')[0], lastname: a.name.split(' ').slice(1).join(' ') })}
                className="block w-full rounded-lg bg-white px-3 py-2 text-left ring-1 ring-line hover:ring-brand-500">
                <span className="block text-sm font-semibold">{a.name} <span className="font-normal text-mute">· {a.email}</span></span>
                <span className="block text-xs text-mute">{a.note}</span>
              </button>
            ))}
          </div>
          <button type="button" className="mt-2 text-xs font-semibold text-brand-600 hover:underline" onClick={() => setPicker(null)}>Cancel</button>
        </div>
      )}
    </div>
  );
}

export function OrDivider() {
  return <div className="my-6 flex items-center gap-3 text-xs font-semibold uppercase tracking-wider text-mute"><span className="h-px flex-1 bg-line" />or<span className="h-px flex-1 bg-line" /></div>;
}
