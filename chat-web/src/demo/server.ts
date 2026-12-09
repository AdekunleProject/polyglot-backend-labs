import type { Backend, LoginResult, PayResult, RealtimeEvent, RegisterInput } from '../api/backend';
import {
  ApiError, type AppLockStatus, type Conversation, type Me, type Message, type Person,
  type ScanCredential, type SessionRow, type StaffAlert, type WalletTx,
} from '../api/types';

/**
 * A small pretend server that runs in the browser, so the app can be tried
 * without any backend. It follows the same rules as the real one: a code from
 * "My code" can be scanned, scanning and paying need a confirmation first, and
 * money is counted in kobo.
 */

interface Account extends Me { password: string }
interface Thread { id: string; peerId: number; messages: Message[]; unread: number }

const PASSWORD = 'Demo#2026';
const delay = (ms = 220) => new Promise((r) => setTimeout(r, ms));
const iso = (minutesAgo: number) => new Date(Date.now() - minutesAgo * 60000).toISOString();

const people: Account[] = [
  { id: 1, username: 'tolu', firstname: 'Tolu', lastname: 'Bakare', email: 'demo@harlim.chat', role: 'customer', phoneNumber: '+2348012345678', isVerified: true, twoFactorEnabled: false, hasPassword: true, password: PASSWORD },
  { id: 2, username: 'amaka', firstname: 'Amaka', lastname: 'Eze', email: 'amaka@example.com', role: 'customer', phoneNumber: null, isVerified: true, twoFactorEnabled: false, password: PASSWORD },
  { id: 3, username: 'kunle', firstname: 'Kunle', lastname: 'Adeyemi', email: 'kunle@example.com', role: 'customer', phoneNumber: null, isVerified: true, twoFactorEnabled: false, password: PASSWORD },
  { id: 4, username: 'ngozi', firstname: 'Ngozi', lastname: 'Obi', email: 'ngozi@example.com', role: 'customer', phoneNumber: null, isVerified: true, twoFactorEnabled: false, password: PASSWORD },
  { id: 5, username: 'sade', firstname: 'Sade', lastname: 'Williams', email: 'sade@example.com', role: 'customer', phoneNumber: null, isVerified: true, twoFactorEnabled: false, password: PASSWORD },
  { id: 6, username: 'ibrahim', firstname: 'Ibrahim', lastname: 'Musa', email: 'ibrahim@example.com', role: 'customer', phoneNumber: null, isVerified: true, twoFactorEnabled: false, password: PASSWORD },
  { id: 9, username: 'manager', firstname: 'Funmi', lastname: 'Alade', email: 'manager@harlim.chat', role: 'manager', phoneNumber: null, isVerified: true, twoFactorEnabled: false, hasPassword: true, password: PASSWORD },
];

const replies = [
  'Sounds good to me.',
  'Got it, thank you!',
  'Let me check and get back to you.',
  'Perfect. See you then.',
  'Ha, that made my day.',
  'Can we talk about it tomorrow?',
];

let nextMessageId = 100;
let nextTxId = 500;
const threads: Thread[] = [];
const balances = new Map<number, number>([[1, 18_450_000], [9, 5_000_000]]);
const transactions: (WalletTx & { userId: number })[] = [];
const alerts: StaffAlert[] = [];
const locks = new Map<number, { passcode: string; locked: boolean } | null>();
const permits = new Map<string, { userId: number; expires: number }>();
const qrOn = new Map<number, boolean>();
const qrVersion = new Map<number, number>();
const listeners = new Set<(e: RealtimeEvent) => void>();
const idempotent = new Map<string, PayResult>();
let current: Account | null = null;

const emit = (e: RealtimeEvent) => listeners.forEach((l) => l(e));
const byId = (id: number) => people.find((p) => p.id === id)!;
const asPerson = (p: Account): Person => ({ id: p.id, username: p.username, firstname: p.firstname, lastname: p.lastname, lastSeenAt: iso(p.id * 7) });
const publicMe = (a: Account): Me => { const { password: _p, ...rest } = a; return rest; };
const need = (): Account => { if (!current) throw new ApiError(401, 'Sign in to continue'); return current; };
const codeOf = (id: number) => `chatqr:demo.${id}.${qrVersion.get(id) ?? 1}`;

