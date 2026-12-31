import React from 'react';
import { render, screen, within } from '@testing-library/react';

jest.mock('react-i18next', () => {
  // Resolve against the real English dictionary so the test reads like the page.
  const { en } = jest.requireActual('@/lib/i18n/en');
  const get = (key: string) => key.split('.').reduce<any>((o, k) => (o == null ? o : o[k]), en);
  return {
    useTranslation: () => ({
      i18n: { language: 'en', changeLanguage: jest.fn() },
      t: (key: string, vars?: Record<string, string>) =>
        typeof get(key) === 'string' ? get(key).replace(/\{\{(\w+)\}\}/g, (_m: string, k: string) => String(vars?.[k] ?? '')) : key,
    }),
  };
});
const mockPush = jest.fn();
jest.mock('next/navigation', () => ({ useRouter: () => ({ push: mockPush }) }));
const mockAuth = jest.fn();
jest.mock('@/context/AuthContext', () => ({ useAuth: () => mockAuth() }));
jest.mock('@/lib/features', () => ({ isPatientEnabled: jest.fn(), checkAndSetDevMode: jest.fn() }));
jest.mock('@/lib/auth', () => ({ removeAuthTokens: jest.fn(), clearUserCache: jest.fn() }));
jest.mock('@/components/shared/LanguageSwitcher', () => ({ __esModule: true, default: () => <div data-testid="lang" /> }));
jest.mock('@/components/landing/SmoothScroll', () => ({ __esModule: true, default: () => null }));
jest.mock('next/link', () => ({
  __esModule: true,
  default: ({ href, children, ...rest }: any) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

import { isPatientEnabled } from '@/lib/features';
import Home from '@/app/page';
import { BETA_REQUEST_URL, SUPPORT_EMAIL } from '@/lib/constants';

const mockPatientEnabled = isPatientEnabled as jest.Mock;

beforeEach(() => {
  jest.clearAllMocks();
  mockPatientEnabled.mockReturnValue(true);
  mockAuth.mockReturnValue({ user: null, loading: false });
});

describe('Landing page', () => {
  test('has one h1, a skip link, a main landmark and structured h2 sections', () => {
    render(<Home />);
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(/Find your medicine before you leave home\./);
    expect(screen.getByRole('link', { name: /skip to content/i })).toHaveAttribute('href', '#main');
    expect(screen.getByRole('main')).toHaveAttribute('id', 'main');
    for (const name of [/Three steps, no sign-up/, /One platform, three kinds of people/, /Careful with health information/, /Short answers/, /Start with a search/]) {
      expect(screen.getByRole('heading', { level: 2, name })).toBeInTheDocument();
    }
  });

  test('hero offers Find a medicine, Create an account and Sign in, plus the beta request link', () => {
    render(<Home />);
    expect(screen.getByTestId('cta-find-medicine')).toHaveAttribute('href', '/find');
    expect(screen.getAllByRole('link', { name: 'Create an account' })[0]).toHaveAttribute('href', '/signup');
    expect(screen.getAllByRole('link', { name: 'Sign in' })[0]).toHaveAttribute('href', '/login');
    expect(screen.getByTestId('no-account-line')).toBeInTheDocument();
    expect(screen.getByTestId('cta-android-beta')).toHaveAttribute('href', BETA_REQUEST_URL);
  });

  test('the find demo is labelled illustrative and links to the real search', () => {
    render(<Home />);
    const demo = screen.getByTestId('find-demo');
    expect(within(demo).getByText(/Illustrative example/i)).toBeInTheDocument();
    expect(screen.getByTestId('demo-find-link')).toHaveAttribute('href', '/find');
    expect(within(demo).getAllByText('Example data').length).toBeGreaterThan(0);
  });

  test('the price scene shows the lowest sample price with a comparison, sample names only and no payment provider', () => {
    render(<Home />);
    const best = screen.getByTestId('demo-best');
    expect(best).toHaveTextContent('Lowest price nearby');
    expect(best).toHaveTextContent(/900\s*RWF/);
    expect(screen.getByTestId('demo-compare')).toHaveTextContent('Same medicine: 2,500 RWF at Sample Pharmacy C');
    expect(screen.getByTestId('find-demo')).not.toHaveTextContent(/mtn|airtel|momo|visa|mastercard|medplus/i);
  });

  test('the facts strip lists real figures with a plain note each', () => {
    render(<Home />);
    expect(screen.getByText('English, French, Kinyarwanda')).toBeInTheDocument();
    expect(screen.getByText('Patient, pharmacy, hospital')).toBeInTheDocument();
    expect(screen.getByText('15')).toBeInTheDocument();
  });

  test('status chips are honest: nothing is Live, patients Beta, pharmacy and hospital In development, admin and AI Planned', () => {
    render(<Home />);
    expect(screen.queryByText(/^Live$/i)).toBeNull();
    const group = screen.getByRole('group', { name: /Where things stand/ });
    const row = (label: RegExp) => within(group).getByText(label).closest('li') as HTMLElement;
    expect(within(row(/Patient app/)).getByText('Beta')).toBeInTheDocument();
    expect(within(row(/Pharmacy tools/)).getByText('In development')).toBeInTheDocument();
    expect(within(row(/Hospital tools/)).getByText('In development')).toBeInTheDocument();
    expect(within(row(/Records sharing/)).getByText('In development')).toBeInTheDocument();
    expect(within(row(/Admin tools/)).getByText('Planned')).toBeInTheDocument();
    expect(within(row(/AI help/)).getByText('Planned')).toBeInTheDocument();
  });

  test('trust copy says cash only and consent codes, and makes no data-residency or payment-provider claim', () => {
    const { container } = render(<Home />);
    const text = container.textContent ?? '';
    expect(text).toMatch(/consent code/i);
    expect(text).toMatch(/pay in cash/i);
    expect(text).not.toMatch(/stays? in Rwanda|hosted in Rwanda|data residency/i);
    expect(text).not.toMatch(/mtn|airtel|momo|mobile money|visa|mastercard|stripe|flutterwave/i);
    expect(text).not.toMatch(/[—–]/);
  });

  test('the FAQ uses native disclosure elements and the footer carries language switcher and contact', () => {
    render(<Home />);
    expect(document.querySelectorAll('details.lv-q')).toHaveLength(5);
    const footer = screen.getByRole('contentinfo');
    expect(within(footer).getByTestId('lang')).toBeInTheDocument();
    expect(within(footer).getByRole('link', { name: SUPPORT_EMAIL })).toHaveAttribute('href', `mailto:${SUPPORT_EMAIL}`);
  });

  test('patient sign-up link is replaced by a note when patient accounts are off', () => {
    mockPatientEnabled.mockReturnValue(false);
    render(<Home />);
    expect(screen.getByText(/Patient accounts are coming soon/)).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /Create a patient account/ })).toBeNull();
  });

  test('role redirects are unchanged', () => {
    mockAuth.mockReturnValue({ user: { role: 'PATIENT' }, loading: false });
    const { unmount } = render(<Home />);
    expect(mockPush).toHaveBeenCalledWith('/patient/dashboard');
    unmount();
    mockPush.mockClear();
    mockAuth.mockReturnValue({ user: { role: 'PHARMACY', pharmacyStatus: 'PENDING' }, loading: false });
    render(<Home />);
    expect(mockPush).toHaveBeenCalledWith('/pending-approval');
  });
});
