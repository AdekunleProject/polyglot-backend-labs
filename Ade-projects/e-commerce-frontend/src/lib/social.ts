import { DEMO } from '../demo/server';
import type { SocialProvider } from '../api/auth';

const GOOGLE_ID = (import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined) ?? '';
const APPLE_ID = (import.meta.env.VITE_APPLE_CLIENT_ID as string | undefined) ?? '';
const APPLE_REDIRECT = (import.meta.env.VITE_APPLE_REDIRECT_URI as string | undefined) ?? '';
const fake = () => DEMO || import.meta.env.VITE_SOCIAL_FAKE === 'true';

export type SocialMode = 'fake' | 'real' | 'off';

export function socialMode(provider: SocialProvider): SocialMode {
  if (fake()) return 'fake';
  if (provider === 'google') return GOOGLE_ID ? 'real' : 'off';
  return APPLE_ID && APPLE_REDIRECT ? 'real' : 'off';
}

/** Pretend accounts for the test switch. The backend (SOCIAL_LOGIN_FAKE) and the demo read this token. */
export const FAKE_ACCOUNTS = [
  { email: 'ada@demo.shop', name: 'Ada Obi', note: 'Has an account. It will be linked.' },
  { email: 'chidi.okafor@example.com', name: 'Chidi Okafor', note: 'New. An account is created.' },
];

export const fakeToken = (provider: SocialProvider, email: string, name: string) => `fake:${provider}:${email}:${name}`;

export interface SocialResult { idToken: string; firstname?: string; lastname?: string }

function loadScript(src: string): Promise<void> {
  return new Promise((resolve, reject) => {
    if (document.querySelector(`script[src="${src}"]`)) return resolve();
    const s = document.createElement('script');
    s.src = src; s.async = true;
    s.onload = () => resolve();
    s.onerror = () => reject(new Error('Could not load the sign-in script. Check your connection.'));
    document.head.appendChild(s);
  });
}

interface GoogleId {
  initialize: (o: { client_id: string; callback: (r: { credential: string }) => void }) => void;
  renderButton: (el: HTMLElement, o: Record<string, unknown>) => void;
}
interface AppleAuth {
  init: (o: Record<string, unknown>) => void;
  signIn: () => Promise<{ authorization: { id_token: string }; user?: { name?: { firstName?: string; lastName?: string } } }>;
}
const w = window as unknown as { google?: { accounts: { id: GoogleId } }; AppleID?: { auth: AppleAuth } };

/** Draws Google's own button (the only reliable way to get an ID token). */
export async function renderGoogleButton(el: HTMLElement, onToken: (idToken: string) => void) {
  await loadScript('https://accounts.google.com/gsi/client');
  const id = w.google?.accounts.id;
  if (!id) throw new Error('Google sign-in did not load.');
  id.initialize({ client_id: GOOGLE_ID, callback: (r) => onToken(r.credential) });
  id.renderButton(el, { type: 'standard', theme: 'outline', size: 'large', text: 'continue_with', shape: 'rectangular', width: Math.min(400, el.clientWidth || 360) });
}

export async function appleSignIn(): Promise<SocialResult> {
  await loadScript('https://appleid.cdn-apple.com/appleauth/static/jsapi/appleid/1/en_US/appleid.auth.js');
  const auth = w.AppleID?.auth;
  if (!auth) throw new Error('Apple sign-in did not load.');
  auth.init({ clientId: APPLE_ID, scope: 'name email', redirectURI: APPLE_REDIRECT, usePopup: true });
  const r = await auth.signIn();
  return { idToken: r.authorization.id_token, firstname: r.user?.name?.firstName, lastname: r.user?.name?.lastName };
}
