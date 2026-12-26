import sizes from './shotSizes.json';

/**
 * The "See how it works" tutorial: three tracks, each a few steps. Every step has one real screenshot per language
 * (public/tutorial/<lang>/<track>/<n>.webp, made by scripts/capture-tutorial-shots.mjs from demo data) and a tap
 * highlight position in percent of that screenshot. Captions live in the dictionaries under `howto.steps.<id>`.
 *
 * Step ids are globally unique: they are the `#anchor` of a step (used by the portal help links in
 * /how-it-works?track=<track>#<step>).
 */
export type TrackId = 'patient' | 'pharmacy' | 'hospital';
/** The animated guides are TrackId. The admin guide is text only (no screenshots), so it is not a tab on the public page. */
export type GuideId = TrackId | 'admin';
export const ADMIN_STEP_IDS = ['adminQueue', 'adminReview', 'adminHealth', 'adminSetup'] as const;
export const TRACK_IDS: TrackId[] = ['patient', 'pharmacy', 'hospital'];
export type Lang = 'en' | 'fr' | 'rw';

export interface TutorialStep {
  id: string;
  /** 1-based screenshot number inside the track folder. */
  shot: number;
  w: number;
  h: number;
  /** Where the tap highlight sits, % of the screenshot. */
  tap: { x: number; y: number };
  frame: 'phone' | 'desktop';
}

type Raw = { id: string; tap: [number, number] };

const RAW: Record<TrackId, Raw[]> = {
  patient: [
    { id: 'find', tap: [77, 21] },
    { id: 'compare', tap: [79, 20] },
    { id: 'reserve', tap: [50, 81] },
    { id: 'collect', tap: [24, 30.5] },
    { id: 'book', tap: [73, 23] },
    { id: 'join', tap: [54, 77] },
  ],
  pharmacy: [
    { id: 'order', tap: [50, 62] },
    { id: 'status', tap: [22, 47] },
    { id: 'till', tap: [84, 88] },
    { id: 'receipt', tap: [57, 69] },
  ],
  hospital: [
    { id: 'checkin', tap: [17, 69.5] },
    { id: 'consult', tap: [47, 64] },
    { id: 'prescribe', tap: [50, 19] },
    { id: 'issued', tap: [50, 61] },
  ],
};

const SIZES = sizes as Record<TrackId, { w: number; h: number }[]>;

export const TRACKS: Record<TrackId, TutorialStep[]> = Object.fromEntries(
  TRACK_IDS.map((track) => [
    track,
    RAW[track].map((r, i) => {
      const s = SIZES[track][i];
      return { id: r.id, shot: i + 1, w: s.w, h: s.h, tap: { x: r.tap[0], y: r.tap[1] }, frame: s.w > s.h ? 'desktop' : 'phone' } as TutorialStep;
    }),
  ]),
) as Record<TrackId, TutorialStep[]>;

export const STEP_TRACK: Record<string, GuideId> = Object.fromEntries([
  ...TRACK_IDS.flatMap((track) => TRACKS[track].map((s): [string, GuideId] => [s.id, track])),
  ...ADMIN_STEP_IDS.map((id): [string, GuideId] => [id, 'admin']),
]);

export function normaliseLang(raw?: string | null): Lang {
  const l = (raw || 'en').split('-')[0];
  return l === 'fr' || l === 'rw' ? l : 'en';
}

export function shotSrc(lang: Lang, track: TrackId, shot: number): string {
  return `/tutorial/${lang}/${track}/${shot}.webp`;
}

export function isTrackId(v: unknown): v is TrackId {
  return typeof v === 'string' && (TRACK_IDS as string[]).includes(v);
}
