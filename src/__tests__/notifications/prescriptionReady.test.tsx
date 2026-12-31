import React from 'react';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';

const mockPush = jest.fn();
jest.mock('next/navigation', () => ({ useRouter: () => ({ push: mockPush }), usePathname: () => '/patient/notifications' }));
jest.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string, v?: any) => (typeof v === 'string' ? v : v?.defaultValue ?? key) }),
}));
jest.mock('@/lib/api', () => {
  const apiObj = { get: jest.fn(), put: jest.fn().mockResolvedValue({}), delete: jest.fn() };
  return { __esModule: true, default: apiObj, api: apiObj, unwrapData: (x: any) => x };
});
jest.mock('react-hot-toast', () => ({ __esModule: true, default: { success: jest.fn(), error: jest.fn() } }));

import api from '@/lib/api';
import Page from '@/app/patient/notifications/page';
import { patientNotificationHref } from '@/lib/notificationType';
import { en } from '@/lib/i18n/en';
import { fr } from '@/lib/i18n/fr';
import { rw } from '@/lib/i18n/rw';

const n = (over: any) => ({ id: 'n1', type: 'PRESCRIPTION_READY', title: 'raw server title', message: 'raw message', isRead: false, createdAt: new Date().toISOString(), orderId: null, prescriptionId: 'EVUZE-PRESC-2026-422086', ...over });

beforeEach(() => mockPush.mockClear());

test('PRESCRIPTION_READY shows the generic localized title and opens the prescription by id', async () => {
  (api.get as jest.Mock).mockResolvedValue({ data: [n({})], headers: {} });
  render(<Page />);
  const title = await screen.findByText('New prescription');
  expect(screen.getByText('Your doctor sent you a prescription.')).toBeInTheDocument();
  expect(screen.queryByText('raw server title')).toBeNull();
  fireEvent.click(title);
  await waitFor(() => expect(mockPush).toHaveBeenCalledWith('/patient/prescriptions?id=EVUZE-PRESC-2026-422086'));
});

test('without prescriptionId it falls back to the prescriptions page; other types unchanged', async () => {
  expect(patientNotificationHref({ type: 'prescription_ready', prescriptionId: null })).toBe('/patient/prescriptions');
  expect(patientNotificationHref({ type: 'ORDER_READY', orderId: 'o1' })).toBe('/patient/orders/o1');
  expect(patientNotificationHref({ type: 'STOCK_LOW' })).toBeNull();
});

test('row is keyboard reachable as a link', async () => {
  (api.get as jest.Mock).mockResolvedValue({ data: [n({})], headers: {} });
  render(<Page />);
  const row = await screen.findByRole('link');
  fireEvent.keyDown(row, { key: 'Enter' });
  await waitFor(() => expect(mockPush).toHaveBeenCalled());
});

test('notification strings exist in en, fr, rw', () => {
  for (const l of [en, fr, rw] as any[]) for (const k of ['readyTitle', 'readyMessage', 'open']) expect(l.rxNotif[k]).toBeTruthy();
});