function seed() {
  const add = (peerId: number, lines: [boolean, string, number][], unread = 0) => {
    const id = `c${peerId}`;
    const messages = lines.map(([mine, body, ago]): Message => ({
      id: nextMessageId++, conversationId: id, senderId: mine ? 1 : peerId, type: 'text', body, replyToId: null, media: null,
      clientId: null, createdAt: iso(ago), editedAt: null, deleted: false, ...(mine ? { status: 'read' as const } : {}),
    }));
    threads.push({ id, peerId, messages, unread });
  };
  add(2, [[false, 'Are we still on for Saturday?', 190], [true, 'Yes! I booked the table for 7.', 184], [false, 'Lovely. I will bring the photos from Abuja.', 181], [false, 'Also, did the fabric arrive?', 22]], 2);
  add(3, [[true, 'Sent you the invoice this morning.', 1500], [false, 'Received. I will pay before Friday.', 1490]]);
  add(4, [[false, 'Happy birthday, Tolu! 🎂', 4300], [true, 'Thank you Ngozi, you remembered!', 4290]]);
  add(5, [[true, 'Can you share the delivery address?', 8700], [false, 'Plot 14, Admiralty Way, Lekki.', 8690]]);
  const t = threads[1];
  const txId = nextTxId++;
  t.messages.push({ id: nextMessageId++, conversationId: t.id, senderId: 1, type: 'payment', body: 'Sent ₦15,000.00 · Fabric deposit', replyToId: null,
    media: { kind: 'payment', transactionId: txId, amount: 1_500_000, currency: 'NGN', note: 'Fabric deposit' }, clientId: null, createdAt: iso(1400), editedAt: null, deleted: false, status: 'read' });
  transactions.push({ id: txId, userId: 1, amount: 1_500_000, status: 'success', note: 'Fabric deposit', createdAt: iso(1400), direction: 'out', counterparty: { username: 'kunle', firstname: 'Kunle', lastname: 'Adeyemi' } });
  transactions.push({ id: nextTxId++, userId: 1, amount: 5_000_000, status: 'success', note: 'Wallet top-up', createdAt: iso(5000), direction: 'in', counterparty: null });
  const staff = (event: string, title: string, body: string, ago: number, read: boolean) =>
    alerts.push({ id: alerts.length + 1, event, title, body, data: {}, readAt: read ? iso(ago - 1) : null, createdAt: iso(ago) });
  staff('report.created', 'New report to review', 'Amaka Eze reported a message in "Weekend plans" as spam.', 14, false);
  staff('wallet.large_transfer', 'Large transfer', 'Kunle Adeyemi sent ₦450,000.00 to Ibrahim Musa.', 95, false);
  staff('user.registered', 'New customer', 'Sade Williams joined and verified their email.', 640, true);
}
seed();

function view(t: Thread): Conversation {
  const peer = byId(t.peerId);
  const last = t.messages[t.messages.length - 1];
  return {
    id: t.id, type: 'direct', title: null, peer: asPerson(peer), unread: t.unread, muted: false,
    lastMessage: last ? { id: last.id, type: last.type, senderId: last.senderId, createdAt: last.createdAt,
      preview: last.type === 'payment' ? last.body ?? 'Payment' : last.body ?? '' } : null,
    lastActivityAt: last?.createdAt ?? iso(0),
  };
}

function threadFor(userId: number): Thread {
  let t = threads.find((x) => x.peerId === userId);
  if (!t) { t = { id: `c${userId}`, peerId: userId, messages: [], unread: 0 }; threads.push(t); }
  return t;
}

function post(t: Thread, senderId: number, body: string, extra: Partial<Message> = {}): Message {
  const m: Message = { id: nextMessageId++, conversationId: t.id, senderId, type: 'text', body, replyToId: null, media: null,
    clientId: null, createdAt: new Date().toISOString(), editedAt: null, deleted: false, ...(senderId === 1 ? { status: 'sent' as const } : {}), ...extra };
  t.messages.push(m);
  return m;
}

