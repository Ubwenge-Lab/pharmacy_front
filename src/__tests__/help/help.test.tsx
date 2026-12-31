import React from 'react';
import { render, screen, fireEvent, within } from '@testing-library/react';
import { en } from '@/lib/i18n/en';
import { fr } from '@/lib/i18n/fr';
import { rw } from '@/lib/i18n/rw';
import { STEP_TRACK } from '@/lib/tutorial/tracks';

let mockLang = 'en';
jest.mock('react-i18next', () => {
  const d = { en: jest.requireActual('@/lib/i18n/en').en, fr: jest.requireActual('@/lib/i18n/fr').fr, rw: jest.requireActual('@/lib/i18n/rw').rw };
  return {
    useTranslation: () => ({
      i18n: { language: mockLang },
      t: (key: string) => {
        const v = key.split('.').reduce<any>((o, k) => (o == null ? o : o[k]), (d as any)[mockLang]);
        return typeof v === 'string' ? v : key;
      },
    }),
  };
});
jest.mock('next/link', () => ({ __esModule: true, default: ({ href, children, ...r }: any) => <a href={href} {...r}>{children}</a> }));
jest.mock('@/lib/constants', () => ({ SUPPORT_EMAIL: 'help@example.test' }));

import HelpButton from '@/components/help/HelpButton';
import HelpTourCard from '@/components/help/HelpTourCard';
import { HELP, TOPICS, buildRequestMailto, tourHref, TOUR_KEY, type HelpRole } from '@/components/help/helpTasks';

const ROLES = Object.keys(HELP) as HelpRole[];

beforeEach(() => {
  mockLang = 'en';
  localStorage.clear();
});

