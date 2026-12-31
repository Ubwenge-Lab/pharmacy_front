import React from 'react';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';

jest.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string, v?: string | Record<string, unknown>) => (typeof v === 'string' ? v : key) }),
}));
const mockGet = jest.fn();
const mockPost = jest.fn();
const mockDelete = jest.fn();
jest.mock('@/lib/api', () => ({
  __esModule: true,
  default: {
    get: (...a: unknown[]) => mockGet(...a),
    post: (...a: unknown[]) => mockPost(...a),
    delete: (...a: unknown[]) => mockDelete(...a),
    patch: jest.fn(),
  },
  unwrapData: (d: unknown) => (Array.isArray(d) ? d : (d as { data?: unknown[] })?.data ?? []),
}));
const mockToastError = jest.fn();
jest.mock('react-hot-toast', () => ({ __esModule: true, default: Object.assign(jest.fn(), { success: jest.fn(), error: (...a: unknown[]) => mockToastError(...a) }) }));
jest.mock('next/link', () => ({ __esModule: true, default: ({ children, href }: { children: React.ReactNode; href: string }) => <a href={href}>{children}</a> }));
jest.mock('@/context/CartContext', () => ({
  useCart: () => ({
    items: [{ medicationId: 'm1', name: 'Amoxicillin', price: 900, quantity: 1, requiresPrescription: true }],
    getTotal: () => 900, clearCart: jest.fn(), pharmacyId: 'p1', branchId: 'b1',
  }),
}));
jest.mock('@/lib/deliveryQuote', () => ({ fetchDeliveryFee: () => Promise.resolve(1000) }));

import { uploadFile, normaliseUpload, refreshPreview, discardUpload, previewExpired, UploadUnavailableError } from '@/lib/uploads';
import { UploadPreview } from '@/components/shared/UploadPreview';
import CheckoutPage from '@/app/patient/checkout/page';

const REF = 'evzdoc:v1:sig:prescription/2026/12/abc.pdf';
const objectShape = {
  url: REF, ref: REF, storage: 'object', storageKey: 'prescription/2026/12/abc.pdf', contentType: 'image/png', size: 10,
  previewUrl: 'https://acct.r2.cloudflarestorage.com/x?sig=1', previewExpiresAt: '2099-01-01T00:00:00.000Z',
  fileName: 'rx.png', fileType: 'image/png', sizeKb: 1,
};
const inlineShape = { url: 'data:image/png;base64,AAAA', storage: 'inline', fileName: 'rx.png', fileType: 'image/png', sizeKb: 1 };
const png = () => new File(['x'], 'rx.png', { type: 'image/png' });

beforeEach(() => { jest.clearAllMocks(); });

describe('normaliseUpload', () => {
  test('object shape: attaches the reference, previews with previewUrl', () => {
    const u = normaliseUpload(objectShape);
    expect(u.ref).toBe(REF);
    expect(u.previewUrl).toBe(objectShape.previewUrl);
    expect(u.storage).toBe('object');
  });
  test('inline shape: url is both the value and the preview', () => {
    const u = normaliseUpload(inlineShape);
    expect(u.ref).toBe(inlineShape.url);
    expect(u.previewUrl).toBe(inlineShape.url);
    expect(u.storage).toBe('inline');
    expect(u.previewExpiresAt).toBeNull();
  });
  test('reads a { data } wrapper and a ref without url', () => {
    expect(normaliseUpload({ data: { ref: REF } }).ref).toBe(REF);
  });
  test('rejects a reply with no address', () => {
    expect(() => normaliseUpload({})).toThrow();
  });
  test('expiry', () => {
    expect(previewExpired({ previewExpiresAt: '2000-01-01T00:00:00Z' })).toBe(true);
    expect(previewExpired({ previewExpiresAt: '2099-01-01T00:00:00Z' })).toBe(false);
    expect(previewExpired({ previewExpiresAt: null })).toBe(false);
  });
});

