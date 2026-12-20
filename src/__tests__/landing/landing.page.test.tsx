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
    expect(screen.getByText('Kacyiru Dispensary')).toBeInTheDocument();
  });

  test('clicking a row selects it and updates the detail strip', () => {
    render(<Home />);
    const panel = document.getElementById('lp-panel-patients')!;
    const rows = within(panel).getAllByRole('button');
    expect(rows[0]).toHaveAttribute('aria-pressed', 'true');
    expect(within(panel).getByText(/Ready at Kacyiru Pharmacy/i)).toBeInTheDocument();

    fireEvent.click(rows[1]);

    expect(rows[1]).toHaveAttribute('aria-pressed', 'true');
    expect(rows[0]).toHaveAttribute('aria-pressed', 'false');
    expect(within(panel).getByText(/Verified at Remera Health/i)).toBeInTheDocument();
  });

  test('patient sign-up link is gated by the patient feature flag', () => {
    mockPatientEnabled.mockReturnValue(false);
    render(<Home />);
    const panel = document.getElementById('lp-panel-patients')!;
    expect(within(panel).getByText(/Patient accounts are coming soon/i)).toBeInTheDocument();
    expect(within(panel).queryByRole('link', { name: /Create a patient account/i })).toBeNull();
  });
});
