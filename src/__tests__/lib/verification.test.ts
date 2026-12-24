import api from '@/lib/api';
import {
  acceptDocument,
  approveSubject,
  errorKey,
  fetchQueue,
  formatBytes,
  openDocument,
  rejectDocument,
  rejectSubject,
  uploadDocument,
  validateFile,
} from '@/lib/verification';

jest.mock('@/lib/api', () => ({
  __esModule: true,
  default: { get: jest.fn(), post: jest.fn(), delete: jest.fn() },
}));

const file = (name: string, size: number, type: string) => ({ name, size, type }) as File;

beforeEach(() => jest.clearAllMocks());

describe('validateFile', () => {
  it('accepts PDF, JPEG, PNG and WebP', () => {
    for (const [n, t] of [['a.pdf', 'application/pdf'], ['a.jpg', 'image/jpeg'], ['a.png', 'image/png'], ['a.webp', 'image/webp']]) {
      expect(validateFile(file(n, 100, t))).toBeNull();
    }
  });
  it('falls back to the extension when the browser gives no type', () => {
    expect(validateFile(file('scan.PDF', 100, ''))).toBeNull();
  });
  it('rejects other types', () => {
    expect(validateFile(file('a.docx', 100, 'application/msword'))).toBe('type');
    expect(validateFile(file('a.gif', 100, 'image/gif'))).toBe('type');
  });
  it('rejects empty and too-large files using the checklist limit', () => {
    expect(validateFile(file('a.pdf', 0, 'application/pdf'))).toBe('empty');
    expect(validateFile(file('a.pdf', 1001, 'application/pdf'), { maxFileBytes: 1000 })).toBe('size');
    expect(validateFile(file('a.pdf', 1000, 'application/pdf'), { maxFileBytes: 1000 })).toBeNull();
  });
});

describe('errorKey', () => {
  it.each([
    [400, 'badFile'],
    [409, 'accepted'],
    [413, 'tooLarge'],
    [503, 'unavailable'],
    [429, 'busy'],
    [403, 'forbidden'],
    [404, 'notFound'],
    [500, 'generic'],
  ])('maps %i to %s', (status, key) => {
    expect(errorKey({ response: { status } })).toBe(key);
  });
  it('maps a dropped connection to network', () => {
    expect(errorKey({ code: 'ERR_NETWORK' })).toBe('network');
  });
});

it('formats sizes', () => {
  expect(formatBytes(2048)).toBe('2 KB');
  expect(formatBytes(5 * 1024 * 1024)).toBe('5.0 MB');
});

describe('API calls', () => {
  it('uploads multipart to the subject documents route and reports progress', async () => {
    (api.post as jest.Mock).mockImplementation(async (_u, _b, cfg) => {
      cfg.onUploadProgress({ loaded: 50, total: 100 });
      return { data: { id: 'x' } };
    });
    const seen: number[] = [];
    const f = new File(['hello'], 'lic.pdf', { type: 'application/pdf' });
    await uploadDocument({ subjectType: 'BRANCH', subjectId: 'b1' }, { file: f, docType: 'SECTOR_LICENCE', issuer: ' FDA ', referenceNumber: '', expiresAt: '2030-01-01T23:59:59.000Z' }, (p) => seen.push(p));
    const [url, body, cfg] = (api.post as jest.Mock).mock.calls[0];
    expect(url).toBe('/verification/BRANCH/b1/documents');
    expect(body).toBeInstanceOf(FormData);
    expect(body.get('docType')).toBe('SECTOR_LICENCE');
    expect(body.get('issuer')).toBe('FDA');
    expect(body.has('referenceNumber')).toBe(false);
    expect(body.get('expiresAt')).toBe('2030-01-01T23:59:59.000Z');
    expect((body.get('file') as File).name).toBe('lic.pdf');
    expect(cfg.headers['Content-Type']).toBe('multipart/form-data');
    expect(seen).toEqual([50]);
  });

  it('asks the queue for the filters and cursor and reads the headers', async () => {
    (api.get as jest.Mock).mockResolvedValue({ data: [{ id: 'a' }], headers: { 'x-total-count': '42', 'x-next-cursor': 'c2' } });
    const page = await fetchQueue({ status: 'PENDING_REVIEW', subjectType: 'HOSPITAL', cursor: 'c1' });
    expect(api.get).toHaveBeenCalledWith('/super-admin/verification/documents', {
      params: { status: 'PENDING_REVIEW', subjectType: 'HOSPITAL', limit: 50, cursor: 'c1' },
    });
    expect(page).toMatchObject({ total: 42, nextCursor: 'c2' });
    expect(page.items).toHaveLength(1);
  });

  it('review calls hit the documented endpoints with trimmed bodies', async () => {
    (api.post as jest.Mock).mockResolvedValue({ data: {} });
    await acceptDocument('d1', { expiresAt: '2030-01-01T23:59:59.000Z', issuer: ' ', referenceNumber: ' R1 ' });
    expect(api.post).toHaveBeenLastCalledWith('/super-admin/verification/documents/d1/accept', {
      expiresAt: '2030-01-01T23:59:59.000Z',
      referenceNumber: 'R1',
    });
    await rejectDocument('d1', '  blurry ');
    expect(api.post).toHaveBeenLastCalledWith('/super-admin/verification/documents/d1/reject', { reason: 'blurry' });
    await approveSubject('PHARMACY', 'p1', '');
    expect(api.post).toHaveBeenLastCalledWith('/super-admin/verification/subjects/PHARMACY/p1/approve', {});
    await approveSubject('PHARMACY', 'p1', ' ok ');
    expect(api.post).toHaveBeenLastCalledWith('/super-admin/verification/subjects/PHARMACY/p1/approve', { note: 'ok' });
    await rejectSubject('BRANCH', 'b1', 'no licence');
    expect(api.post).toHaveBeenLastCalledWith('/super-admin/verification/subjects/BRANCH/b1/reject', { reason: 'no licence' });
  });

  it('opens the short-lived URL in a tab and never returns or logs it', async () => {
    const tab = { opener: {}, location: { href: '' }, close: jest.fn() };
    const spy = jest.spyOn(window, 'open').mockReturnValue(tab as unknown as Window);
    const log = jest.spyOn(console, 'log').mockImplementation(() => {});
    (api.post as jest.Mock).mockResolvedValue({ data: { url: 'https://files.example/secret?sig=abc', expiresAt: 'x', contentType: 'application/pdf' } });
    const result = await openDocument('d9');
    expect(api.post).toHaveBeenCalledWith('/super-admin/verification/documents/d9/open');
    expect(result).toBe(true);
    expect(tab.location.href).toBe('https://files.example/secret?sig=abc');
    expect(tab.opener).toBeNull();
    expect(log).not.toHaveBeenCalled();
    spy.mockRestore();
    log.mockRestore();
  });

  it('closes the blank tab when opening fails', async () => {
    const tab = { opener: {}, location: { href: '' }, close: jest.fn() };
    const spy = jest.spyOn(window, 'open').mockReturnValue(tab as unknown as Window);
    (api.post as jest.Mock).mockRejectedValue(new Error('503'));
    await expect(openDocument('d9')).rejects.toThrow();
    expect(tab.close).toHaveBeenCalled();
    spy.mockRestore();
  });
});
