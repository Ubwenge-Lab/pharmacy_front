import React from 'react';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import api from '@/lib/api';
import SubjectReview from '@/components/verification/SubjectReview';
import { checklist, doc, httpError, initI18n, slot } from './testkit';
import type { SubjectDetail } from '@/lib/verification';

jest.mock('@/lib/api', () => ({ __esModule: true, default: { get: jest.fn(), post: jest.fn() } }));
const mockNotify = { ok: jest.fn(), err: jest.fn() };
jest.mock('@/lib/notify', () => ({
  notifySuccess: (...a: unknown[]) => mockNotify.ok(...a),
  notifyError: (...a: unknown[]) => mockNotify.err(...a),
}));

beforeAll(initI18n);
beforeEach(() => jest.clearAllMocks());

const detail = (): SubjectDetail => ({
  ...checklist({ verificationStatus: 'PENDING_REVIEW' }),
  documents: [
    { ...doc({ id: 'dA', status: 'PENDING_REVIEW' }), subjectType: 'PHARMACY', subjectId: 'ph1', subjectName: 'Kigali Care Pharmacy' },
    { ...doc({ id: 'dB', docType: 'OWNER_ID_OR_PASSPORT', status: 'ACCEPTED' }), subjectType: 'PHARMACY', subjectId: 'ph1', subjectName: 'Kigali Care Pharmacy' },
  ],
});
const item = (id: string) => document.querySelector(`[data-doc-id="${id}"]`) as HTMLElement;

async function setup() {
  (api.get as jest.Mock).mockResolvedValue({ data: detail() });
  (api.post as jest.Mock).mockResolvedValue({ data: {} });
  render(<SubjectReview type="PHARMACY" id="ph1" />);
  await screen.findByText('Kigali Care Pharmacy');
}

describe('subject review', () => {
  it('loads the subject from the super-admin endpoint and offers review only on pending documents', async () => {
    await setup();
    expect(api.get).toHaveBeenCalledWith('/super-admin/verification/subjects/PHARMACY/ph1');
    expect(within(item('dA')).getByRole('button', { name: 'Accept' })).toBeInTheDocument();
    expect(within(item('dB')).queryByRole('button', { name: 'Accept' })).toBeNull();
    expect(within(item('dB')).getByRole('button', { name: 'Open' })).toBeInTheDocument();
  });

  it('decision panel summarises review progress and approving shows a quiet confirmation', async () => {
    await setup();
    const panel = screen.getByRole('complementary');
    expect(within(panel).getByText('1 / 2')).toBeInTheDocument();
    expect(within(panel).getByRole('progressbar')).toHaveAttribute('aria-valuenow', '1');
    fireEvent.click(within(panel).getByRole('button', { name: 'Approve account' }));
    const dlg = await screen.findByRole('dialog');
    fireEvent.click(within(dlg).getByRole('button', { name: 'Approve account' }));
    await waitFor(() => expect(within(screen.getByRole('complementary')).getByRole('status')).toHaveTextContent('Account approved.'));
  });

  it('Open asks for a short-lived URL and shows it in a new tab without rendering it', async () => {
    const tab = { opener: {}, location: { href: '' }, close: jest.fn() };
    jest.spyOn(window, 'open').mockReturnValue(tab as unknown as Window);
    await setup();
    (api.post as jest.Mock).mockResolvedValue({ data: { url: 'https://files.example/x?sig=SECRET', expiresAt: 'e', contentType: 'application/pdf' } });
    fireEvent.click(within(item('dA')).getByRole('button', { name: 'Open' }));
    await waitFor(() => expect(api.post).toHaveBeenCalledWith('/super-admin/verification/documents/dA/open'));
    await waitFor(() => expect(tab.location.href).toContain('sig=SECRET'));
    expect(document.body.innerHTML).not.toContain('SECRET');
    (window.open as jest.Mock).mockRestore();
  });

  it('accept confirms in a dialog, sends the details, then refetches', async () => {
    await setup();
    fireEvent.click(within(item('dA')).getByRole('button', { name: 'Accept' }));
    const dlg = await screen.findByRole('dialog');
    expect(api.post).not.toHaveBeenCalled();
    fireEvent.change(within(dlg).getByLabelText('Reference number'), { target: { value: 'FDA-9' } });
    fireEvent.change(within(dlg).getByLabelText('Expiry date (if printed on it)'), { target: { value: '2031-02-03' } });
    fireEvent.click(within(dlg).getByRole('button', { name: 'Accept' }));
    await waitFor(() =>
      expect(api.post).toHaveBeenCalledWith('/super-admin/verification/documents/dA/accept', {
        referenceNumber: 'FDA-9',
        expiresAt: '2031-02-03T23:59:59.000Z',
      }),
    );
    await waitFor(() => expect((api.get as jest.Mock).mock.calls.length).toBe(2));
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('reject needs a reason (max 500) before it can be sent', async () => {
    await setup();
    fireEvent.click(within(item('dA')).getByRole('button', { name: 'Reject' }));
    const dlg = await screen.findByRole('dialog');
    const send = within(dlg).getByRole('button', { name: 'Reject' });
    expect(send).toBeDisabled();
    const box = within(dlg).getByLabelText(/Reason/);
    expect(box).toHaveAttribute('maxlength', '500');
    fireEvent.change(box, { target: { value: '   ' } });
    expect(send).toBeDisabled();
    fireEvent.change(box, { target: { value: 'Scan is blurry' } });
    expect(send).toBeEnabled();
    fireEvent.click(send);
    await waitFor(() => expect(api.post).toHaveBeenCalledWith('/super-admin/verification/documents/dA/reject', { reason: 'Scan is blurry' }));
    await waitFor(() => expect((api.get as jest.Mock).mock.calls.length).toBe(2));
  });

  it('approve and reject the account call the subject endpoints', async () => {
    await setup();
    fireEvent.click(screen.getByRole('button', { name: 'Approve account' }));
    let dlg = await screen.findByRole('dialog');
    fireEvent.change(within(dlg).getByLabelText('Internal note (optional)'), { target: { value: 'checked in person' } });
    fireEvent.click(within(dlg).getByRole('button', { name: 'Approve account' }));
    await waitFor(() => expect(api.post).toHaveBeenCalledWith('/super-admin/verification/subjects/PHARMACY/ph1/approve', { note: 'checked in person' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());

    fireEvent.click(screen.getByRole('button', { name: 'Reject account' }));
    dlg = await screen.findByRole('dialog');
    fireEvent.change(within(dlg).getByLabelText(/Reason/), { target: { value: 'Licence missing' } });
    fireEvent.click(within(dlg).getByRole('button', { name: 'Reject' }));
    await waitFor(() => expect(api.post).toHaveBeenCalledWith('/super-admin/verification/subjects/PHARMACY/ph1/reject', { reason: 'Licence missing' }));
  });

  it('surfaces a refused action through the error toast', async () => {
    await setup();
    (api.post as jest.Mock).mockRejectedValue(httpError(409, 'verification documents are not complete'));
    fireEvent.click(screen.getByRole('button', { name: 'Approve account' }));
    fireEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Approve account' }));
    await waitFor(() => expect(mockNotify.err).toHaveBeenCalled());
  });

  it('Escape closes the dialog without calling the API (keyboard access)', async () => {
    await setup();
    fireEvent.click(screen.getByRole('button', { name: 'Approve account' }));
    await screen.findByRole('dialog');
    fireEvent.keyDown(document, { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(api.post).not.toHaveBeenCalled();
  });
});