describe('upload client', () => {
  test('503 becomes UploadUnavailableError', async () => {
    mockPost.mockRejectedValueOnce({ response: { status: 503 } });
    await expect(uploadFile('prescription', png())).rejects.toBeInstanceOf(UploadUnavailableError);
  });
  test('refreshPreview calls /upload/preview with the reference', async () => {
    mockGet.mockResolvedValueOnce({ data: { previewUrl: 'https://new', previewExpiresAt: 'x' } });
    await expect(refreshPreview(REF)).resolves.toEqual({ previewUrl: 'https://new', previewExpiresAt: 'x' });
    expect(mockGet).toHaveBeenCalledWith('/upload/preview', { params: { ref: REF } });
  });
  test('refreshPreview leaves a data URI alone', async () => {
    await expect(refreshPreview('data:image/png;base64,AA')).resolves.toMatchObject({ previewUrl: 'data:image/png;base64,AA' });
    expect(mockGet).not.toHaveBeenCalled();
  });
  test('discard sends the reference, skips data URIs, never throws', async () => {
    mockDelete.mockRejectedValueOnce(new Error('400'));
    await expect(discardUpload(REF)).resolves.toBeUndefined();
    expect(mockDelete).toHaveBeenCalledWith('/upload/file', { data: { fileUrl: REF } });
    mockDelete.mockClear();
    await discardUpload('data:image/png;base64,AA');
    expect(mockDelete).not.toHaveBeenCalled();
  });
});

describe('UploadPreview', () => {
  test('shows previewUrl, then fetches a new one when the image fails to load', async () => {
    mockGet.mockResolvedValueOnce({ data: { previewUrl: 'https://acct.r2.cloudflarestorage.com/x?sig=2' } });
    render(<UploadPreview upload={normaliseUpload(objectShape)} />);
    const img = screen.getByRole('img') as HTMLImageElement;
    expect(img.src).toContain('sig=1');
    fireEvent.error(img);
    await waitFor(() => expect((screen.getByRole('img') as HTMLImageElement).src).toContain('sig=2'));
    expect(mockGet).toHaveBeenCalledTimes(1);
  });
  test('a second failure shows a calm note, not a loop', async () => {
    mockGet.mockResolvedValueOnce({ data: { previewUrl: 'https://acct.r2.cloudflarestorage.com/x?sig=2' } });
    render(<UploadPreview upload={normaliseUpload(objectShape)} />);
    fireEvent.error(screen.getByRole('img'));
    await waitFor(() => expect((screen.getByRole('img') as HTMLImageElement).src).toContain('sig=2'));
    fireEvent.error(screen.getByRole('img'));
    expect(await screen.findByRole('status')).toBeInTheDocument();
    expect(mockGet).toHaveBeenCalledTimes(1);
  });
  test('renders an inline data URI as is', () => {
    render(<UploadPreview upload={normaliseUpload(inlineShape)} />);
    expect((screen.getByRole('img') as HTMLImageElement).src).toBe(inlineShape.url);
  });
});

describe('patient checkout prescription upload', () => {
  const pick = async () => {
    render(<CheckoutPage />);
    const input = document.querySelector('input[type="file"]') as HTMLInputElement;
    await act(async () => { fireEvent.change(input, { target: { files: [png()] } }); });
    fireEvent.click(screen.getByRole('button', { name: /upload prescription/i }));
  };

  test.each([
    ['object', objectShape, REF],
    ['inline', inlineShape, inlineShape.url],
  ])('%s shape: saves the prescription with ref ?? url', async (_n, shape, expected) => {
    mockPost.mockImplementation((url: string) =>
      url === '/upload/prescription' ? Promise.resolve({ data: shape }) : Promise.resolve({ data: { id: 'rx1' } }));
    await pick();
    await waitFor(() => expect(mockPost).toHaveBeenCalledWith('/prescriptions', expect.objectContaining({ fileUrl: expected })));
    const body = mockPost.mock.calls.find((c) => c[0] === '/prescriptions')![1];
    expect(JSON.stringify(body)).not.toContain('r2.cloudflarestorage');
    expect(await screen.findByText('Prescription uploaded', { selector: 'p' })).toBeInTheDocument();
  });

  test('503: friendly retry message, nothing saved', async () => {
    mockPost.mockRejectedValue({ response: { status: 503 } });
    await pick();
    await waitFor(() => expect(mockToastError).toHaveBeenCalled());
    expect(mockToastError.mock.calls[0][0]).toMatch(/not available right now/i);
    expect(mockPost).not.toHaveBeenCalledWith('/prescriptions', expect.anything());
  });

  test('record not created: the upload is discarded', async () => {
    mockDelete.mockResolvedValue({});
    mockPost.mockImplementation((url: string) =>
      url === '/upload/prescription' ? Promise.resolve({ data: objectShape }) : Promise.reject(new Error('boom')));
    await pick();
    await waitFor(() => expect(mockDelete).toHaveBeenCalledWith('/upload/file', { data: { fileUrl: REF } }));
  });
});
