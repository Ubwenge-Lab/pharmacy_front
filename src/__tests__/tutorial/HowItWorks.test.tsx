import React from 'react';
import { render, screen, within, fireEvent } from '@testing-library/react';

let mockLang = 'en';
jest.mock('react-i18next', () => {
  const dicts = { en: jest.requireActual('@/lib/i18n/en').en, fr: jest.requireActual('@/lib/i18n/fr').fr, rw: jest.requireActual('@/lib/i18n/rw').rw };
  return {
    useTranslation: () => {
      const get = (key: string) => key.split('.').reduce<any>((o, k) => (o == null ? o : o[k]), (dicts as any)[mockLang]);
      return {
        i18n: { language: mockLang },
        t: (key: string, vars?: Record<string, string | number>) =>
          typeof get(key) === 'string' ? get(key).replace(/\{\{(\w+)\}\}/g, (_m: string, k: string) => String(vars?.[k] ?? '')) : key,
      };
    },
  };
});
jest.mock('next/link', () => ({ __esModule: true, default: ({ href, children, ...rest }: any) => <a href={href} {...rest}>{children}</a> }));

import HowItWorks from '@/components/landing/HowItWorks';
import { TRACKS } from '@/lib/tutorial/tracks';

beforeEach(() => {
  mockLang = 'en';
  window.history.replaceState(null, '', '/how-it-works');
  Element.prototype.scrollIntoView = jest.fn();
});

describe('HowItWorks', () => {
  test('has an accessible tablist with the three guides; Patient is selected first', () => {
    render(<HowItWorks headingLevel="h1" />);
    const tabs = screen.getAllByRole('tab');
    expect(screen.getByRole('tablist', { name: 'Choose a guide' })).toBeInTheDocument();
    expect(tabs.map((t) => t.textContent)).toEqual(['Patient', 'Pharmacy', 'Hospital']);
    expect(tabs[0]).toHaveAttribute('aria-selected', 'true');
    expect(tabs[0]).toHaveAttribute('tabindex', '0');
    expect(tabs[1]).toHaveAttribute('tabindex', '-1');
    expect(screen.getByRole('tabpanel')).toHaveAttribute('aria-labelledby', tabs[0].id);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Learn E-Vuze in a few taps');
  });

  test('arrow keys, Home and End move between tabs and show that guide', () => {
    render(<HowItWorks />);
    const tabs = screen.getAllByRole('tab');
    fireEvent.keyDown(tabs[0], { key: 'ArrowRight' });
    expect(screen.getAllByRole('tab')[1]).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('heading', { level: 3, name: /A new order arrives/ })).toBeInTheDocument();
    fireEvent.keyDown(screen.getAllByRole('tab')[1], { key: 'End' });
    expect(screen.getAllByRole('tab')[2]).toHaveAttribute('aria-selected', 'true');
    fireEvent.keyDown(screen.getAllByRole('tab')[2], { key: 'ArrowRight' });
    expect(screen.getAllByRole('tab')[0]).toHaveAttribute('aria-selected', 'true');
    fireEvent.keyDown(screen.getAllByRole('tab')[0], { key: 'ArrowLeft' });
    expect(screen.getAllByRole('tab')[2]).toHaveAttribute('aria-selected', 'true');
    expect(window.location.search).toBe('?track=hospital');
  });

  test('every step is a readable list item with a caption and a described screen with width and height', () => {
    render(<HowItWorks />);
    const items = within(screen.getByRole('list', { name: 'Patient' })).getAllByRole('listitem');
    expect(items).toHaveLength(TRACKS.patient.length);
    for (const [i, step] of TRACKS.patient.entries()) {
      expect(items[i]).toHaveAttribute('id', step.id);
      const img = items[i].querySelector('img') as HTMLImageElement;
      expect(img.getAttribute('src')).toBe(`/tutorial/en/patient/${step.shot}.webp`);
      expect(img.getAttribute('alt')!.length).toBeGreaterThan(10);
      expect(img).toHaveAttribute('width', String(step.w));
      expect(img).toHaveAttribute('height', String(step.h));
      expect(img).toHaveAttribute('loading', 'lazy');
    }
  });

  test('uses the screenshots of the current language', () => {
    mockLang = 'fr';
    render(<HowItWorks />);
    expect(screen.getAllByRole('tab')[0]).toHaveTextContent('Patient');
    const img = screen.getByRole('list', { name: 'Patient' }).querySelector('img') as HTMLImageElement;
    expect(img.getAttribute('src')).toBe('/tutorial/fr/patient/1.webp');
  });

  test('deep link ?track=pharmacy and #step open the right guide and scroll to the step', () => {
    window.history.replaceState(null, '', '/how-it-works?track=hospital#prescribe');
    render(<HowItWorks />);
    expect(screen.getAllByRole('tab')[2]).toHaveAttribute('aria-selected', 'true');
    expect(Element.prototype.scrollIntoView).toHaveBeenCalled();
    expect(document.getElementById('prescribe')).not.toBeNull();
  });

  test('the till step says cash only and nothing names a payment provider', () => {
    window.history.replaceState(null, '', '/how-it-works?track=pharmacy');
    const { container } = render(<HowItWorks />);
    expect(screen.getByRole('heading', { level: 3, name: /Use the counter till/ })).toBeInTheDocument();
    expect(container.textContent).toMatch(/cash only/i);
    expect(container.textContent).not.toMatch(/mtn|momo|airtel|visa|mastercard/i);
  });

  test('status chip is honest: Patient is Beta, Pharmacy is In development', () => {
    render(<HowItWorks />);
    expect(screen.getByText('Beta')).toBeInTheDocument();
    fireEvent.click(screen.getAllByRole('tab')[1]);
    expect(screen.getByText('In development')).toBeInTheDocument();
  });

  test('compact mode links to the full page for the current guide', () => {
    render(<HowItWorks compact />);
    expect(screen.getByRole('link', { name: 'Open the full guide' })).toHaveAttribute('href', '/how-it-works?track=patient');
  });
});
