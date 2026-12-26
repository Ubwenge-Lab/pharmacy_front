'use client';

import { useCallback, useEffect, useState } from 'react';
import { MoonIcon, SunIcon } from '@heroicons/react/24/outline';
import { useTranslation } from 'react-i18next';

type Theme = 'light' | 'dark';

/**
 * Flips the token set on the nearest [data-theme-scope] element.
 *
 * Deliberately scoped, not global: while most screens are still unmigrated
 * (white cards, hardcoded greys), a global dark mode would break them. Each
 * surface gains dark mode as it moves onto the design system.
 */
export default function ThemeToggle() {
  const { t } = useTranslation();
  const [theme, setTheme] = useState<Theme>('light');
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const el = document.querySelector<HTMLElement>('[data-theme-scope]');
    const saved = localStorage.getItem('theme');
    const system: Theme = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    const initial: Theme = saved === 'dark' || saved === 'light' ? saved : system;
    setTheme(initial);
    if (el) el.dataset.theme = initial;
    setReady(true);
  }, []);

  const toggle = useCallback(() => {
    const next: Theme = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    const el = document.querySelector<HTMLElement>('[data-theme-scope]');
    if (el) el.dataset.theme = next;
    localStorage.setItem('theme', next);
  }, [theme]);

  return (
    <button
      onClick={toggle}
      className="grid h-9 w-9 pointer-coarse:h-11 pointer-coarse:w-11 place-items-center rounded-control text-muted transition-colors hover:bg-canvas hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-action"
      aria-label={theme === 'dark' ? t('shared.switchToLightTheme', 'Switch to light theme') : t('shared.switchToDarkTheme', 'Switch to dark theme')}
      aria-pressed={theme === 'dark'}
    >
      {ready && theme === 'dark' ? (
        <SunIcon className="h-[18px] w-[18px]" aria-hidden />
      ) : (
        <MoonIcon className="h-[18px] w-[18px]" aria-hidden />
      )}
    </button>
  );
}
