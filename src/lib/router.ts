import { useEffect, useState } from 'react';

export type Page =
  | 'dashboard' | 'tasks' | 'upcoming' | 'paper' | 'hardware' | 'expenses'
  | 'software' | 'testing' | 'milestones' | 'activity' | 'data';

export const PAGES: Page[] = ['dashboard', 'tasks', 'upcoming', 'paper', 'hardware', 'expenses', 'software', 'testing', 'milestones', 'activity', 'data'];

export interface Route { page: Page; focus: string | null }

function parse(): Route {
  const h = window.location.hash.replace(/^#\/?/, '');
  const [p, query] = h.split('?');
  const page = (PAGES.includes(p as Page) ? p : 'dashboard') as Page;
  const focus = new URLSearchParams(query ?? '').get('focus');
  return { page, focus };
}

export function navigate(page: Page, focus?: string) {
  window.location.hash = `/${page}${focus ? `?focus=${encodeURIComponent(focus)}` : ''}`;
}

export function useRoute(): Route {
  const [route, setRoute] = useState(parse);
  useEffect(() => {
    const on = () => setRoute(parse());
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  return route;
}

/** Scroll to and flash the element for a focused record (from search or dashboard links). */
export function useFocusFlash(focus: string | null, ready: boolean) {
  useEffect(() => {
    if (!focus || !ready) return;
    const t = window.setTimeout(() => {
      const el = document.getElementById(`rec-${focus}`);
      if (!el) return;
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      el.classList.remove('flash');
      void el.offsetWidth;
      el.classList.add('flash');
    }, 120);
    return () => window.clearTimeout(t);
  }, [focus, ready]);
}
