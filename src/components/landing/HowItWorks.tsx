'use client';

import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useTranslation } from 'react-i18next';
import { STEP_TRACK, TRACKS, TRACK_IDS, isTrackId, normaliseLang, shotSrc, type TrackId, type TutorialStep } from '@/lib/tutorial/tracks';
import './howto.css';

/**
 * "See how it works": an animated, scroll-driven stepper with three guides (patient, pharmacy, hospital).
 *
 * - Tabs (role="tablist", arrow keys, Home/End) pick the guide. `?track=` and `#<step>` deep links are honoured.
 * - Each step has a short caption, a numbered rail that fills as you scroll (CSS scroll timeline, with an
 *   IntersectionObserver fallback that sets the active step) and a screen from the real app (demo data).
 * - From 960 px the screens sit in one sticky device frame that changes per step (transform and clip-path only, never text
 *   opacity) with a tap ring on the control to use. Below that, and under reduced motion, every step shows its own screen
 *   inline: a plain readable list with no motion.
 * - No library, no eval, no new host: CSS plus one IntersectionObserver, so it works under the enforcing CSP.
 */

interface Props {
  /** Heading level for the section title: h2 on the landing page, h1 on /how-it-works. */
  headingLevel?: 'h1' | 'h2';
  /** Landing page teaser: shorter intro and a link to the full page. */
  compact?: boolean;
  /** Id of the heading, for aria-labelledby on the surrounding section. */
  headingId?: string;
  /** Guide to show when the link names none (the signed-in person's own role). ?track= and #step still win. */
  defaultTrack?: TrackId;
}

const TRACK_STATUS: Record<TrackId, 'beta' | 'dev'> = {
  patient: 'beta',
  pharmacy: 'dev',
  hospital: 'dev',
};

function Shot({
  step,
  track,
  lang,
  alt,
  priority = false,
}: {
  step: TutorialStep;
  track: TrackId;
  lang: ReturnType<typeof normaliseLang>;
  alt: string;
  priority?: boolean;
}) {
  return (
    <span className={`hw-device is-${step.frame}`} style={{ aspectRatio: `${step.w} / ${step.h}` }}>
      <img
        src={shotSrc(lang, track, step.shot)}
        width={step.w}
        height={step.h}
        alt={alt}
        loading={priority ? 'eager' : 'lazy'}
        fetchPriority={priority ? 'high' : undefined}
        decoding="async"
        draggable={false}
      />
      <i className="hw-ring" style={{ left: `${step.tap.x}%`, top: `${step.tap.y}%` }} aria-hidden="true" />
    </span>
  );
}

