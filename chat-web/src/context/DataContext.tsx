import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { api, type Conversation, type StaffAlert } from '../api';
import type { RealtimeEvent } from '../api/backend';
import { useAuth } from './AuthContext';

type Handler = (e: RealtimeEvent) => void;

interface DataApi {
  conversations: Conversation[] | null;
  refreshConversations: () => Promise<void>;
  clearUnread: (conversationId: string) => void;
  typing: Record<string, boolean>;
  alertsUnread: number;
  setAlertsUnread: (n: number) => void;
  walletVersion: number;
  /** Subscribe to live events from a screen. Returns the unsubscribe function. */
  subscribe: (h: Handler) => () => void;
}

const Ctx = createContext<DataApi | null>(null);

export function DataProvider({ children }: { children: ReactNode }) {
  const { user, isStaff } = useAuth();
  const [conversations, setConversations] = useState<Conversation[] | null>(null);
  const [typing, setTyping] = useState<Record<string, boolean>>({});
  const [alertsUnread, setAlertsUnread] = useState(0);
  const [walletVersion, setWalletVersion] = useState(0);
  const handlers = useRef(new Set<Handler>());

  const refreshConversations = useCallback(async () => {
    setConversations(await api.conversations());
  }, []);

  useEffect(() => {
    if (!user) { setConversations(null); setAlertsUnread(0); return; }
    void refreshConversations().catch(() => setConversations([]));
    if (isStaff) void api.alerts().then((a) => setAlertsUnread(a.unread)).catch(() => undefined);
    return api.listen((e) => {
      if (e.type === 'message:new') {
        const m = e.message;
        setConversations((list) => {
          if (!list) return list;
          const found = list.find((c) => c.id === m.conversationId);
          if (!found) { void refreshConversations(); return list; }
          const mine = m.senderId === user.id;
          const updated: Conversation = {
            ...found,
            unread: mine ? found.unread : found.unread + 1,
            lastMessage: { id: m.id, type: m.type, senderId: m.senderId, createdAt: m.createdAt, preview: m.body ?? '' },
            lastActivityAt: m.createdAt,
          };
          return [updated, ...list.filter((c) => c.id !== found.id)];
        });
      } else if (e.type === 'conversation:new') {
        void refreshConversations();
      } else if (e.type === 'typing') {
        setTyping((t) => ({ ...t, [e.conversationId]: e.isTyping }));
      } else if (e.type === 'wallet:updated') {
        setWalletVersion((v) => v + 1);
      } else if (e.type === 'staff:alert') {
        setAlertsUnread((n) => n + 1);
      }
      handlers.current.forEach((h) => h(e));
    });
  }, [user, isStaff, refreshConversations]);

  const clearUnread = useCallback((id: string) => {
    setConversations((list) => list?.map((c) => (c.id === id ? { ...c, unread: 0 } : c)) ?? list);
  }, []);

  const subscribe = useCallback((h: Handler) => {
    handlers.current.add(h);
    return () => { handlers.current.delete(h); };
  }, []);

  const value = useMemo<DataApi>(
    () => ({ conversations, refreshConversations, clearUnread, typing, alertsUnread, setAlertsUnread, walletVersion, subscribe }),
    [conversations, refreshConversations, clearUnread, typing, alertsUnread, walletVersion, subscribe],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useData(): DataApi {
  const c = useContext(Ctx);
  if (!c) throw new Error('useData must be used inside DataProvider');
  return c;
}

export type { StaffAlert };
