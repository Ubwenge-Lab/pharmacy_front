import React from 'react';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { AxiosError } from 'axios';
import { en } from '@/lib/i18n/en';

jest.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, v?: Record<string, string>) => {
      let s: any = key.split('.').reduce((o: any, k) => o?.[k], jest.requireActual('@/lib/i18n/en').en) ?? key;
      if (v && typeof s === 'string') Object.entries(v).forEach(([k, val]) => { s = s.replace(`{{${k}}}`, val); });
      return s;
    },
  }),
}));
jest.mock('@/lib/api', () => {
  const apiObj = { get: jest.fn(), post: jest.fn(), put: jest.fn() };
  return { __esModule: true, default: apiObj, api: apiObj };
});
jest.mock('react-hot-toast', () => {
  const fn = Object.assign(jest.fn(), { success: jest.fn(), error: jest.fn() });
  return { __esModule: true, default: fn, toast: fn };
});
jest.mock('@/components/shell/PageHeader', () => ({ __esModule: true, default: ({ title, actions }: any) => <div><h1>{title}</h1>{actions}</div> }));
jest.mock('@/components/shared/LoadingSpinner', () => ({ __esModule: true, default: () => <span>loading</span> }));

import api from '@/lib/api';
import toast from 'react-hot-toast';
import Page from '@/app/branch/prescriptions/page';

const get = api.get as jest.Mock;
const put = api.put as jest.Mock;

const base = {
  id: 'rx1', status: 'PENDING', aiProcessingStatus: null, fileName: 'scan.jpg',
  createdAt: '2026-12-01T10:00:00Z',
  patient: { id: 'p1', firstName: 'Amina', lastName: 'Uwase', phone: '+250780000001' },
  prescriptionMedications: [],
};

const axErr = (status?: number, message?: string) => {
  const e = new AxiosError('fail');
  if (status) e.response = { status, data: { message }, statusText: '', headers: {}, config: {} as any };
  return e;
};

const openDetail = async (item: any = base) => {
  get.mockResolvedValue({ data: [item] });
  render(<Page />);
  fireEvent.click(await screen.findByText('Amina Uwase'));
};

beforeEach(() => jest.clearAllMocks());

describe('branch prescription review — reject', () => {
  test('requires a reason and sends nothing without one', async () => {
    await openDetail();
    fireEvent.click(screen.getByText(en.rxReview.reject));
    fireEvent.click(screen.getByText(en.rxReview.continue));
    expect(screen.getByText(en.rxReview.reasonRequired)).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(/Reason for rejection/), { target: { value: '   ' } });
    fireEvent.click(screen.getByText(en.rxReview.continue));
    expect(screen.getByText(en.rxReview.reasonRequired)).toBeInTheDocument();
    expect(put).not.toHaveBeenCalled();
  });

  test('confirm step then sends PUT with status and trimmed reason, refreshes list', async () => {
    await openDetail();
    put.mockResolvedValue({ data: {} });
    fireEvent.click(screen.getByText(en.rxReview.reject));
    fireEvent.change(screen.getByLabelText(/Reason for rejection/), { target: { value: '  Unreadable  ' } });
    fireEvent.click(screen.getByText(en.rxReview.continue));
    expect(put).not.toHaveBeenCalled();
    expect(screen.getByText(en.rxReview.confirmTitle)).toBeInTheDocument();
    fireEvent.click(screen.getByText(en.rxReview.confirmAction));
    await waitFor(() => expect(put).toHaveBeenCalledWith('/prescriptions/rx1/status', { status: 'REJECTED', rejectionReason: 'Unreadable' }));
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith(en.rxReview.success));
    expect(get.mock.calls.length).toBeGreaterThanOrEqual(2);
  });

  test('caps the reason at 500 characters', async () => {
    await openDetail();
    fireEvent.click(screen.getByText(en.rxReview.reject));
    expect(screen.getByLabelText(/Reason for rejection/)).toHaveAttribute('maxlength', '500');
  });

  test('403 shows a calm message and stays on the form', async () => {
    await openDetail();
    put.mockRejectedValue(axErr(403, 'You do not have access to this prescription'));
    fireEvent.click(screen.getByText(en.rxReview.reject));
    fireEvent.change(screen.getByLabelText(/Reason for rejection/), { target: { value: 'No' } });
    fireEvent.click(screen.getByText(en.rxReview.continue));
    fireEvent.click(screen.getByText(en.rxReview.confirmAction));
    expect(await screen.findByText(en.rxReview.forbidden)).toBeInTheDocument();
    expect(toast.success).not.toHaveBeenCalled();
  });

  test('network error shows a retryable message', async () => {
    await openDetail();
    put.mockRejectedValue(axErr());
    fireEvent.click(screen.getByText(en.rxReview.reject));
    fireEvent.change(screen.getByLabelText(/Reason for rejection/), { target: { value: 'No' } });
    fireEvent.click(screen.getByText(en.rxReview.continue));
    fireEvent.click(screen.getByText(en.rxReview.confirmAction));
    expect(await screen.findByText(en.rxReview.network)).toBeInTheDocument();
  });

  test('rejected prescription shows status and reason, and no reject button', async () => {
    await openDetail({ ...base, status: 'REJECTED', rejectionReason: 'Image unreadable', reviewedAt: '2026-12-02T10:00:00Z' });
    expect(screen.getByText('REJECTED')).toBeInTheDocument();
    expect(screen.getByTestId('rejection-banner')).toHaveTextContent('Image unreadable');
    expect(screen.queryByText(en.rxReview.reject)).not.toBeInTheDocument();
  });

  test('AI line hidden when aiProcessingStatus is null, shown when set', async () => {
    await openDetail();
    expect(screen.queryByText(/AI:/)).not.toBeInTheDocument();
  });

  test('AI line shown when present', async () => {
    await openDetail({ ...base, aiProcessingStatus: 'COMPLETED' });
    expect(screen.getByText('AI: COMPLETED')).toBeInTheDocument();
  });
});
