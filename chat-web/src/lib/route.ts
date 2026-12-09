import { useEffect, useState } from 'react';

export type Tab = 'chats' | 'contacts' | 'wallet' | 'alerts' | 'settings';
export interface Route { tab: Tab; id?: string }

const TABS: Tab[] = ['chats', 'contacts', 'wallet', 'alerts', 'settings'];

function parse(): Route {
  const [, tab, id] = window.location.hash.split('/');
  return { tab: TABS.includes(tab as Tab) ? (tab as Tab) : 'chats', id: id || undefined };
}

export const hrefFor = (tab: Tab, id?: string) => `#/${tab}${id ? `/${id}` : ''}`;
export const go = (tab: Tab, id?: string) => { window.location.hash = hrefFor(tab, id); };

export function useRoute(): Route {
  const [route, setRoute] = useState<Route>(parse);
  useEffect(() => {
    const on = () => setRoute(parse());
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  return route;
}

export function useIsWide(): boolean {
  const query = '(min-width: 1024px)';
  const [wide, setWide] = useState(() => window.matchMedia(query).matches);
  useEffect(() => {
    const m = window.matchMedia(query);
    const on = () => setWide(m.matches);
    m.addEventListener('change', on);
    return () => m.removeEventListener('change', on);
  }, []);
  return wide;
}
