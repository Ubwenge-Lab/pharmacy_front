import React from 'react';
import { render, screen } from '@testing-library/react';
import HospitalTopbar from '@/components/hospital/HospitalTopbar';

jest.mock('react-i18next', () => ({ useTranslation: () => ({ t: (_k: string, d?: string) => d ?? _k, i18n: { language: 'en', changeLanguage: jest.fn() } }) }));
jest.mock('@/lib/i18n', () => ({ SUPPORTED_LANGUAGES: [{ code: 'en', label: 'EN' }] }));
jest.mock('@/components/shell/AppSidebar', () => ({ MenuButton: () => null }));

const base = { userName: 'Aline Uwase', roleLabel: 'Receptionist', hospitalName: 'CHUK' };

describe('hospital top bar bell', () => {
  it('links to the role notifications page when there is one', () => {
    render(<HospitalTopbar {...base} notificationsHref="/hospital/receptionist/notifications" />);
    expect(screen.getByRole('link', { name: 'Notifications' })).toHaveAttribute('href', '/hospital/receptionist/notifications');
  });
  it('draws no dead button when the role has no notifications page', () => {
    render(<HospitalTopbar {...base} />);
    expect(screen.queryByRole('link', { name: 'Notifications' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Notifications' })).toBeNull();
  });
});
