import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { readableMessage, timeAgo } from '@/lib/notificationType';

const mockGet = jest.fn();
const mockPush = jest.fn();
jest.mock('@/lib/api', () => ({ __esModule: true, default: { get: (...a: unknown[]) => mockGet(...a) } }));
jest.mock('next/navigation', () => ({ useRouter: () => ({ push: mockPush }) }));
jest.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (k: string, o?: any) => (typeof o === 'string' ? o : (o?.defaultValue ?? k).replace(/\{\{(\w+)\}\}/g, (_: string, n: string) => String(o?.[n] ?? ''))),
  }),
}));

import NotificationBell from '@/components/patient/NotificationBell';

describe('notification text helpers', () => {
  it('shortens ids and formats money', () => {
    expect(readableMessage('Invoice 0a1b2c3d-1111-2222-3333-444455556666 is ready: RWF 45000')).toBe('Invoice #556666 is ready: 45,000 RWF');
  });
  it('gives a short relative time', () => {
    const now = new Date('2030-01-10T12:00:00Z').getTime();
    expect(timeAgo('2030-01-10T11:59:40Z', now)).toBe('just now');
    expect(timeAgo('2030-01-10T11:30:00Z', now)).toBe('30 min ago');
    expect(timeAgo('2030-01-10T09:00:00Z', now)).toBe('3 h ago');
    expect(timeAgo('2030-01-08T12:00:00Z', now)).toBe('2 d ago');
    expect(timeAgo('garbage', now)).toBe('');
  });
});

describe('NotificationBell', () => {
  beforeEach(() => jest.clearAllMocks());

  it('shows an unread count in its name, opens a short list and routes on click', async () => {
    mockGet.mockResolvedValue({
      data: [
        { id: 'n1', title: 'Order ready', message: 'Pick up', isRead: false, type: 'ORDER_READY', orderId: 'o1', createdAt: new Date().toISOString() },
        { id: 'n2', title: 'Older', message: 'x', isRead: true, type: 'ORDER_READY', createdAt: new Date().toISOString() },
      ],
      headers: {},
    });
    render(<NotificationBell />);
    const bell = await screen.findByRole('button', { name: 'Alerts, 1 unread' });
    expect(bell).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(bell);
    expect(bell).toHaveAttribute('aria-expanded', 'true');
    fireEvent.click(await screen.findByText('Order ready'));
    expect(mockPush).toHaveBeenCalledWith('/patient/orders/o1');
  });

  it('shows a calm empty state and closes on Escape', async () => {
    mockGet.mockResolvedValue({ data: [], headers: {} });
    render(<NotificationBell />);
    const bell = await screen.findByRole('button', { name: 'Alerts' });
    fireEvent.click(bell);
    await waitFor(() => expect(screen.getByText('You are all caught up')).toBeTruthy());
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByText('You are all caught up')).toBeNull();
  });
});