describe('help tasks data', () => {
  test.each(ROLES)('%s: 2 to 4 tasks, each a real step of its guide', (role) => {
    const { tasks } = HELP[role];
    expect(tasks.length).toBeGreaterThanOrEqual(2);
    expect(tasks.length).toBeLessThanOrEqual(4);
    for (const t of tasks) expect(STEP_TRACK[t.id]).toBe(t.track);
    expect(tourHref(role)).toMatch(/^\/how-it-works\?track=(patient|pharmacy|hospital|admin)#\w+$/);
  });

  test('every topic has a label in every language, and the copy has no em dashes', () => {
    for (const d of [en, fr, rw]) {
      const h = (d as any).help;
      for (const k of TOPICS) expect(h.topics[k].length).toBeGreaterThan(2);
      expect(JSON.stringify(h)).not.toMatch(/[—–]/);
      expect(Object.keys(h).sort()).toEqual(Object.keys((en as any).help).sort());
    }
  });

  test('the request email carries only topic, language and the typed text', () => {
    const url = buildRequestMailto({
      to: 'help@example.test',
      topicLabel: 'Counter till',
      langLabel: 'French',
      details: '  how do I close the day?  ',
      labels: { subject: 'Tutorial request', topic: 'Topic', language: 'Language', details: 'Details' },
    });
    expect(url.startsWith('mailto:help@example.test?subject=')).toBe(true);
    const body = decodeURIComponent(url.split('&body=')[1]);
    expect(body).toBe('Topic: Counter till\nLanguage: French\n\nDetails:\nhow do I close the day?');
    expect(buildRequestMailto({ to: 'a@b.c', topicLabel: 'x', langLabel: 'y', details: 'z'.repeat(2000), labels: { subject: 's', topic: 't', language: 'l', details: 'd' } }).length).toBeLessThan(1000);
  });
});

describe('HelpButton', () => {
  test('is a 44 px button named Help that opens a dialog with the role tasks as links', () => {
    render(<HelpButton role="pharmacy" />);
    const btn = screen.getByRole('button', { name: 'Help' });
    expect(btn.className).toMatch(/h-11/);
    expect(btn.className).toMatch(/w-11/);
    fireEvent.click(btn);
    const dialog = screen.getByRole('dialog', { name: 'Help and guides' });
    const links = within(dialog).getAllByRole('link');
    expect(links.map((l) => l.getAttribute('href')).filter((h) => !h!.startsWith('mailto:'))).toEqual([
      '/how-it-works?track=pharmacy#order',
      '/how-it-works?track=pharmacy#status',
      '/how-it-works?track=pharmacy#till',
      '/how-it-works?track=pharmacy',
    ]);
    expect(within(dialog).getByRole('link', { name: /Use the counter till/ })).toBeInTheDocument();
  });

  test('uses the language of the user', () => {
    mockLang = 'fr';
    render(<HelpButton role="patient" />);
    fireEvent.click(screen.getByRole('button', { name: 'Aide' }));
    expect(screen.getByRole('dialog', { name: 'Aide et guides' })).toBeInTheDocument();
    expect((screen.getByLabelText('Langue') as HTMLSelectElement).value).toBe('fr');
  });

  test('the request form opens a prefilled mailto to the support address', () => {
    render(<HelpButton role="hospital" />);
    fireEvent.click(screen.getByRole('button', { name: 'Help' }));
    fireEvent.change(screen.getByLabelText('Topic'), { target: { value: 'checkin' } });
    fireEvent.change(screen.getByLabelText('What would help you?'), { target: { value: 'Walk-ins please' } });
    const href = screen.getByRole('link', { name: 'Write the email' }).getAttribute('href') as string;
    expect(href.startsWith('mailto:help@example.test?subject=')).toBe(true);
    expect(decodeURIComponent(href)).toContain('Check in a patient');
    expect(decodeURIComponent(href)).toContain('Walk-ins please');
  });
});

describe('HelpTourCard', () => {
  test('shows on first visit, links to the guide and is remembered once dismissed', () => {
    const { unmount } = render(<HelpTourCard role="patient" />);
    expect(screen.getByRole('heading', { name: /60 second tour/ })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Start the tour' })).toHaveAttribute('href', '/how-it-works?track=patient#find');
    fireEvent.click(screen.getByRole('button', { name: 'Not now' }));
    expect(screen.queryByRole('heading', { name: /60 second tour/ })).toBeNull();
    expect(localStorage.getItem(TOUR_KEY('patient'))).toBe('done');
    unmount();
    render(<HelpTourCard role="patient" />);
    expect(screen.queryByRole('heading', { name: /60 second tour/ })).toBeNull();
  });

  test('is remembered per role', () => {
    localStorage.setItem(TOUR_KEY('patient'), 'done');
    render(<HelpTourCard role="staff" />);
    expect(screen.getByRole('heading', { name: /60 second tour/ })).toBeInTheDocument();
  });
});

describe('admin help', () => {
  test('super admin and system admin each open their own two admin steps', () => {
    expect(HELP.superAdmin.tasks.map((t) => t.id)).toEqual(['adminQueue', 'adminReview']);
    expect(HELP.systemAdmin.tasks.map((t) => t.id)).toEqual(['adminHealth', 'adminSetup']);
    expect(tourHref('superAdmin')).toBe('/how-it-works?track=admin#adminQueue');
    expect(tourHref('systemAdmin')).toBe('/how-it-works?track=admin#adminHealth');
    expect(TOUR_KEY('superAdmin')).not.toBe(TOUR_KEY('systemAdmin'));
  });

  test('the tour card links to the admin guide and is remembered per portal', () => {
    render(<HelpTourCard role="systemAdmin" />);
    expect(screen.getByText(en.help.tourBodyAdmin)).toBeInTheDocument(); // text only: no promise of "real screens"
    const start = screen.getByRole('link', { name: en.help.tourStart });
    expect(start).toHaveAttribute('href', '/how-it-works?track=admin#adminHealth');
    fireEvent.click(screen.getByRole('button', { name: en.help.tourDismiss }));
    expect(localStorage.getItem(TOUR_KEY('systemAdmin'))).toBe('done');
    expect(localStorage.getItem(TOUR_KEY('superAdmin'))).toBeNull();
  });
});
