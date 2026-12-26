// Recent medicine searches. Browser-only (localStorage); never sent to a server.

const KEY = 'evuze.recentMedicineSearches';
export const MAX_RECENT = 5;

export function getRecentSearches(): string[] {
  try {
    const raw = typeof window === 'undefined' ? null : window.localStorage.getItem(KEY);
    const list = raw ? JSON.parse(raw) : [];
    return Array.isArray(list)
      ? list.filter((s): s is string => typeof s === 'string' && s.trim().length > 0).slice(0, MAX_RECENT)
      : [];
  } catch {
    return [];
  }
}

export function rememberSearch(term: string): string[] {
  const t = term.trim();
  if (t.length < 2) return getRecentSearches();
  const next = [t, ...getRecentSearches().filter((s) => s.toLowerCase() !== t.toLowerCase())].slice(0, MAX_RECENT);
  try {
    window.localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    /* storage unavailable: recents are a convenience only */
  }
  return next;
}

export function clearRecentSearches(): void {
  try {
    window.localStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
}
