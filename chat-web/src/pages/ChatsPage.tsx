import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { LuArrowLeft, LuBanknote, LuCheck, LuCheckCheck, LuMessageCircle, LuSearch, LuSend } from 'react-icons/lu';
import { api, type Conversation, type Message, type Person } from '../api';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';
import { useToast } from '../context/ToastContext';
import { clock, dayLabel, fullName, listTime, money, sameDay } from '../lib/format';
import { go, useIsWide } from '../lib/route';
import { PaySheet } from '../components/PaySheet';
import { Avatar, Empty, IconButton, PageHeader, Spinner } from '../components/ui';

const nameOf = (c: Conversation) => (c.peer ? fullName(c.peer) : c.title ?? 'Group');

function ChatList({ activeId }: { activeId?: string }) {
  const { conversations, typing } = useData();
  const [q, setQ] = useState('');
  const shown = useMemo(() => (conversations ?? []).filter((c) => nameOf(c).toLowerCase().includes(q.trim().toLowerCase())), [conversations, q]);
  return (
    <section className="flex h-full min-h-0 flex-col bg-surface">
      <PageHeader title="Chats" />
      <div className="px-5 pb-3 lg:px-6">
        <label className="flex h-10 items-center gap-2 rounded-xl bg-paper px-3 text-mute focus-within:ring-2 focus-within:ring-brand/30">
          <LuSearch aria-hidden="true" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search chats" aria-label="Search chats" className="h-full flex-1 bg-transparent text-sm text-ink placeholder:text-mute focus:outline-none" />
        </label>
      </div>
      <div className="scroll-thin min-h-0 flex-1 overflow-y-auto">
        {conversations === null ? (
          <div className="flex justify-center py-12 text-2xl text-brand"><Spinner /></div>
        ) : shown.length === 0 ? (
          <Empty icon={<LuMessageCircle />} title={q ? 'No chats match' : 'No chats yet'}>
            {q ? 'Try a different name.' : 'Open Contacts to show your code or scan a friend’s.'}
          </Empty>
        ) : (
          <ul>
            {shown.map((c) => {
              const active = c.id === activeId;
              return (
                <li key={c.id}>
                  <button onClick={() => go('chats', c.id)} aria-current={active ? 'true' : undefined}
                    className={`flex w-full items-center gap-3 px-5 py-3 text-left transition lg:px-6 ${active ? 'bg-sent-soft' : 'hover:bg-raised'}`}>
                    {c.peer ? <Avatar person={c.peer} /> : <span className="h-11 w-11 rounded-full bg-raised" />}
                    <span className="min-w-0 flex-1">
                      <span className="flex items-baseline justify-between gap-2">
                        <span className={`truncate text-[15px] ${c.unread ? 'font-semibold' : 'font-medium'} text-ink`}>{nameOf(c)}</span>
                        <span className={`shrink-0 text-xs ${c.unread ? 'font-semibold text-brand' : 'text-mute'}`}>{listTime(c.lastActivityAt)}</span>
                      </span>
                      <span className="mt-0.5 flex items-center justify-between gap-2">
                        <span className={`truncate text-sm ${typing[c.id] ? 'font-medium text-brand' : c.unread ? 'text-ink' : 'text-mute'}`}>
                          {typing[c.id] ? 'typing…' : c.lastMessage?.preview ?? 'No messages yet'}
                        </span>
                        {c.unread > 0 && <span className="min-w-5 shrink-0 rounded-full bg-sent px-1.5 py-0.5 text-center text-xs font-semibold text-sent-ink">{c.unread}</span>}
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}

function Ticks({ status }: { status?: Message['status'] }) {
  if (!status) return null;
  if (status === 'sent') return <LuCheck aria-label="Sent" className="inline" />;
  return <LuCheckCheck aria-label={status === 'read' ? 'Read' : 'Delivered'} className={`inline ${status === 'read' ? 'text-[#7ee6dc]' : ''}`} />;
}

function PaymentCard({ m, mine, who }: { m: Message; mine: boolean; who: string }) {
  const p = m.media!;
  return (
    <div className="w-60 overflow-hidden rounded-2xl border border-saffron/40 bg-surface shadow-card">
      <div className="bg-saffron-soft px-4 pb-3 pt-3.5">
        <p className="flex items-center gap-1.5 text-xs font-medium text-ink-soft"><LuBanknote aria-hidden="true" /> {mine ? `You paid ${who}` : `${who} paid you`}</p>
        <p className="mt-1 font-display text-[28px] font-semibold leading-none text-ink">{money(p.amount)}</p>
      </div>
      <div className="flex items-center justify-between gap-2 border-t border-dashed border-saffron/50 px-4 py-2.5 text-xs text-mute">
        <span className="truncate">{p.note ?? 'No note'}</span>
        <span className="shrink-0">{clock(m.createdAt)} · #{p.transactionId}</span>
      </div>
    </div>
  );
}

function Thread({ id }: { id: string }) {
  const { user } = useAuth();
  const { conversations, typing, clearUnread, subscribe } = useData();
  const toast = useToast();
  const wide = useIsWide();
  const convo = conversations?.find((c) => c.id === id);
  const [messages, setMessages] = useState<Message[] | null>(null);
  const [draft, setDraft] = useState('');
  const [paying, setPaying] = useState(false);
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setMessages(null);
    let live = true;
    api.messages(id).then((p) => { if (live) setMessages([...p.items].reverse()); }).catch(() => { if (live) setMessages([]); });
    return () => { live = false; };
  }, [id]);

  const markRead = useCallback((list: Message[]) => {
    const last = [...list].reverse().find((m) => m.senderId !== user?.id);
    if (last) { void api.markRead(id, last.id); clearUnread(id); }
  }, [id, user?.id, clearUnread]);

  useEffect(() => { if (messages) markRead(messages); }, [messages?.length]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => subscribe((e) => {
    if (e.type === 'message:new' && e.message.conversationId === id) {
      setMessages((l) => (l && !l.some((m) => m.id === e.message.id || (m.clientId && m.clientId === e.message.clientId)) ? [...l, e.message] : l));
    } else if (e.type === 'message:read' && e.conversationId === id) {
      setMessages((l) => l?.map((m) => (m.senderId === user?.id && m.id <= e.upToId ? { ...m, status: 'read' } : m)) ?? l);
    }
  }), [id, subscribe, user?.id]);

  useEffect(() => { end.current?.scrollIntoView({ block: 'end' }); }, [messages?.length, typing[id]]); // eslint-disable-line react-hooks/exhaustive-deps

  async function send(e: FormEvent) {
    e.preventDefault();
    const body = draft.trim();
    if (!body) return;
    setDraft('');
    try {
      const sent = await api.send(id, body, crypto.randomUUID());
      setMessages((l) => (l && !l.some((m) => m.id === sent.id) ? [...l, sent] : l));
    } catch {
      setDraft(body);
      toast.error('That message did not send. Try again.');
    }
  }

  if (conversations && !convo) return <Empty icon={<LuMessageCircle />} title="Chat not found">It may have been removed.</Empty>;
  const peer: Person | null = convo?.peer ?? null;

  return (
    <section className="flex h-full min-h-0 flex-col bg-paper">
      <header className="flex items-center gap-3 border-b border-line bg-surface px-3 py-2.5 lg:px-6">
        {!wide && <IconButton label="Back to chats" onClick={() => go('chats')}><LuArrowLeft /></IconButton>}
        {peer && <Avatar person={peer} size={40} />}
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-base font-semibold text-ink">{convo ? nameOf(convo) : ' '}</h2>
          <p className="text-xs text-mute">{typing[id] ? <span className="font-medium text-brand">typing…</span> : peer ? `@${peer.username}` : ''}</p>
        </div>
        {peer && <IconButton label={`Send money to ${peer.firstname}`} onClick={() => setPaying(true)} className="!text-saffron"><LuBanknote /></IconButton>}
      </header>

      <div className="scroll-thin min-h-0 flex-1 overflow-y-auto px-3 py-4 lg:px-8">
        {messages === null ? (
          <div className="flex justify-center py-12 text-2xl text-brand"><Spinner /></div>
        ) : messages.length === 0 ? (
          <Empty icon={<LuMessageCircle />} title="Say hello">Messages and payments in this chat show up here.</Empty>
        ) : (
          <ol className="mx-auto flex max-w-3xl flex-col gap-1">
            {messages.map((m, i) => {
              const mine = m.senderId === user?.id;
              const prev = messages[i - 1];
              const newDay = !prev || !sameDay(prev.createdAt, m.createdAt);
              const grouped = prev && !newDay && prev.senderId === m.senderId;
              return (
                <li key={m.id} className={grouped ? '' : 'mt-3'}>
                  {newDay && <p className="my-3 text-center text-xs font-medium text-mute">{dayLabel(m.createdAt)}</p>}
                  <div className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
                    {m.type === 'payment' && m.media ? (
                      <PaymentCard m={m} mine={mine} who={peer?.firstname ?? 'them'} />
                    ) : (
                      <div className={`max-w-[78%] rounded-2xl px-3.5 py-2 text-[15px] leading-snug shadow-sm ${mine ? 'rounded-br-md bg-sent text-sent-ink' : 'rounded-bl-md bg-surface text-ink'}`}>
                        <span className="whitespace-pre-wrap break-words">{m.deleted ? 'Message deleted' : m.body}</span>
                        <span className={`ml-2 inline-flex translate-y-0.5 items-center gap-1 text-[11px] ${mine ? 'text-sent-ink/70' : 'text-mute'}`}>
                          {clock(m.createdAt)}{mine && <Ticks status={m.status} />}
                        </span>
                      </div>
                    )}
                  </div>
                </li>
              );
            })}
            {typing[id] && (
              <li className="mt-3 flex" aria-label="typing">
                <span className="flex gap-1 rounded-2xl rounded-bl-md bg-surface px-4 py-3">
                  {[0, 1, 2].map((d) => <span key={d} className="h-1.5 w-1.5 rounded-full bg-mute" style={{ animation: `dot 1.2s ${d * 0.2}s infinite` }} />)}
                </span>
              </li>
            )}
            <div ref={end} />
          </ol>
        )}
      </div>

      <form onSubmit={send} className="flex items-end gap-2 border-t border-line bg-surface px-3 py-3 lg:px-8">
        <input value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Write a message" aria-label="Message"
          className="h-11 flex-1 rounded-xl bg-paper px-4 text-[15px] text-ink placeholder:text-mute focus:outline-none focus:ring-2 focus:ring-brand/30" />
        <button type="submit" disabled={!draft.trim()} aria-label="Send" className="flex h-11 w-11 items-center justify-center rounded-xl bg-sent text-lg text-sent-ink transition hover:brightness-110 disabled:opacity-50"><LuSend /></button>
      </form>
      {paying && peer && <PaySheet conversationId={id} peer={peer} onClose={() => setPaying(false)} />}
    </section>
  );
}

export function ChatsPage({ id }: { id?: string }) {
  const wide = useIsWide();
  if (!wide) return <div className="h-full">{id ? <Thread id={id} /> : <ChatList />}</div>;
  return (
    <div className="grid h-full grid-cols-[22rem_1fr] xl:grid-cols-[24rem_1fr]">
      <div className="min-h-0 border-r border-line"><ChatList activeId={id} /></div>
      <div className="min-h-0">
        {id ? <Thread id={id} /> : (
          <div className="flex h-full items-center justify-center bg-paper"><Empty icon={<LuMessageCircle />} title="Pick a chat">Choose a conversation on the left, or scan a code to start a new one.</Empty></div>
        )}
      </div>
    </div>
  );
}
