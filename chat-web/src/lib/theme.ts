import { useCallback, useEffect, useState } from 'react';
import { read, write } from './storage';

export type Theme = 'system' | 'light' | 'dark';

function apply(theme: Theme) {
  const dark = theme === 'dark' || (theme === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
}

export function useTheme(): [Theme, (t: Theme) => void] {
  const [theme, setTheme] = useState<Theme>(() => (read('hc.theme') as Theme | null) ?? 'system');
  useEffect(() => {
    apply(theme);
    if (theme !== 'system') return;
    const m = window.matchMedia('(prefers-color-scheme: dark)');
    const on = () => apply('system');
    m.addEventListener('change', on);
    return () => m.removeEventListener('change', on);
  }, [theme]);
  const choose = useCallback((t: Theme) => { write('hc.theme', t); setTheme(t); }, []);
  return [theme, choose];
}
