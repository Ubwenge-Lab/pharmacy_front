import React from 'react';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';

const mockPush = jest.fn();
jest.mock('next/navigation', () => ({ useRouter: () => ({ push: mockPush }) }));
jest.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string, v?: string) => (typeof v === 'string' ? v : key) }),
}));
jest.mock('react-hot-toast', () => ({ __esModule: true, default: { success: jest.fn(), error: jest.fn() } }));
jest.mock('@/lib/errorHandler', () => ({ getErrorMessage: (e: any) => e?.message ?? 'error' }));
jest.mock('@/lib/auth', () => ({ removeAuthTokens: jest.fn(), clearUserCache: jest.fn() }));

const mockApiGet = jest.fn();
const mockApiDelete = jest.fn();
jest.mock('@/lib/api', () => ({
  __esModule: true,
  default: { get: (...a: any[]) => mockApiGet(...a), delete: (...a: any[]) => mockApiDelete(...a) },
  api: { get: (...a: any[]) => mockApiGet(...a), delete: (...a: any[]) => mockApiDelete(...a) },
}));

import toast from 'react-hot-toast';
import { removeAuthTokens } from '@/lib/auth';
import PatientAccountActions from '@/components/patient/PatientAccountActions';

beforeEach(() => {
  jest.clearAllMocks();
  (URL as any).createObjectURL = jest.fn(() => 'blob:x');
  (URL as any).revokeObjectURL = jest.fn();
});

describe('PatientAccountActions', () => {
  it('downloads the exported JSON from GET /patients/me/export', async () => {
    mockApiGet.mockResolvedValue({ data: { data: { account: { email: 'a@b.c' } } } });
    const click = jest.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    render(<PatientAccountActions />);
    fireEvent.click(screen.getByRole('button', { name: /Download my data/i }));
    await waitFor(() => expect(mockApiGet).toHaveBeenCalledWith('/patients/me/export'));
    await waitFor(() => expect(click).toHaveBeenCalled());
    expect(toast.success).toHaveBeenCalled();
    click.mockRestore();
  });

  it('requires the typed word DELETE before the delete button enables', () => {
    render(<PatientAccountActions />);
    fireEvent.click(screen.getByRole('button', { name: /^Delete account$/i }));
    const dialog = screen.getByRole('dialog');
    const confirmBtn = within(dialog).getByRole('button', { name: /Delete account/i });
    expect(confirmBtn).toBeDisabled();
    fireEvent.change(within(dialog).getByLabelText(/Type DELETE to confirm/i), { target: { value: 'delete' } });
    expect(confirmBtn).toBeEnabled();
  });

  it('sends DELETE /patients/me with the exact confirm body, clears the session and goes home', async () => {
    mockApiDelete.mockResolvedValue({ data: {} });
    render(<PatientAccountActions />);
    fireEvent.click(screen.getByRole('button', { name: /^Delete account$/i }));
    const dialog = screen.getByRole('dialog');
    fireEvent.change(within(dialog).getByLabelText(/Type DELETE to confirm/i), { target: { value: 'DELETE' } });
    fireEvent.change(within(dialog).getByLabelText(/Reason/i), { target: { value: 'moved away' } });
    fireEvent.click(within(dialog).getByRole('button', { name: /Delete account/i }));
    await waitFor(() =>
      expect(mockApiDelete).toHaveBeenCalledWith('/patients/me', { data: { confirm: 'DELETE', reason: 'moved away' } }),
    );
    await waitFor(() => expect(removeAuthTokens).toHaveBeenCalled());
    await waitFor(() => expect(mockPush).toHaveBeenCalledWith('/'));
  });

  it('keeps the dialog open and shows an error when the delete request fails', async () => {
    mockApiDelete.mockRejectedValue(new Error('boom'));
    render(<PatientAccountActions />);
    fireEvent.click(screen.getByRole('button', { name: /^Delete account$/i }));
    const dialog = screen.getByRole('dialog');
    fireEvent.change(within(dialog).getByLabelText(/Type DELETE to confirm/i), { target: { value: 'DELETE' } });
    fireEvent.click(within(dialog).getByRole('button', { name: /Delete account/i }));
    await waitFor(() => expect(toast.error).toHaveBeenCalled());
    expect(mockPush).not.toHaveBeenCalled();
    expect(removeAuthTokens).not.toHaveBeenCalled();
  });
});
