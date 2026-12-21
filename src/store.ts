import { useEffect, useState } from 'react';

import { defaultConfig, isLayout, upgradeConfig, type LayoutConfig } from './model';

// The working layout and studio preferences live in localStorage, so a refresh never loses work.

const PREFIX = 'bda-reporting-studio:';
const LAYOUT_KEY = 'layout:v2';

export function stored<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(PREFIX + key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

export function persist(key: string, value: unknown) {
  try {
    if (value === null || value === undefined) localStorage.removeItem(PREFIX + key);
    else localStorage.setItem(PREFIX + key, JSON.stringify(value));
  } catch {
    /* storage full or blocked: keep working in memory */
  }
}

export function loadConfig(): LayoutConfig {
  const s = stored<LayoutConfig>(LAYOUT_KEY);
  return isLayout(s) ? upgradeConfig(s) : defaultConfig();
}

export const saveConfig = (c: LayoutConfig) => persist(LAYOUT_KEY, c);

export type Route = 'home' | 'templates' | 'standards' | 'about';
const ROUTES: Route[] = ['home', 'templates', 'standards', 'about'];

export interface Location {
  route: Route;
  params: URLSearchParams;
}

const current = (): Location => {
  const [path, query] = location.hash.replace(/^#\/?/, '').split('?');
  return { route: ROUTES.includes(path as Route) ? (path as Route) : 'home', params: new URLSearchParams(query ?? '') };
};

export function useRoute(): Location {
  const [loc, setLoc] = useState<Location>(current);
  useEffect(() => {
    const on = () => setLoc(current());
    addEventListener('hashchange', on);
    return () => removeEventListener('hashchange', on);
  }, []);
  return loc;
}

export const href = (r: Route, params?: Record<string, string>) => `#/${r}${params ? `?${new URLSearchParams(params)}` : ''}`;
