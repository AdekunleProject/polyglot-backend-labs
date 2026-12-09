import type { Backend, LoginResult, PayResult, RealtimeEvent } from './backend';
import { ApiError, type AuthResult, type ScanCredential } from './types';
import { API_URL } from '../lib/env';
import { read, write } from '../lib/storage';

const ACCESS = 'hc.access';
const REFRESH = 'hc.refresh';

export const tokens = {
  get access() { return read(ACCESS); },
  get refresh() { return read(REFRESH); },
  set(access: string | null, refresh: string | null) {
    write(ACCESS, access);
    write(REFRESH, refresh);
  },
};

let onSignedOut: () => void = () => undefined;
export const whenSignedOut = (fn: () => void) => { onSignedOut = fn; };

function messageOf(body: unknown, fallback: string): string {
  const m = (body as { message?: string | string[] } | null)?.message;
  if (Array.isArray(m)) return m.join(' ');
  return m || fallback;
}

let refreshing: Promise<boolean> | null = null;
async function refreshTokens(): Promise<boolean> {
  if (!tokens.refresh) return false;
  refreshing ??= (async () => {
    try {
      const res = await fetch(`${API_URL}/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken: tokens.refresh }),
      });
      if (!res.ok) return false;
      const data = (await res.json()) as { accessToken: string; refreshToken: string };
      tokens.set(data.accessToken, data.refreshToken);
      return true;
    } catch {
      return false;
    } finally {
      refreshing = null;
    }
  })();
  return refreshing;
}

async function call<T>(method: string, path: string, body?: unknown, headers: Record<string, string> = {}, retry = true): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, {
      method,
      headers: {
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(tokens.access ? { Authorization: `Bearer ${tokens.access}` } : {}),
        ...headers,
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError(0, 'Cannot reach the server. Check your connection and try again.');
  }
  if (res.status === 401 && retry && tokens.refresh && (await refreshTokens())) {
    return call<T>(method, path, body, headers, false);
  }
  const text = await res.text();
  const data: unknown = text ? JSON.parse(text) : null;
  if (!res.ok) {
    if (res.status === 401 && path !== '/auth/login' && !path.startsWith('/app-lock')) onSignedOut();
    throw new ApiError(res.status, messageOf(data, `Request failed (${res.status})`));
  }
  return data as T;
}

const permitHeader = (permit: string) => ({ 'X-Scan-Permit': permit });

export const http: Backend = {
  async login(email, password) {
    const result = await call<LoginResult>('POST', '/auth/login', { email, password, deviceName: 'Web' });
    if ('accessToken' in result) tokens.set(result.accessToken, result.refreshToken);
    return result;
  },
  async twoFactorLogin(challengeToken, code) {
    const result = await call<AuthResult>('POST', '/auth/2fa/login', { challengeToken, code, deviceName: 'Web' });
    tokens.set(result.accessToken, result.refreshToken);
    return result;
  },
  register: (input) => call('POST', '/auth/register', input),
  async verifyEmail(email, code) { await call('POST', '/auth/verify-email', { email, code }); },
  async resendVerification(email) { await call('POST', '/auth/resend-verification', { email }); },
  me: () => call('GET', '/users/me'),
  async logout() {
    try { await call('POST', '/auth/logout', { refreshToken: tokens.refresh ?? undefined }); } finally { tokens.set(null, null); }
  },

  conversations: () => call('GET', '/conversations'),
  messages: (id, cursor) => call('GET', `/conversations/${id}/messages?limit=40${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ''}`),
  send: (id, body, clientId) => call('POST', `/conversations/${id}/messages`, { clientId, type: 'text', body }),
  async markRead(id, upToId) { await call('POST', `/conversations/${id}/read`, { upToId }); },
  people: (q) => call('GET', `/people?q=${encodeURIComponent(q)}`),
  openDirect: (userId) => call('POST', '/conversations/direct', { userId }),

  myCode: () => call('GET', '/contacts/qr'),
  resetCode: () => call('POST', '/contacts/qr/reset'),
  async setQrEnabled(enabled) { await call('PATCH', '/contacts/qr', { enabled }); },
  async scanPermit(credential: ScanCredential) {
    const r = await call<{ permit: string }>('POST', '/app-lock/scan-permit', credential);
    return r.permit;
  },
  scan: (code, permit) => call('POST', '/contacts/scan', { code }, permitHeader(permit)),
  resolveQr: (code, permit) => call('POST', '/wallet/pay-qr/resolve', { code }, permitHeader(permit)),
  payQr: (code, amount, note, key, permit): Promise<PayResult> =>
    call('POST', '/wallet/pay-qr', { code, amount, note: note || undefined, idempotencyKey: key }, permitHeader(permit)),
  payInChat: (id, amount, note, key): Promise<PayResult> =>
    call('POST', `/wallet/chats/${id}/pay`, { amount, note: note || undefined, idempotencyKey: key }),

  wallet: () => call('GET', '/wallet'),
  transactions: (cursor) => call('GET', `/wallet/transactions?limit=30${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ''}`),
  fund: (amount) => call('POST', '/wallet/fund', { amount }),

  alerts: () => call('GET', '/staff-alerts?limit=50'),
  async markAlertsRead(ids) { await call('POST', '/staff-alerts/read', ids ? { ids } : {}); },

  lockStatus: () => call('GET', '/app-lock'),
  async lockEnable(passcode) { await call('POST', '/app-lock', { passcode }); },
  async lockDisable(passcode) { await call('DELETE', '/app-lock', { passcode }); },
  async lockNow() { await call('POST', '/app-lock/lock'); },
  async unlock(passcode) { await call('POST', '/app-lock/unlock', { passcode }); },

  sessions: () => call('GET', '/auth/sessions'),
  async revokeSession(id) { await call('DELETE', `/auth/sessions/${id}`); },

  listen(onEvent: (e: RealtimeEvent) => void) {
    let stop = () => undefined as void;
    let cancelled = false;
    void import('socket.io-client').then(({ io }) => {
      if (cancelled) return;
      const socket = io(API_URL, { auth: { token: tokens.access }, transports: ['websocket'] });
      socket.on('message:new', (message) => onEvent({ type: 'message:new', message }));
      socket.on('message:read', (p: { conversationId: string; upToId: number }) => onEvent({ type: 'message:read', ...p }));
      socket.on('conversation:new', (p: { id?: string; conversationId?: string }) =>
        onEvent({ type: 'conversation:new', conversationId: p.conversationId ?? p.id ?? '' }));
      socket.on('typing', (p: { conversationId: string; userId: number; isTyping: boolean }) => onEvent({ type: 'typing', ...p }));
      socket.on('wallet:updated', () => onEvent({ type: 'wallet:updated' }));
      socket.on('staff:alert', (alert) => onEvent({ type: 'staff:alert', alert }));
      stop = () => { socket.disconnect(); };
    });
    return () => { cancelled = true; stop(); };
  },
};
