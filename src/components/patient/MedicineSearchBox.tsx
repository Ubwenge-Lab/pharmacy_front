'use client';

import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { MagnifyingGlassIcon, XMarkIcon } from '@heroicons/react/24/outline';
import { Input, cn } from '@/components/ui';
import {
  fetchMedicineSuggestions,
  SUGGEST_MIN_CHARS,
  type MedicineSuggestion,
} from '@/services/medicineSuggest';
import { clearRecentSearches, getRecentSearches } from '@/lib/recentMedicineSearches';

export const SUGGEST_DEBOUNCE_MS = 250;

interface Option {
  text: string;
  kind: 'medicine' | 'registry' | 'recent';
}

export interface MedicineSearchBoxProps {
  value: string;
  onChange: (value: string) => void;
  /** Called when the user picks a suggestion or a recent search. Run the search with this text. */
  onSelect: (text: string) => void;
  placeholder?: string;
  ariaLabel: string;
  id?: string;
  className?: string;
}

function Highlighted({ text, query }: { text: string; query: string }) {
  const q = query.trim();
  if (q && text.toLowerCase().startsWith(q.toLowerCase())) {
    return (
      <>
        <b className="font-semibold text-ink">{text.slice(0, q.length)}</b>
        {text.slice(q.length)}
      </>
    );
  }
  return <>{text}</>;
}

/**
 * Medicine search input with autocomplete. Render it inside the page's own <form>:
 * pressing Enter with nothing highlighted is left alone so the form submits the
 * free text exactly as before. If suggestions fail the box behaves like a plain input.
 */
