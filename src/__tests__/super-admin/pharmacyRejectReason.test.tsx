import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';

jest.mock('react-i18next', () => ({
  useTranslation: () => ({ t: jest.requireActual('../helpers/i18nMock').translate, i18n: { language: 'en' } }),
}));
jest.mock('next/link', () => ({ __esModule: true, default: ({ href, children, ...r }: any) => <a href={href} {...r}>{children}</a> }));

import { PharmaciesScreen, REJECT_REASON_MAX } from '@/components/super-admin/PharmaciesScreen';

const base = {
  pharmacies: [{ id: 'ph1', name: 'Sample Pharmacy', status: 'PENDING', createdAt: '2026-12-01T00:00:00Z' }],
  loading: false, error: null, filter: 'ALL', onFilterChange: jest.fn(), query: '', onQueryChange: jest.fn(),
  page: 1, onPageChange: jest.fn(), actionId: null, onApprove: jest.fn(), onOpenRecord: jest.fn(), onRefresh: jest.fn(),
};

async function openReject(onReject: jest.Mock) {
  render(<PharmaciesScreen {...base} onReject={onReject} />);
  fireEvent.click((await screen.findAllByText('Sample Pharmacy'))[0]);
  fireEvent.click(await screen.findByRole('button', { name: 'Reject' }));
  return screen.findByLabelText('Reason');
}

describe('super-admin pharmacy rejection reason', () => {
  test('caps the reason at 1000 characters and shows a counter', async () => {
    const box = (await openReject(jest.fn())) as HTMLTextAreaElement;
    expect(REJECT_REASON_MAX).toBe(1000);
    expect(box).toHaveAttribute('maxlength', '1000');
    expect(screen.getByText('0/1000')).toBeInTheDocument();
    fireEvent.change(box, { target: { value: 'The licence does not match.' } });
    expect(screen.getByText('27/1000')).toBeInTheDocument();
  });

  test('sends the trimmed reason and only enables the button when there is one', async () => {
    const onReject = jest.fn().mockResolvedValue(true);
    const box = await openReject(onReject);
    const confirm = screen.getByRole('button', { name: 'Confirm rejection' });
    expect(confirm).toBeDisabled();
    fireEvent.change(box, { target: { value: '   Licence number does not match.  ' } });
    expect(confirm).toBeEnabled();
    fireEvent.click(confirm);
    await waitFor(() => expect(onReject).toHaveBeenCalledWith('ph1', 'Licence number does not match.'));
  });
});
