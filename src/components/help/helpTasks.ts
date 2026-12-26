import type { GuideId } from '@/lib/tutorial/tracks';

/** Portals that show the Help button and the first-visit tour card. */
export type HelpRole = 'patient' | 'pharmacy' | 'branch' | 'staff' | 'cashier' | 'hospital' | 'superAdmin' | 'systemAdmin';

export interface HelpConfig {
  /** Which guide the "60 second tour" opens. */
  track: GuideId;
  /** Step ids (see src/lib/tutorial/tracks.ts) shown as the role's key tasks. Titles come from howto.steps.<id>.t */
  tasks: { id: string; track: GuideId }[];
}

const P = (id: string): { id: string; track: GuideId } => ({ id, track: 'patient' });
const M = (id: string): { id: string; track: GuideId } => ({ id, track: 'pharmacy' });
const H = (id: string): { id: string; track: GuideId } => ({ id, track: 'hospital' });
const A = (id: string): { id: string; track: GuideId } => ({ id, track: 'admin' });

export const HELP: Record<HelpRole, HelpConfig> = {
  patient: { track: 'patient', tasks: [P('find'), P('reserve'), P('book'), P('join')] },
  pharmacy: { track: 'pharmacy', tasks: [M('order'), M('status'), M('till')] },
  branch: { track: 'pharmacy', tasks: [M('order'), M('status'), M('till'), M('receipt')] },
  staff: { track: 'pharmacy', tasks: [M('order'), M('status'), M('till'), M('receipt')] },
  cashier: { track: 'pharmacy', tasks: [M('till'), M('receipt')] },
  hospital: { track: 'hospital', tasks: [H('checkin'), H('consult'), H('prescribe'), H('issued')] },
  superAdmin: { track: 'admin', tasks: [A('adminQueue'), A('adminReview')] },
  systemAdmin: { track: 'admin', tasks: [A('adminHealth'), A('adminSetup')] },
};

export const tourHref = (role: HelpRole): string => {
  const { track, tasks } = HELP[role];
  const first = tasks.find((t) => t.track === track) ?? tasks[0];
  return `/how-it-works?track=${first.track}#${first.id}`;
};

export const taskHref = (t: { id: string; track: GuideId }): string => `/how-it-works?track=${t.track}#${t.id}`;

export const TOPICS = ['find', 'reserve', 'book', 'order', 'till', 'checkin', 'prescribe', 'other'] as const;
export type Topic = (typeof TOPICS)[number];
export const TUTORIAL_LANGS = ['en', 'fr', 'rw'] as const;
export type TutorialLang = (typeof TUTORIAL_LANGS)[number];

/**
 * Builds the mailto: link for "Request a tutorial". There is no back-end endpoint for this yet, so the mail app
 * opens prefilled. Nothing about the signed-in user is added: only the topic, the language and the person's own words.
 */
export function buildRequestMailto(opts: {
  to: string;
  topicLabel: string;
  langLabel: string;
  details: string;
  labels: { subject: string; topic: string; language: string; details: string };
}): string {
  const subject = `${opts.labels.subject}: ${opts.topicLabel}`;
  const body = [
    `${opts.labels.topic}: ${opts.topicLabel}`,
    `${opts.labels.language}: ${opts.langLabel}`,
    '',
    `${opts.labels.details}:`,
    opts.details.trim().slice(0, 600),
  ].join('\n');
  return `mailto:${opts.to}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

export const TOUR_KEY = (role: HelpRole): string => `evuze.tour.${role}`;