export default function MedicineSearchBox({
  value,
  onChange,
  onSelect,
  placeholder,
  ariaLabel,
  id,
  className,
}: MedicineSearchBoxProps) {
  const { t } = useTranslation();
  const uid = useId();
  const inputId = id ?? `msb-${uid}`;
  const listId = `${inputId}-list`;
  const optId = (i: number) => `${inputId}-opt-${i}`;

  const inputRef = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [suggestions, setSuggestions] = useState<MedicineSuggestion[]>([]);
  const [status, setStatus] = useState<'idle' | 'loading' | 'done' | 'error'>('idle');
  const [recents, setRecents] = useState<string[]>([]);
  const [active, setActive] = useState(-1);
  const reqId = useRef(0);
  const skipFetch = useRef<string | null>(null);

  const trimmed = value.trim();
  const showRecents = open && value === '' && recents.length > 0;
  const showSuggest = open && trimmed.length >= SUGGEST_MIN_CHARS && status !== 'idle' && status !== 'error';

  const options: Option[] = showRecents
    ? recents.map((text) => ({ text, kind: 'recent' as const }))
    : showSuggest
      ? suggestions.map((s) => ({ text: s.text, kind: s.kind }))
      : [];

  // Debounced fetch. Each keystroke aborts the previous request; a response whose
  // request id is no longer current is dropped.
  useEffect(() => {
    const id = ++reqId.current;
    if (skipFetch.current !== null && skipFetch.current === value) {
      skipFetch.current = null;
      return;
    }
    if (trimmed.length < SUGGEST_MIN_CHARS) {
      setSuggestions([]);
      setStatus('idle');
      return;
    }
    setStatus('loading');
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const list = await fetchMedicineSuggestions(trimmed, controller.signal);
        if (id !== reqId.current) return;
        setSuggestions(list);
        setStatus('done');
      } catch {
        if (id !== reqId.current || controller.signal.aborted) return;
        setSuggestions([]);
        setStatus('error'); // silent: the box stays a plain search input
      }
    }, SUGGEST_DEBOUNCE_MS);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [value, trimmed]);

  useEffect(() => setActive(-1), [value, open]);

  const choose = useCallback(
    (text: string) => {
      skipFetch.current = text;
      reqId.current++;
      setOpen(false);
      setSuggestions([]);
      setStatus('idle');
      onChange(text);
      onSelect(text);
    },
    [onChange, onSelect],
  );

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      if (!open) {
        setRecents(getRecentSearches());
        setOpen(true);
        return;
      }
      if (!options.length) return;
      e.preventDefault();
      const n = options.length;
      setActive((i) => (e.key === 'ArrowDown' ? (i + 1) % n : i <= 0 ? n - 1 : i - 1));
    } else if (e.key === 'Enter') {
      if (open && active >= 0 && options[active]) {
        e.preventDefault();
        choose(options[active].text);
      } else {
        setOpen(false); // free text: let the form submit
      }
    } else if (e.key === 'Escape' && open) {
      e.preventDefault();
      setOpen(false);
    }
  };

  const announce = showRecents
    ? t('medicineSearch.recentCount', { count: recents.length, defaultValue: `${recents.length} recent searches` })
    : !showSuggest
      ? ''
      : status === 'loading'
        ? t('medicineSearch.loading', 'Loading suggestions…')
        : options.length === 0
          ? t('medicineSearch.none', 'No suggestions')
          : t('medicineSearch.count', { count: options.length, defaultValue: `${options.length} suggestions` });

  const popupVisible = showRecents || showSuggest;

  return (
    <div className={cn('relative', className)}>
      <MagnifyingGlassIcon
        className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
        aria-hidden
      />
      <Input
        ref={inputRef}
        id={inputId}
        role="combobox"
        aria-expanded={popupVisible && (options.length > 0 || status === 'done' || status === 'loading')}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={active >= 0 && options[active] ? optId(active) : undefined}
        aria-label={ariaLabel}
        autoComplete="off"
        value={value}
        placeholder={placeholder}
        onChange={(e) => {
          onChange(e.target.value);
          setOpen(true);
        }}
        onFocus={() => {
          setRecents(getRecentSearches());
          setOpen(true);
        }}
        onBlur={() => setOpen(false)}
        onKeyDown={onKeyDown}
        className="min-h-11 pl-8 pr-11"
      />
      {value && (
        <button
          type="button"
          aria-label={t('medicineSearch.clear', 'Clear search')}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => {
            reqId.current++;
            onChange('');
            setSuggestions([]);
            setStatus('idle');
            inputRef.current?.focus();
            setRecents(getRecentSearches());
            setOpen(true);
          }}
          className="absolute right-0 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-control text-muted hover:text-ink focus-visible:outline-2 focus-visible:outline-action"
        >
          <XMarkIcon className="h-4 w-4" aria-hidden />
        </button>
      )}

      <div role="status" aria-live="polite" className="sr-only">
        {announce}
      </div>

      {popupVisible && (
        <div
          className="absolute left-0 right-0 top-full z-30 mt-1 overflow-hidden rounded-control border border-rule bg-tile shadow-md"
          onMouseDown={(e) => e.preventDefault()}
        >
          {showRecents && (
            <div className="px-3 pt-2 text-xs font-semibold text-muted">
              {t('medicineSearch.recent', 'Recent searches')}
            </div>
          )}
          {showSuggest && status === 'loading' && options.length === 0 && (
            <p className="px-3 py-3 text-xs text-muted">{t('medicineSearch.loading', 'Loading suggestions…')}</p>
          )}
          {showSuggest && status === 'done' && options.length === 0 && (
            <p className="px-3 py-3 text-xs text-muted">{t('medicineSearch.none', 'No suggestions')}</p>
          )}
          <ul id={listId} role="listbox" aria-label={ariaLabel} className={options.length ? '' : 'hidden'}>
            {options.map((o, i) => (
              <li
                key={`${o.kind}-${o.text}`}
                id={optId(i)}
                role="option"
                aria-selected={i === active}
                onClick={() => choose(o.text)}
                className={cn(
                  'flex min-h-11 cursor-pointer items-center justify-between gap-2 px-3 py-2 text-sm text-ink',
                  i === active ? 'bg-wash' : 'hover:bg-wash',
                )}
              >
                <span className="min-w-0 truncate">
                  {o.kind === 'recent' ? o.text : <Highlighted text={o.text} query={value} />}
                </span>
                {o.kind === 'registry' && (
                  <span className="shrink-0 text-xs text-muted">
                    {t('medicineSearch.notStocked', 'Not stocked nearby')}
                  </span>
                )}
              </li>
            ))}
          </ul>
          {showRecents && (
            <button
              type="button"
              onClick={() => {
                clearRecentSearches();
                setRecents([]);
              }}
              className="flex min-h-11 w-full items-center px-3 text-xs font-semibold text-action hover:underline"
            >
              {t('medicineSearch.clearRecent', 'Clear recent')}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
