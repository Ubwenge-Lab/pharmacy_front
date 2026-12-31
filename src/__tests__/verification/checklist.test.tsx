import React from 'react';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import api from '@/lib/api';
import VerificationChecklist from '@/components/verification/VerificationChecklist';
import { checklist, doc, httpError, initI18n, slot } from './testkit';

jest.mock('@/lib/api', () => ({
  __esModule: true,
  default: { get: jest.fn(), post: jest.fn(), delete: jest.fn() },
}));
const mockNotify = { ok: jest.fn(), err: jest.fn() };
jest.mock('@/lib/notify', () => ({
  notifySuccess: (...a: unknown[]) => mockNotify.ok(...a),
  notifyError: (...a: unknown[]) => mockNotify.err(...a),
}));

beforeAll(initI18n);
beforeEach(() => jest.clearAllMocks());

const card = (type: string) => document.querySelector(`[data-doc-type="${type}"]`) as HTMLElement;
const pdf = (name = 'licence.pdf', size = 1000) => {
  const f = new File(['x'], name, { type: 'application/pdf' });
  Object.defineProperty(f, 'size', { value: size });
  return f;
};
const choose = (type: string, f: File) => {
  const input = within(card(type)).getByTestId('file-input');
  fireEvent.change(input, { target: { files: [f] } });
};

describe('checklist rendering', () => {
  it.each([
    ['UNVERIFIED', 'Not verified'],
    ['PENDING_REVIEW', 'In review'],
    ['VERIFIED', 'Verified'],
    ['REJECTED', 'Rejected'],
    ['EXPIRED', 'Expired'],
  ] as const)('shows the %s chip', async (status, label) => {
    (api.get as jest.Mock).mockResolvedValue({ data: [checklist({ verificationStatus: status })] });
    render(<VerificationChecklist />);
    await screen.findByText('Kigali Care Pharmacy');
    expect(document.querySelector(`section [data-status="${status}"]`)).toHaveTextContent(label);
    expect(api.get).toHaveBeenCalledWith('/verification/me', expect.anything());
  });

  it('shows every slot with its required/optional badge and plain-language help', async () => {
    (api.get as jest.Mock).mockResolvedValue({ data: [checklist()] });
    render(<VerificationChecklist />);
    await screen.findByText('Kigali Care Pharmacy');
    expect(within(card('SECTOR_LICENCE')).getByText('Required')).toBeInTheDocument();
    expect(within(card('NCSA_DATA_PROTECTION_CERT')).getByText('Optional')).toBeInTheDocument();
    expect(within(card('RDB_FULL_REGISTRATION')).getByText(/proves your business exists/)).toBeInTheDocument();
    expect(card('OTHER')).toBeInTheDocument();
  });

  it('shows issuer, reference, expiry and the rejection reason, and never a file URL', async () => {
    (api.get as jest.Mock).mockResolvedValue({
      data: [
        checklist({
          verificationStatus: 'REJECTED',
          slots: [
            slot('SECTOR_LICENCE', true, doc({ status: 'REJECTED', issuer: 'Rwanda FDA', referenceNumber: 'FDA-123', expiresAt: '2030-05-01T00:00:00.000Z', rejectionReason: 'The scan is blurry' })),
            slot('OWNER_ID_OR_PASSPORT', true, doc({ id: 'd2', docType: 'OWNER_ID_OR_PASSPORT', status: 'ACCEPTED' })),
          ],
        }),
      ],
    });
    render(<VerificationChecklist />);
    const c = await waitFor(() => {
      const el = card('SECTOR_LICENCE');
      expect(el).toBeTruthy();
      return el;
    });
    expect(within(c).getByText('Rwanda FDA')).toBeInTheDocument();
    expect(within(c).getByText('FDA-123')).toBeInTheDocument();
    expect(within(c).getByText(/blurry/)).toBeInTheDocument();
    expect(within(c).getByRole('button', { name: 'Replace' })).toBeInTheDocument();
    expect(within(c).getByRole('button', { name: 'Remove' })).toBeInTheDocument();
    // an accepted document cannot be replaced or removed
    const accepted = card('OWNER_ID_OR_PASSPORT');
    expect(within(accepted).queryByRole('button', { name: 'Replace' })).toBeNull();
    expect(within(accepted).queryByRole('button', { name: 'Remove' })).toBeNull();
    expect(document.querySelector('a[href], iframe, embed, object')).toBeNull();
  });

  it('tells branch managers the other documents are covered by the pharmacy', async () => {
    (api.get as jest.Mock).mockResolvedValue({ data: [checklist({ subjectType: 'BRANCH', inheritsFromPharmacy: true, slots: [slot('SECTOR_LICENCE', true)] })] });
    render(<VerificationChecklist />);
    expect(await screen.findByText(/covered by your pharmacy/)).toBeInTheDocument();
  });

  it('shows the unavailable message and no upload buttons when storage is off', async () => {
    (api.get as jest.Mock).mockResolvedValue({ data: [checklist({ storageConfigured: false })] });
    render(<VerificationChecklist />);
    await screen.findByText('Kigali Care Pharmacy');
    expect(screen.getAllByText('Document uploads are not available right now. Please try again later.').length).toBeGreaterThan(0);
    expect(screen.queryByRole('button', { name: 'Upload' })).toBeNull();
  });

  it('offers a retry when the checklist cannot be loaded', async () => {
    (api.get as jest.Mock).mockRejectedValueOnce(httpError(500)).mockResolvedValueOnce({ data: [checklist()] });
    render(<VerificationChecklist />);
    fireEvent.click(await screen.findByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('Kigali Care Pharmacy')).toBeInTheDocument();
  });
});