export default function HowItWorks({ headingLevel = 'h2', compact = false, headingId, defaultTrack }: Props) {
  const { t, i18n } = useTranslation();
  const lang = normaliseLang(i18n.language);
  const uid = useId();
  const [track, setTrack] = useState<TrackId>('patient');
  const [active, setActive] = useState(0);
  const [seen, setSeen] = useState<number[]>([0]);
  const pendingHash = useRef<string | null>(null);
  const listRef = useRef<HTMLOListElement | null>(null);
  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const steps = TRACKS[track];
  const Heading = headingLevel;
  // Step titles sit one level below the section title (no skipped heading levels).
  const StepHeading = headingLevel === 'h1' ? 'h2' : 'h3';

  // Deep links: ?track=<track> and #<step> (the step's track wins when both are given).
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const wanted = params.get('track');
    const hash = decodeURIComponent(window.location.hash.replace(/^#/, ''));
    const hashTrack = STEP_TRACK[hash];
    const fromHash = isTrackId(hashTrack) ? hashTrack : undefined;
    const next = fromHash ?? (isTrackId(wanted) ? wanted : null);
    if (next) {
      setTrack(next);
      if (fromHash) pendingHash.current = hash;
    } else if (defaultTrack) {
      setTrack(defaultTrack);
    }
  }, [defaultTrack]);

  // After a deep link switches the track, scroll to the step once it is in the DOM.
  useEffect(() => {
    const id = pendingHash.current;
    if (!id) return;
    const el = document.getElementById(id);
    if (!el) return; // the track is still switching; this effect runs again once the steps are rendered
    pendingHash.current = null;
    el.scrollIntoView({ block: 'start' });
    const i = steps.findIndex((s) => s.id === id);
    if (i >= 0) setActive(i);
  }, [track, steps]);

  // Which step is under the middle of the screen.
  useEffect(() => {
    const list = listRef.current;
    if (!list || typeof IntersectionObserver === 'undefined') return;
    const items = Array.from(list.querySelectorAll<HTMLElement>('.hw-step'));
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (!e.isIntersecting) continue;
          const i = Number((e.target as HTMLElement).dataset.i);
          if (Number.isFinite(i)) setActive(i);
        }
      },
      { rootMargin: '-45% 0px -45% 0px', threshold: 0 },
    );
    items.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [track]);

  // Keep the neighbours of the active step mounted so the next screen is already loaded when you get there.
  useEffect(() => {
    setSeen((prev) => {
      const add = [active - 1, active, active + 1].filter((i) => i >= 0 && i < steps.length && !prev.includes(i));
      return add.length ? [...prev, ...add] : prev;
    });
  }, [active, steps.length]);

  const select = useCallback((id: TrackId, focus = false) => {
    setTrack(id);
    setActive(0);
    setSeen([0]);
    const url = new URL(window.location.href);
    url.searchParams.set('track', id);
    url.hash = '';
    window.history.replaceState(null, '', url.pathname + url.search);
    if (focus) tabRefs.current[id]?.focus();
  }, []);

  const onTabKey = (e: React.KeyboardEvent, i: number) => {
    const last = TRACK_IDS.length - 1;
    let n = -1;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') n = i === last ? 0 : i + 1;
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') n = i === 0 ? last : i - 1;
    else if (e.key === 'Home') n = 0;
    else if (e.key === 'End') n = last;
    if (n < 0) return;
    e.preventDefault();
    select(TRACK_IDS[n], true);
  };

  const tabLabel = (id: TrackId) => t(`howto.tab${id[0].toUpperCase()}${id.slice(1)}`);
  const ledeKey = `howto.track${track[0].toUpperCase()}${track.slice(1)}Lede`;
  const progress = useMemo(() => (steps.length > 1 ? active / (steps.length - 1) : 1), [active, steps.length]);

  return (
    <div className={`hw${compact ? ' is-compact' : ''}`} data-testid="how-it-works">
      <header className="hw-head">
        <p className="ev-eyebrow">{t('howto.eyebrow')}</p>
        <Heading id={headingId} className="hw-title">
          {compact ? t('howto.landingTitle') : t('howto.title')}
        </Heading>
        <p className="hw-lede">{compact ? t('howto.landingLede') : t('howto.lede')}</p>
      </header>

      <div className="hw-tabs" role="tablist" aria-label={t('howto.tabsLabel')}>
        {TRACK_IDS.map((id, i) => {
          const selected = id === track;
          return (
            <button
              key={id}
              ref={(el) => {
                tabRefs.current[id] = el;
              }}
              id={`${uid}-tab-${id}`}
              role="tab"
              type="button"
              aria-selected={selected}
              aria-controls={`${uid}-panel`}
              tabIndex={selected ? 0 : -1}
              className="hw-tab"
              onClick={() => select(id)}
              onKeyDown={(e) => onTabKey(e, i)}
            >
              {tabLabel(id)}
            </button>
          );
        })}
      </div>

      <div id={`${uid}-panel`} role="tabpanel" aria-labelledby={`${uid}-tab-${track}`} className="hw-panel">
        <div className="hw-track-line">
          <p className="hw-track-lede">{t(ledeKey)}</p>
          <span className={`lv-chip is-${TRACK_STATUS[track]}`}>
            <i aria-hidden="true" />
            {TRACK_STATUS[track] === 'beta' ? t('howto.statusBeta') : t('howto.statusDev')}
          </span>
        </div>

        <div
          className="hw-stage"
          style={{
            ['--p' as string]: progress,
            ['--n' as string]: steps.length,
          }}
        >
          <div className="hw-frame" role="img" aria-label={t(`howto.steps.${steps[active].id}.a`)}>
            <div className="hw-frame-inner">
              {steps.map((s, i) => (
                <div key={s.id} className={`hw-shot${i === active ? ' is-active' : i < active ? ' is-past' : ''}`}>
                  {seen.includes(i) ? <Shot step={s} track={track} lang={lang} alt="" /> : null}
                </div>
              ))}
            </div>
          </div>

          <div className="hw-list">
            <span className="hw-rail" aria-hidden="true">
              <span className="hw-rail-fill" />
            </span>
            <ol className="hw-steps" ref={listRef} aria-label={tabLabel(track)}>
              {steps.map((s, i) => (
                <li
                  key={s.id}
                  id={s.id}
                  data-i={i}
                  className={`hw-step${i <= active ? ' is-done' : ''}${i === active ? ' is-active' : ''}`}
                >
                  <span className="hw-n" aria-hidden="true">
                    {i + 1}
                  </span>
                  <div className="hw-copy">
                    <StepHeading>
                      <span className="lv-sr">{t('howto.stepOf', { n: i + 1, total: steps.length })}: </span>
                      {t(`howto.steps.${s.id}.t`)}
                    </StepHeading>
                    <p>{t(`howto.steps.${s.id}.b`)}</p>
                  </div>
                  <figure className="hw-inline">
                    <Shot step={s} track={track} lang={lang} alt={t(`howto.steps.${s.id}.a`)} />
                  </figure>
                </li>
              ))}
            </ol>
          </div>
        </div>

        <p className="hw-demo-note">{t('howto.demoNote')}</p>
        {compact ? (
          <p className="hw-more">
            <Link className="ev-btn ev-btn--primary" href={`/how-it-works?track=${track}`}>
              {t('howto.openGuide')}
            </Link>
          </p>
        ) : null}
      </div>
    </div>
  );
}
