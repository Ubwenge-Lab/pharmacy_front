import { readPageInfo, fetchPage, fetchAllPages, countLabel } from '@/lib/paging';

const rows = (from: number, n: number) => Array.from({ length: n }, (_, i) => ({ id: `n${from + i}`, isRead: false }));
const reply = (data: unknown, headers: Record<string, string> = {}) => ({ data, headers });

describe('readPageInfo', () => {
  test('reads plain lower-case headers', () => {
    expect(readPageInfo({ 'x-total-count': '250', 'x-next-cursor': 'abc' })).toEqual({ total: 250, nextCursor: 'abc' });
  });
  test('is case-insensitive and understands an AxiosHeaders-like get()', () => {
    expect(readPageInfo({ 'X-Total-Count': '7' })).toEqual({ total: 7, nextCursor: null });
    const h = { get: (k: string) => ({ 'x-total-count': '3', 'x-next-cursor': 'c' } as Record<string, string>)[k.toLowerCase()] };
    expect(readPageInfo(h)).toEqual({ total: 3, nextCursor: 'c' });
  });
  test('missing or junk headers give nulls', () => {
    expect(readPageInfo({})).toEqual({ total: null, nextCursor: null });
    expect(readPageInfo(undefined)).toEqual({ total: null, nextCursor: null });
    expect(readPageInfo({ 'x-total-count': 'abc' }).total).toBeNull();
  });
});

describe('fetchPage', () => {
  test('passes limit and cursor as query params and unwraps a plain array', async () => {
    const get = jest.fn().mockResolvedValue(reply(rows(0, 2), { 'x-total-count': '2' }));
    const page = await fetchPage(get ? { get } : ({} as never), '/notifications?userType=patient', { limit: 200, cursor: 'k' });
    expect(get).toHaveBeenCalledWith('/notifications?userType=patient', { params: { limit: 200, cursor: 'k' } });
    expect(page.items).toHaveLength(2);
    expect(page.total).toBe(2);
    expect(page.nextCursor).toBeNull();
  });
  test('also unwraps {data: []} and tolerates garbage', async () => {
    expect((await fetchPage({ get: jest.fn().mockResolvedValue(reply({ data: rows(0, 1) })) }, '/x')).items).toHaveLength(1);
    expect((await fetchPage({ get: jest.fn().mockResolvedValue(reply('nope')) }, '/x')).items).toEqual([]);
  });
});

describe('fetchAllPages', () => {
  test('follows X-Next-Cursor until the last page and reports X-Total-Count', async () => {
    const get = jest
      .fn()
      .mockResolvedValueOnce(reply(rows(0, 200), { 'x-total-count': '450', 'x-next-cursor': 'c1' }))
      .mockResolvedValueOnce(reply(rows(200, 200), { 'x-total-count': '450', 'x-next-cursor': 'c2' }))
      .mockResolvedValueOnce(reply(rows(400, 50), { 'x-total-count': '450' }));
    const all = await fetchAllPages({ get }, '/orders/my-orders');
    expect(all.items).toHaveLength(450);
    expect(all.total).toBe(450);
    expect(all.hasMore).toBe(false);
    expect(get.mock.calls[1][1]).toEqual({ params: { limit: 200, cursor: 'c1' } });
    expect(get.mock.calls[2][1]).toEqual({ params: { limit: 200, cursor: 'c2' } });
  });
  test('stops at maxPages and says rows remain, with the server total', async () => {
    const get = jest.fn().mockImplementation(async (_u: string, cfg: { params: { cursor?: string } }) =>
      reply(rows(0, 200), { 'x-total-count': '5000', 'x-next-cursor': `after-${cfg.params.cursor ?? 'first'}` }));
    const all = await fetchAllPages({ get }, '/x', { maxPages: 2 });
    expect(get).toHaveBeenCalledTimes(2);
    expect(all.items).toHaveLength(400);
    expect(all.total).toBe(5000);
    expect(all.hasMore).toBe(true);
  });
  test('without headers (old back-end) it is a single page with total = rows', async () => {
    const get = jest.fn().mockResolvedValue(reply(rows(0, 30)));
    const all = await fetchAllPages({ get }, '/x');
    expect(get).toHaveBeenCalledTimes(1);
    expect(all).toMatchObject({ total: 30, hasMore: false });
  });
  test('a failing later page keeps what was loaded; a failing first page throws', async () => {
    const get = jest.fn().mockResolvedValueOnce(reply(rows(0, 200), { 'x-next-cursor': 'c1' })).mockRejectedValueOnce(new Error('boom'));
    const all = await fetchAllPages({ get }, '/x');
    expect(all.items).toHaveLength(200);
    await expect(fetchAllPages({ get: jest.fn().mockRejectedValue(new Error('down')) }, '/x')).rejects.toThrow('down');
  });
  test('a cursor that does not advance cannot loop forever', async () => {
    const get = jest.fn().mockResolvedValue(reply(rows(0, 5), { 'x-next-cursor': 'same' }));
    const all = await fetchAllPages({ get }, '/x', { maxPages: 50 });
    expect(get.mock.calls.length).toBeLessThanOrEqual(3);
    expect(all.items.length).toBeLessThanOrEqual(15);
  });
});

test('countLabel', () => {
  expect(countLabel(12, false)).toBe('12');
  expect(countLabel(12, true)).toBe('12+');
});

describe('fetchAllPages with params and signal', () => {
  test('forwards extra params and the abort signal on every page', async () => {
    const get = jest
      .fn()
      .mockResolvedValueOnce(reply(rows(0, 2), { 'x-total-count': '3', 'x-next-cursor': 'k1' }))
      .mockResolvedValueOnce(reply(rows(2, 1), { 'x-total-count': '3' }));
    const ctl = new AbortController();
    const all = await fetchAllPages({ get } as never, '/prescriptions/branch', { params: { status: 'PENDING' }, signal: ctl.signal });
    expect(all.items).toHaveLength(3);
    expect(get.mock.calls[0]).toEqual(['/prescriptions/branch', { params: { status: 'PENDING', limit: 200 }, signal: ctl.signal }]);
    expect(get.mock.calls[1][1]).toMatchObject({ params: { status: 'PENDING', limit: 200, cursor: 'k1' }, signal: ctl.signal });
  });
});