describe('upload', () => {
  const setup = async () => {
    (api.get as jest.Mock).mockResolvedValue({ data: [checklist()] });
    render(<VerificationChecklist />);
    await screen.findByText('Kigali Care Pharmacy');
  };

  it('blocks a wrong file type before any request', async () => {
    await setup();
    const input = within(card('SECTOR_LICENCE')).getByTestId('file-input');
    fireEvent.change(input, { target: { files: [new File(['x'], 'notes.docx', { type: 'application/msword' })] } });
    expect(await screen.findByRole('alert')).toHaveTextContent('Use a PDF, JPEG, PNG or WebP file.');
    expect(api.post).not.toHaveBeenCalled();
  });

  it('blocks a file over the checklist limit and names the limit', async () => {
    await setup();
    choose('SECTOR_LICENCE', pdf('big.pdf', 6 * 1024 * 1024));
    expect(await screen.findByRole('alert')).toHaveTextContent('The limit is 5 MB.');
    expect(api.post).not.toHaveBeenCalled();
  });

  it('accepts a dropped file and sends it with the optional fields, then reloads', async () => {
    await setup();
    const zone = within(card('SECTOR_LICENCE')).getByTestId('dropzone');
    fireEvent.drop(zone, { dataTransfer: { files: [pdf()] } });
    fireEvent.change(screen.getByLabelText('Issued by'), { target: { value: 'Rwanda FDA' } });
    (api.post as jest.Mock).mockResolvedValue({ data: doc() });
    fireEvent.click(screen.getByRole('button', { name: 'Send for review' }));
    await waitFor(() => expect(api.post).toHaveBeenCalled());
    const [url, body] = (api.post as jest.Mock).mock.calls[0];
    expect(url).toBe('/verification/PHARMACY/ph1/documents');
    expect((body as FormData).get('issuer')).toBe('Rwanda FDA');
    await waitFor(() => expect(mockNotify.ok).toHaveBeenCalled());
    // reloaded after success
    await waitFor(() => expect((api.get as jest.Mock).mock.calls.length).toBeGreaterThan(1));
  });

  it('shows progress while sending', async () => {
    await setup();
    choose('SECTOR_LICENCE', pdf());
    let finish: (v: unknown) => void = () => {};
    (api.post as jest.Mock).mockImplementation((_u, _b, cfg) => {
      cfg.onUploadProgress({ loaded: 40, total: 100 });
      return new Promise((r) => (finish = r));
    });
    fireEvent.click(screen.getByRole('button', { name: 'Send for review' }));
    const bar = await screen.findByRole('progressbar', { name: 'Uploading…' });
    expect(bar).toHaveAttribute('aria-valuenow', '40');
    expect(screen.getByText('Uploading… 40%')).toBeInTheDocument();
    finish({ data: doc() });
    await waitFor(() => expect(screen.queryByRole('progressbar', { name: 'Uploading…' })).toBeNull());
  });

  it.each([
    [400, /could not accept that file/],
    [409, /already accepted/],
    [413, /too large\. The limit is 5 MB/],
    [503, /Document uploads are not available right now/],
    [429, /Too many attempts/],
  ])('maps a %i answer to a friendly message', async (status, text) => {
    await setup();
    choose('SECTOR_LICENCE', pdf());
    (api.post as jest.Mock).mockRejectedValue(httpError(status));
    fireEvent.click(screen.getByRole('button', { name: 'Send for review' }));
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(text);
    expect(alert).not.toHaveTextContent('raw server text');
  });

  it('offers a camera input with the capture hint', async () => {
    await setup();
    const cam = within(card('SECTOR_LICENCE')).getByTestId('camera-input');
    expect(cam).toHaveAttribute('accept', 'image/*');
    expect(cam).toHaveAttribute('capture', 'environment');
    expect(within(card('SECTOR_LICENCE')).getByTestId('file-input').getAttribute('accept')).toContain('application/pdf');
  });
});

describe('remove', () => {
  it('confirms, then deletes the document and reloads', async () => {
    (api.get as jest.Mock).mockResolvedValue({ data: [checklist({ slots: [slot('SECTOR_LICENCE', true, doc({ id: 'doc-77' }))] })] });
    (api.delete as jest.Mock).mockResolvedValue({});
    render(<VerificationChecklist />);
    await screen.findByText('Kigali Care Pharmacy');
    fireEvent.click(within(card('SECTOR_LICENCE')).getByRole('button', { name: 'Remove' }));
    expect(await screen.findByRole('dialog')).toHaveTextContent('Remove this document?');
    expect(api.delete).not.toHaveBeenCalled();
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Remove' }));
    await waitFor(() => expect(api.delete).toHaveBeenCalledWith('/verification/PHARMACY/ph1/documents/doc-77'));
    await waitFor(() => expect((api.get as jest.Mock).mock.calls.length).toBeGreaterThan(1));
  });

  it('shows a friendly message when the delete is refused', async () => {
    (api.get as jest.Mock).mockResolvedValue({ data: [checklist({ slots: [slot('SECTOR_LICENCE', true, doc())] })] });
    (api.delete as jest.Mock).mockRejectedValue(httpError(409));
    render(<VerificationChecklist />);
    await screen.findByText('Kigali Care Pharmacy');
    fireEvent.click(within(card('SECTOR_LICENCE')).getByRole('button', { name: 'Remove' }));
    fireEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Remove' }));
    await waitFor(() => expect(mockNotify.err).toHaveBeenCalled());
    expect(mockNotify.err.mock.calls[0][1]).toMatch(/already accepted/);
  });
});
