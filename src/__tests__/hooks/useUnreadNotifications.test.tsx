import { renderHook, waitFor, act } from '@testing-library/react';

const mockGet = jest.fn();
jest.mock('@/lib/api', () => ({ api: { get: (...a: unknown[]) => mockGet(...a) } }));

import { useUnreadNotifications } from '@/hooks/useUnreadNotifications';

const rows = (from: number, n: number, isRead = false) => Array.from({ length: n }, (_, i) => ({ id: `n${from + i}`, isRead }));

beforeEach(() => mockGet.mockReset());

test('counts unread across every page, not just the first 100/200', async () => {
  mockGet
    .mockResolvedValueOnce({ data: rows(0, 200), headers: { 'x-total-count': '250', 'x-next-cursor': 'c1' } })
    .mockResolvedValueOnce({ data: rows(200, 50), headers: { 'x-total-count': '250' } });
  const { result } = renderHook(() => useUnreadNotifications('patient'));
  await waitFor(() => expect(result.current.notifications).toHaveLength(250));
  expect(result.current.unreadCount).toBe(250);
  expect(result.current.unreadCapped).toBe(false);
  expect(mockGet.mock.calls[1][1]).toEqual({ params: { limit: 200, cursor: 'c1' } });
});

test('when pages remain after the cap the count is a lower bound, and loadMore appends', async () => {
  mockGet
    .mockResolvedValueOnce({ data: rows(0, 200), headers: { 'x-total-count': '900', 'x-next-cursor': 'c1' } })
    .mockResolvedValueOnce({ data: rows(200, 200), headers: { 'x-total-count': '900', 'x-next-cursor': 'c2' } })
    .mockResolvedValueOnce({ data: rows(400, 200), headers: { 'x-total-count': '900', 'x-next-cursor': 'c3' } })
    .mockResolvedValueOnce({ data: rows(600, 200, true), headers: { 'x-total-count': '900', 'x-next-cursor': 'c4' } });
  const { result } = renderHook(() => useUnreadNotifications('admin'));
  await waitFor(() => expect(result.current.notifications).toHaveLength(600));
  expect(result.current.unreadCapped).toBe(true);
  expect(result.current.hasMore).toBe(true);
  expect(result.current.total).toBe(900);
  await act(async () => { await result.current.loadMore(); });
  expect(result.current.notifications).toHaveLength(800);
  expect(mockGet.mock.calls[3][1]).toEqual({ params: { limit: 200, cursor: 'c3' } });
  expect(result.current.unreadCount).toBe(600);
});

test('small list: exact count, no cap, no extra request', async () => {
  mockGet.mockResolvedValueOnce({ data: [...rows(0, 3), ...rows(3, 2, true)], headers: { 'x-total-count': '5' } });
  const { result } = renderHook(() => useUnreadNotifications('pharmacy'));
  await waitFor(() => expect(result.current.notifications).toHaveLength(5));
  expect(result.current.unreadCount).toBe(3);
  expect(result.current.unreadCapped).toBe(false);
  expect(mockGet).toHaveBeenCalledTimes(1);
});
