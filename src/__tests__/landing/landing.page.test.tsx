import React from 'react';
import { render, screen, fireEvent, within } from '@testing-library/react';

jest.mock('react-i18next', () => ({
  useTranslation: () => ({
    i18n: { language: 'en', changeLanguage: jest.fn() },
    t: (key: string, v?: string | Record<string, unknown>) => (typeof v === 'string' ? v : key),
  }),
}));
jest.mock('@/context/AuthContext', () => ({
  useAuth: () => ({ user: null, loading: false }),
}));
jest.mock('@/lib/features', () => ({
  isPatientEnabled: jest.fn(),
  checkAndSetDevMode: jest.fn(),
}));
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
import { BETA_REQUEST_URL } from '@/lib/constants';

const mockPatientEnabled = isPatientEnabled as jest.Mock;

beforeEach(() => {
  jest.clearAllMocks();
  mockPatientEnabled.mockReturnValue(true);
});

describe('Landing page', () => {
  test('renders the hero headline and the one-record-three-views section', () => {
    render(<Home />);
    expect(screen.getByRole('heading', { level: 1, name: /Every prescription, in the right hands\./i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: /One record, three views\./i })).toBeInTheDocument();
    expect(screen.getByText(/Illustrative screens/i)).toBeInTheDocument();
  });

  test('the same prescription RX-4082 appears in all three view panels', () => {
    render(<Home />);
    const patients = document.getElementById('lp-panel-patients')!;
    const pharmacy = document.getElementById('lp-panel-pharmacy')!;
    const hospital = document.getElementById('lp-panel-hospital')!;
    expect(within(patients).getAllByText(/RX-4082/).length).toBeGreaterThan(0);
    expect(within(pharmacy).getAllByText(/RX-4082/).length).toBeGreaterThan(0);
    expect(within(hospital).getAllByText(/RX-4082/).length).toBeGreaterThan(0);
  });

  test('selecting a role switches the visible panel and the window chrome', () => {
    render(<Home />);
    expect(document.getElementById('lp-panel-patients')).toHaveClass('is-on');
    expect(document.getElementById('lp-panel-pharmacy')).not.toHaveClass('is-on');

    fireEvent.click(screen.getByRole('tab', { name: /Pharmacy/i }));

    expect(document.getElementById('lp-panel-pharmacy')).toHaveClass('is-on');
    expect(document.getElementById('lp-panel-patients')).not.toHaveClass('is-on');
    expect(screen.getByText('E-Vuze — Pharmacy workbench')).toBeInTheDocument();
    expect(screen.getByText('Sample Dispensary')).toBeInTheDocument();
  });

  test('clicking a row selects it and updates the detail strip', () => {
    render(<Home />);
    const panel = document.getElementById('lp-panel-patients')!;
    const rows = within(panel).getAllByRole('button');
    expect(rows[0]).toHaveAttribute('aria-pressed', 'true');
    expect(within(panel).getByText(/Ready at Sample Pharmacy/i)).toBeInTheDocument();

    fireEvent.click(rows[1]);

    expect(rows[1]).toHaveAttribute('aria-pressed', 'true');
    expect(rows[0]).toHaveAttribute('aria-pressed', 'false');
    expect(within(panel).getByText(/Verified at Sample Clinic/i)).toBeInTheDocument();
  });

  test('patient sign-up link is gated by the patient feature flag', () => {
    mockPatientEnabled.mockReturnValue(false);
    render(<Home />);
    const panel = document.getElementById('lp-panel-patients')!;
    expect(within(panel).getByText(/Patient accounts are coming soon/i)).toBeInTheDocument();
    expect(within(panel).queryByRole('link', { name: /Create a patient account/i })).toBeNull();
  });

  test('first action for a visitor: Find medicine near you opens the public /find page, no account needed', () => {
    render(<Home />);
    const cta = screen.getByRole('link', { name: /Find medicine near you/i });
    expect(cta).toHaveAttribute('href', '/find');
    expect(screen.getByText('No account needed to look.')).toBeInTheDocument();
  });

  test('Android beta link uses the request URL (mailto fallback) and no store badge', () => {
    render(<Home />);
    const link = screen.getByRole('link', { name: /Get the Android beta/i });
    expect(link).toHaveAttribute('href', BETA_REQUEST_URL);
    expect(BETA_REQUEST_URL).toMatch(/^(mailto:|https?:\/\/)/);
    expect(screen.queryByText(/google play|app store/i)).toBeNull();
  });

  test('compliance copy does not imply certification', () => {
    render(<Home />);
    expect(screen.getAllByText(/Working towards Rwanda MOH and Rwanda FDA alignment/i).length).toBeGreaterThan(0);
    expect(screen.queryByText(/Registration and licensing reflected in the flow/i)).toBeNull();
    expect(screen.queryByText(/certified|approved by/i)).toBeNull();
  });

  test('demo rows use no real facility or person names', () => {
    const { container } = render(<Home />);
    expect(container.textContent).not.toMatch(/Kacyiru|CHUK|Gikondo|Remera|Aline|Uwase|Habimana|Mukamana|Niyonkuru|Umutesi|Mugisha/);
  });
});
