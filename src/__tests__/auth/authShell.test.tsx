import React from 'react';
import { render, screen, within } from '@testing-library/react';

jest.mock('next/link', () => ({ __esModule: true, default: ({ children, href, ...rest }: any) => <a href={href} {...rest}>{children}</a> }));
jest.mock('@/components/shared/LanguageSwitcher', () => ({ __esModule: true, default: ({ tone }: { tone?: string }) => <div data-testid={`lang-${tone ?? 'light'}`} /> }));

import AuthShell from '@/components/auth/AuthShell';

describe('AuthShell (split layout)', () => {
  test('panel carries the landing line and one cash fact, nothing invented', () => {
    render(<AuthShell><p>form</p></AuthShell>);
    const panel = screen.getByRole('complementary');
    expect(within(panel).getByRole('heading', { level: 2 })).toHaveTextContent('Find your medicine before you leave home.');
    expect(within(panel).getByText('No sign-up to search. You pay in cash when you collect.')).toBeInTheDocument();
    expect(panel.textContent).not.toMatch(/amoxicillin|RX-|CHUK|Kacyiru|prescribed/i);
    expect(panel.textContent).not.toMatch(/m-pesa|mtn|airtel|visa|paypal|stripe/i);
    expect(panel.querySelectorAll('img')).toHaveLength(0);
  });

  test('the brand is on both the panel and the phone band, and the form sits in <main>', () => {
    const { container } = render(<AuthShell><p>form</p></AuthShell>);
    expect(screen.getAllByRole('link', { name: 'E-Vuze' })).toHaveLength(2);
    expect(container.querySelector('.auth-band')).not.toBeNull();
    expect(within(screen.getByRole('main')).getByText('form')).toBeInTheDocument();
    expect(screen.getByTestId('lang-dark')).toBeInTheDocument();
  });

  test('skip link comes first and points at the form', () => {
    const { container } = render(<AuthShell><p>form</p></AuthShell>);
    const first = container.querySelector('.auth-shell')!.firstElementChild!;
    expect(first).toHaveAttribute('href', '#auth-main');
    expect(first).toHaveTextContent('Skip to form');
    expect(screen.getByRole('main')).toHaveAttribute('id', 'auth-main');
  });

  test('review variant swaps the panel text for the review promise', () => {
    render(<AuthShell variant="review"><p>x</p></AuthShell>);
    const panel = screen.getByRole('complementary');
    expect(within(panel).getByRole('heading', { level: 2 })).toHaveTextContent('Nothing is lost while you wait.');
    expect(within(panel).getByText('Typical review: 24 to 48 hours')).toBeInTheDocument();
  });

  test('footer: help, privacy and terms; no build label', () => {
    render(<AuthShell><p>x</p></AuthShell>);
    const foot = screen.getByRole('contentinfo');
    expect(within(foot).getAllByRole('link').map((a) => a.textContent)).toEqual(['Need help?', 'Privacy', 'Terms']);
    expect(document.body.textContent).not.toMatch(/Email verification · v2/);
  });
});
