import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import api from '@/lib/api';
import NotificationsPage from '@/app/super-admin/notifications/page';

jest.mock('@/lib/api', () => ({ __esModule: true, default: { get: jest.fn(), put: jest.fn(), delete: jest.fn() } }));
jest.mock('react-hot-toast', () => ({ __esModule: true, default: { success: jest.fn(), error: jest.fn() } }));
jest.mock('react-i18next', () => ({ useTranslation: () => ({ t: (_k: string, d?: string, o?: Record<string, unknown>) => (d ?? _k).replace(/\{\{(\w+)\}\}/g, (_m, k: string) => String(o?.[k] ?? '')) }) }));

const rows = [
  { id: 'n1', type: 'SECURITY_UNAUTHORIZED', title: 'Repeated failed logins', message: 'Five attempts', isRead: false, createdAt: new Date().toISOString() },
  { id: 'n2', type: 'BACKUP_COMPLETE', title: 'Backup finished', message: 'Done', isRead: true, createdAt: new Date().toISOString() },
];

beforeEach(() => {
  jest.clearAllMocks();
  (api.get as jest.Mock).mockResolvedValue({ data: rows, headers: { 'x-total-count': '2' } });
  (api.put as jest.Mock).mockResolvedValue({ data: {} });
  (api.delete as jest.Mock).mockResolvedValue({ data: {} });
});

describe('super admin notifications', () => {
  it('has no button nested inside another interactive element and marks read on click', async () => {
    const { container } = render(<NotificationsPage />);
    await screen.findByText('Repeated failed logins');
    container.querySelectorAll('button').forEach((b) => expect(b.querySelector('button, a, [role="button"]')).toBeNull());
    expect(container.querySelectorAll('[role="button"] button')).toHaveLength(0);
    fireEvent.click(screen.getByRole('button', { name: /Mark as read: Repeated failed logins/ }));
    await waitFor(() => expect(api.put).toHaveBeenCalledWith('/notifications/n1/read'));
    await waitFor(() => expect(screen.queryByRole('button', { name: /Mark as read: Repeated/ })).toBeNull());
  });

  it('delete is a separate 44px button that removes only its row', async () => {
    render(<NotificationsPage />);
    await screen.findByText('Backup finished');
    const del = screen.getByRole('button', { name: /Delete notification: Backup finished/ });
    expect(del.className).toMatch(/h-11/);
    fireEvent.click(del);
    await waitFor(() => expect(screen.queryByText('Backup finished')).toBeNull());
    expect(screen.getByText('Repeated failed logins')).toBeInTheDocument();
  });
});