function pretendReply(t: Thread) {
  const peer = byId(t.peerId);
  setTimeout(() => emit({ type: 'typing', conversationId: t.id, userId: peer.id, isTyping: true }), 900);
  setTimeout(() => {
    emit({ type: 'typing', conversationId: t.id, userId: peer.id, isTyping: false });
    const reply = post(t, peer.id, replies[Math.floor(Math.random() * replies.length)]);
    t.messages.filter((m) => m.senderId === 1).forEach((m) => { m.status = 'read'; });
    emit({ type: 'message:read', conversationId: t.id, upToId: reply.id });
    emit({ type: 'message:new', message: reply });
  }, 2600);
}

function confirmCredential(user: Account, c: ScanCredential): void {
  const lock = locks.get(user.id);
  if (lock) {
    if ('biometric' in c) return;
    if (!('passcode' in c) || !c.passcode) throw new ApiError(400, 'Enter your app passcode.');
    if (c.passcode !== lock.passcode) throw new ApiError(401, 'Wrong passcode');
    return;
  }
  if (!('password' in c) || !c.password) throw new ApiError(400, 'Enter your account password.');
  if (c.password !== user.password) throw new ApiError(401, 'Wrong password');
}

function usePermit(userId: number, permit: string | undefined, consume: boolean) {
  const p = permit ? permits.get(permit) : undefined;
  if (!p || p.userId !== userId || p.expires < Date.now()) {
    throw new ApiError(428, 'Confirm with your app passcode or password first.');
  }
  if (consume) permits.delete(permit!);
}

function resolveCode(me: Account, code: string): Account {
  const m = /^chatqr:demo\.(\d+)\.(\d+)$/.exec(code.trim());
  const target = m ? people.find((p) => p.id === Number(m[1])) : undefined;
  if (!m || !target || Number(m[2]) !== (qrVersion.get(target.id) ?? 1) || qrOn.get(target.id) === false) throw new ApiError(404, 'Invalid or expired code');
  if (target.id === me.id) throw new ApiError(400, 'That is your own code');
  return target;
}

function move(me: Account, to: Account, amount: number, note: string, t: Thread): PayResult {
  const balance = balances.get(me.id) ?? 0;
  if (amount < 100) throw new ApiError(400, 'The smallest transfer is ₦1.00');
  if (amount > 50_000_000) throw new ApiError(400, 'The most you can send at once is ₦500,000.00');
  if (balance < amount) throw new ApiError(400, 'Not enough money in your wallet');
  balances.set(me.id, balance - amount);
  balances.set(to.id, (balances.get(to.id) ?? 0) + amount);
  const id = nextTxId++;
  const who = { username: to.username, firstname: to.firstname, lastname: to.lastname };
  transactions.unshift({ id, userId: me.id, amount, status: 'success', note: note || null, createdAt: new Date().toISOString(), direction: 'out', counterparty: who });
  const naira = new Intl.NumberFormat('en-NG', { style: 'currency', currency: 'NGN' }).format(amount / 100);
  const message = post(t, me.id, `Sent ${naira}${note ? ` · ${note}` : ''}`, {
    type: 'payment', media: { kind: 'payment', transactionId: id, amount, currency: 'NGN', note: note || null }, status: 'delivered',
  });
  emit({ type: 'wallet:updated' });
  emit({ type: 'message:new', message });
  if (amount >= 10_000_000) {
    const alert: StaffAlert = { id: alerts.length + 1, event: 'wallet.large_transfer', title: 'Large transfer',
      body: `${me.firstname} ${me.lastname} sent ${naira} to ${to.firstname} ${to.lastname}.`, data: {}, readAt: null, createdAt: new Date().toISOString() };
    alerts.unshift(alert);
    if (current?.role !== 'customer') emit({ type: 'staff:alert', alert });
  }
  setTimeout(() => {
    const thanks = post(t, to.id, 'Received, thank you! 🙏');
    emit({ type: 'message:new', message: thanks });
  }, 2400);
  return { transaction: { id, amount }, message, payee: asPerson(to) };
}

