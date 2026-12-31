import React from 'react';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';

const mockPush = jest.fn();
jest.mock('next/navigation', () => ({ useRouter: () => ({ push: mockPush }) }));
jest.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (_k: string, d?: any, o?: any) => (typeof d === 'string' ? d.replace(/\{\{(\w+)\}\}/g, (_m: string, k: string) => String(o?.[k] ?? '')) : _k) }),
}));
jest.mock('@/lib/api', () => {
  const apiObj = { get: jest.fn(), put: jest.fn(), delete: jest.fn() };
  return { __esModule: true, default: apiObj, api: apiObj };
});
jest.mock('react-hot-toast', () => {
  const fn = Object.assign(jest.fn(), { success: jest.fn(), error: jest.fn() });
  return { __esModule: true, default: fn, toast: fn };
});
jest.mock('@/components/shell/PageHeader', () => ({
  __esModule: true,
  default: ({ title, lede, actions }: any) => <div><h1>{title}</h1>{lede}{actions}</div>,
}));
jest.mock('@/components/shared/LoadingSpinner', () => ({ __esModule: true, default: () => <span>loading</span> }));

import api from '@/lib/api';
import { staffNotificationHref, textOr, humanizeType, normType } from '@/lib/notificationType';
import BranchPage from '@/app/branch/notifications/page';
import PharmacyPage from '@/app/pharmacy/notifications/page';
import PatientPage from '@/app/patient/notifications/page';
import AdminPage from '@/app/super-admin/notifications/page';

const get = api.get as jest.Mock;
const put = api.put as jest.Mock;
const del = (api as any).delete as jest.Mock;

const mk = (o: any) => ({ id: 'n1', isRead: false, createdAt: new Date().toISOString(), ...o });
const known = mk({ id: 'k', type: 'ORDER_PLACED', title: 'Order placed', message: 'Order in', orderId: 'o1' });
const rx = mk({ id: 'r', type: 'PRESCRIPTION_REQUEST_RECEIVED', title: 'New prescription request', message: 'Amina sent one' });
const unknown = mk({ id: 'u', type: 'BRAND_NEW_THING', title: 'Hello there', message: 'Server words' });
const typeless = mk({ id: 't', type: undefined, title: undefined, message: undefined });

beforeEach(() => {
  jest.clearAllMocks();
  put.mockResolvedValue({});
  del.mockResolvedValue({});
});

describe('helpers', () => {
  it('handles known, new and unknown types', () => {
    const order = (id: string) => `/o/${id}`;
    expect(staffNotificationHref(known, order)).toBe('/o/o1');
    expect(staffNotificationHref(rx, order)).toBe('/branch/prescriptions');
    expect(staffNotificationHref(unknown, order)).toBeNull();
    expect(staffNotificationHref({ type: undefined }, order)).toBeNull();
    expect(normType(undefined)).toBe('');
    expect(textOr(undefined, 'x')).toBe('x');
    expect(humanizeType('NEW_THING')).toBe('New thing');
    expect(humanizeType(undefined)).toBe('Notification');
  });
});

describe.each([
  ['branch', BranchPage],
  ['pharmacy', PharmacyPage],
])('%s notifications', (_n, Page: any) => {
  it('renders known, new and unknown types and never prints undefined', async () => {
    get.mockResolvedValue({ data: { data: [known, rx, unknown, typeless] } });
    const { container } = render(<Page />);
    await screen.findByText('Order placed');
    expect(screen.getByText('New prescription request')).toBeInTheDocument();
    expect(screen.getByText('Hello there')).toBeInTheDocument();
    expect(screen.getByText('Server words')).toBeInTheDocument();
    expect(container.textContent).not.toMatch(/undefined|null/);
  });

  it('opens the prescriptions queue for the new type, marks it read; unknown does not navigate', async () => {
    get.mockResolvedValue({ data: { data: [rx, unknown] } });
    render(<Page />);
    fireEvent.click(await screen.findByText('New prescription request'));
    expect(put).toHaveBeenCalledWith('/notifications/r/read');
    expect(mockPush).toHaveBeenCalledWith('/branch/prescriptions');
    mockPush.mockClear();
    fireEvent.click(screen.getByText('Hello there'));
    expect(put).toHaveBeenCalledWith('/notifications/u/read');
    expect(mockPush).not.toHaveBeenCalled();
  });
});

describe('patient notifications', () => {
  it('renders new, unknown and typeless notifications without crashing', async () => {
    get.mockResolvedValue({ data: { data: [known, rx, unknown, typeless] } });
    const { container } = render(<PatientPage />);
    await screen.findByText('Hello there');
    expect(screen.getByText('New prescription request')).toBeInTheDocument();
    expect(container.textContent).not.toMatch(/undefined|null/);
  });

  it('mark-read and delete still hit the API', async () => {
    get.mockResolvedValue({ data: { data: [unknown] } });
    render(<PatientPage />);
    fireEvent.click(await screen.findByText('Hello there'));
    await waitFor(() => expect(put).toHaveBeenCalledWith('/notifications/u/read'));
    fireEvent.click(screen.getByLabelText('Delete notification'));
    await waitFor(() => expect(del).toHaveBeenCalledWith('/notifications/u'));
    await waitFor(() => expect(screen.queryByText('Hello there')).toBeNull());
  });
});

describe('super-admin notifications', () => {
  it('renders new, unknown and typeless notifications', async () => {
    get.mockResolvedValue({ data: [rx, unknown, typeless] });
    const { container } = render(<AdminPage />);
    await screen.findByText('New prescription request');
    expect(screen.getByText('Hello there')).toBeInTheDocument();
    expect(container.textContent).not.toMatch(/undefined|null/);
  });

  it('mark-read and delete still hit the API', async () => {
    get.mockResolvedValue({ data: [unknown] });
    render(<AdminPage />);
    fireEvent.click(await screen.findByText('Hello there'));
    await waitFor(() => expect(put).toHaveBeenCalledWith('/notifications/u/read'));
    fireEvent.click(screen.getByLabelText('Delete notification: Hello there'));
    await waitFor(() => expect(del).toHaveBeenCalledWith('/notifications/u'));
  });
});
