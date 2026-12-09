import { useEffect, useState, type ReactNode } from 'react';
import { LuBell, LuMessageCircle, LuSettings, LuUsers, LuWallet } from 'react-icons/lu';
import { api } from '../api';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';
import { hrefFor, useRoute, type Tab } from '../lib/route';
import { AlertsPage } from '../pages/AlertsPage';
import { ChatsPage } from '../pages/ChatsPage';
import { ContactsPage } from '../pages/ContactsPage';
import { SettingsPage } from '../pages/SettingsPage';
import { WalletPage } from '../pages/WalletPage';
import { LockScreen } from './LockScreen';
import { Logo } from './ui';

export function Shell() {
  const { isStaff } = useAuth();
  const { conversations, alertsUnread } = useData();
  const route = useRoute();
  const [locked, setLocked] = useState(false);

  useEffect(() => { api.lockStatus().then((s) => setLocked(!!s.enabled && !!s.locked)).catch(() => undefined); }, []);

  const chatUnread = (conversations ?? []).reduce((n, c) => n + c.unread, 0);
  const tabs: { tab: Tab; label: string; icon: ReactNode; badge?: number }[] = [
    { tab: 'chats', label: 'Chats', icon: <LuMessageCircle />, badge: chatUnread },
    { tab: 'contacts', label: 'Contacts', icon: <LuUsers /> },
    { tab: 'wallet', label: 'Wallet', icon: <LuWallet /> },
    ...(isStaff ? [{ tab: 'alerts' as Tab, label: 'Alerts', icon: <LuBell />, badge: alertsUnread }] : []),
    { tab: 'settings', label: 'Settings', icon: <LuSettings /> },
  ];
  const tab: Tab = route.tab === 'alerts' && !isStaff ? 'chats' : route.tab;
  const inThread = tab === 'chats' && !!route.id;

  return (
    <div className="flex h-dvh flex-col lg:flex-row">
      <nav aria-label="Main" className={`${inThread ? 'hidden lg:flex' : 'flex'} order-2 shrink-0 border-t border-line bg-surface lg:order-1 lg:w-[76px] lg:flex-col lg:items-center lg:gap-1 lg:border-r lg:border-t-0 lg:bg-deep lg:py-5`}>
        <span className="mb-4 hidden lg:block"><Logo size={40} /></span>
        <ul className="flex flex-1 justify-around lg:flex-none lg:flex-col lg:gap-1">
          {tabs.map((t) => {
            const active = t.tab === tab;
            return (
              <li key={t.tab}>
                <a href={hrefFor(t.tab)} aria-current={active ? 'page' : undefined}
                  className={`relative flex flex-col items-center gap-0.5 px-3 py-2 text-[11px] font-medium transition lg:h-14 lg:w-14 lg:justify-center lg:rounded-2xl lg:px-0 lg:py-0 ${active ? 'text-brand lg:bg-white/12 lg:text-white' : 'text-mute hover:text-ink lg:text-white/60 lg:hover:bg-white/8 lg:hover:text-white'}`}>
                  <span className="text-[22px]">{t.icon}</span>
                  <span className="lg:sr-only">{t.label}</span>
                  {!!t.badge && <span className="absolute right-2 top-0.5 min-w-4 rounded-full bg-saffron px-1 text-center text-[10px] font-bold leading-4 text-[#1d1403] lg:right-1 lg:top-1">{t.badge > 99 ? '99+' : t.badge}</span>}
                </a>
              </li>
            );
          })}
        </ul>
      </nav>
      <main className="order-1 min-h-0 flex-1 bg-paper lg:order-2">
        {tab === 'chats' && <ChatsPage id={route.id} />}
        {tab === 'contacts' && <ContactsPage />}
        {tab === 'wallet' && <WalletPage />}
        {tab === 'alerts' && <AlertsPage />}
        {tab === 'settings' && <SettingsPage onLock={() => setLocked(true)} />}
      </main>
      {locked && <LockScreen onUnlock={() => setLocked(false)} />}
    </div>
  );
}