const sessionsList: SessionRow[] = [
  { id: 's1', deviceName: 'Web', createdAt: iso(5), current: true },
  { id: 's2', deviceName: 'Tecno Spark 10, Android', createdAt: iso(3000) },
  { id: 's3', deviceName: 'MacBook Air, Safari', createdAt: iso(9000) },
];

export const demo: Backend = {
  async login(email, password): Promise<LoginResult> {
    await delay();
    const a = people.find((p) => p.email === email.trim().toLowerCase());
    if (!a || a.password !== password) throw new ApiError(401, 'Wrong email or password');
    current = a;
    return { accessToken: 'demo', refreshToken: 'demo', user: publicMe(a) };
  },
  async twoFactorLogin() { await delay(); throw new ApiError(400, 'Two-factor sign-in is not part of the demo'); },
  async register(input: RegisterInput) {
    await delay(400);
    if (people.some((p) => p.email === input.email.toLowerCase())) throw new ApiError(409, 'That email is already registered');
    if (people.some((p) => p.username === input.username)) throw new ApiError(409, 'That username is taken');
    people.push({ id: people.length + 20, username: input.username, firstname: input.firstname, lastname: input.lastname, email: input.email.toLowerCase(),
      role: 'customer', phoneNumber: null, isVerified: false, twoFactorEnabled: false, hasPassword: true, password: input.password });
    return { message: 'Thank you for signing up. Please verify your email.' };
  },
  async verifyEmail(email, code) {
    await delay();
    if (code !== '123456') throw new ApiError(400, 'That code is not right. In the demo, use 123456.');
    const a = people.find((p) => p.email === email.toLowerCase());
    if (a) a.isVerified = true;
  },
  async resendVerification() { await delay(); },
  async me() { await delay(60); return publicMe(need()); },
  async logout() { current = null; },

  async conversations() {
    await delay(120);
    need();
    return threads.map(view).sort((a, b) => +new Date(b.lastActivityAt) - +new Date(a.lastActivityAt));
  },
  async messages(id) {
    await delay(100);
    const t = threads.find((x) => x.id === id);
    if (!t) throw new ApiError(404, 'Chat not found');
    return { items: [...t.messages].reverse(), nextCursor: null };
  },
  async send(id, body, clientId) {
    await delay(120);
    const t = threads.find((x) => x.id === id);
    if (!t) throw new ApiError(404, 'Chat not found');
    const m = post(t, need().id, body, { clientId });
    pretendReply(t);
    return m;
  },
  async markRead(id) {
    const t = threads.find((x) => x.id === id);
    if (t) t.unread = 0;
  },
  async people(q) {
    await delay(120);
    const term = q.trim().toLowerCase();
    return people.filter((p) => p.id !== need().id && p.role === 'customer' && (p.username.includes(term) || `${p.firstname} ${p.lastname}`.toLowerCase().includes(term))).map(asPerson);
  },
  async openDirect(userId) { await delay(); return view(threadFor(userId)); },

  async myCode() { await delay(80); const me = need(); return { payload: codeOf(me.id), enabled: qrOn.get(me.id) !== false }; },
  async resetCode() { await delay(); const me = need(); qrVersion.set(me.id, (qrVersion.get(me.id) ?? 1) + 1); return { payload: codeOf(me.id), enabled: true }; },
  async setQrEnabled(enabled) { qrOn.set(need().id, enabled); },
  async scanPermit(credential) {
    await delay(260);
    const me = need();
    confirmCredential(me, credential);
    const permit = `p${Math.random().toString(36).slice(2)}`;
    permits.set(permit, { userId: me.id, expires: Date.now() + 120_000 });
    return permit;
  },
  async scan(code, permit) {
    await delay();
    const me = need();
    usePermit(me.id, permit, true);
    const target = resolveCode(me, code);
    const t = threadFor(target.id);
    return { user: asPerson(target), conversation: { id: t.id } };
  },
  async resolveQr(code, permit) {
    await delay(160);
    const me = need();
    usePermit(me.id, permit, false);
    return asPerson(resolveCode(me, code));
  },
  async payQr(code, amount, note, key, permit) {
    await delay(500);
    const me = need();
    const done = idempotent.get(key);
    if (done) return done;
    usePermit(me.id, permit, true);
    const target = resolveCode(me, code);
    const result = move(me, target, amount, note, threadFor(target.id));
    idempotent.set(key, result);
    return result;
  },
  async payInChat(id, amount, note, key) {
    await delay(500);
    const me = need();
    const done = idempotent.get(key);
    if (done) return done;
    const t = threads.find((x) => x.id === id);
    if (!t) throw new ApiError(404, 'Chat not found');
    const result = move(me, byId(t.peerId), amount, note, t);
    idempotent.set(key, result);
    return result;
  },

  async wallet() {
    await delay(100);
    return { balance: balances.get(need().id) ?? 0, currency: 'NGN', frozen: false,
      limits: { minFund: 10_000, minTransfer: 100, maxTransfer: 50_000_000, dailyLimit: 100_000_000, maxBalance: 500_000_000 } };
  },
  async transactions() {
    await delay(100);
    const me = need();
    return { items: transactions.filter((t) => t.userId === me.id), nextCursor: null };
  },
  async fund(amount) {
    await delay(500);
    const me = need();
    balances.set(me.id, (balances.get(me.id) ?? 0) + amount);
    transactions.unshift({ id: nextTxId++, userId: me.id, amount, status: 'success', note: 'Wallet top-up', createdAt: new Date().toISOString(), direction: 'in', counterparty: null });
    emit({ type: 'wallet:updated' });
    return {};
  },

  async alerts() {
    await delay(100);
    if (need().role === 'customer') throw new ApiError(403, 'Forbidden resource');
    return { unread: alerts.filter((a) => !a.readAt).length, items: [...alerts] };
  },
  async markAlertsRead(ids) {
    alerts.forEach((a) => { if (!a.readAt && (!ids || ids.includes(a.id))) a.readAt = new Date().toISOString(); });
  },

  async lockStatus(): Promise<AppLockStatus> {
    await delay(80);
    const l = locks.get(need().id);
    return l ? { enabled: true, locked: l.locked, biometric: false, autoLockSeconds: 60 } : { enabled: false };
  },
  async lockEnable(passcode) {
    await delay();
    if (!/^\d{4,8}$/.test(passcode)) throw new ApiError(400, 'The passcode must be 4 to 8 digits');
    locks.set(need().id, { passcode, locked: false });
  },
  async lockDisable(passcode) {
    await delay();
    const me = need();
    if (locks.get(me.id)?.passcode !== passcode) throw new ApiError(401, 'Wrong passcode');
    locks.set(me.id, null);
  },
  async lockNow() { const l = locks.get(need().id); if (l) l.locked = true; },
  async unlock(passcode) {
    await delay(200);
    const l = locks.get(need().id);
    if (!l || l.passcode !== passcode) throw new ApiError(401, 'Wrong passcode');
    l.locked = false;
  },

  async sessions() { await delay(100); return sessionsList.map((s) => ({ ...s })); },
  async revokeSession(id) {
    await delay(150);
    const i = sessionsList.findIndex((s) => s.id === id && !s.current);
    if (i >= 0) sessionsList.splice(i, 1);
  },

  listen(onEvent) {
    listeners.add(onEvent);
    return () => { listeners.delete(onEvent); };
  },
};

/** Only for the demo's own sign-in screen. */
export const DEMO_ACCOUNTS = { customer: { email: 'demo@harlim.chat', password: PASSWORD }, manager: { email: 'manager@harlim.chat', password: PASSWORD } };
export const demoCodeFor = (username: string): string => {
  const p = people.find((x) => x.username === username);
  return p ? codeOf(p.id) : '';
};
