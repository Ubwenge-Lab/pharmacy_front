import React from 'react';
import axios, { AxiosError, type AxiosInstance, type InternalAxiosRequestConfig } from 'axios';
import { render, screen, act } from '@testing-library/react';
import { attachColdStart, warmUpApi, wakeStore, __resetColdStart, COLD_TIMEOUT_MS, RETRY_DELAYS_MS } from '@/lib/coldStart';

jest.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (k: string) => (k === 'common.waking' ? 'Waking up the server, this can take up to a minute the first time.' : k) }),
}));
import ApiWakeBanner from '@/components/shared/ApiWakeBanner';

type Script = Array<'timeout' | 502 | 503 | 504 | 400 | 200>;
function client(script: Script) {
  const inst: AxiosInstance = axios.create({ baseURL: 'http://x/api', timeout: 15000 });
  const calls: InternalAxiosRequestConfig[] = [];
  attachColdStart(inst);
  inst.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
    calls.push(config);
    const step = script[Math.min(calls.length - 1, script.length - 1)];
    if (step === 200) return { data: 'ok', status: 200, statusText: 'OK', headers: {}, config };
    if (step === 'timeout') throw new AxiosError('timeout', 'ECONNABORTED', config);
    throw new AxiosError('bad', 'ERR_BAD_RESPONSE', config, null, { status: step, statusText: '', headers: {}, config, data: {} });
  };
  return { inst, calls };
}
const flush = async (ms: number) => { await act(async () => { await jest.advanceTimersByTimeAsync(ms); }); };

beforeEach(() => { jest.useFakeTimers(); __resetColdStart(); });
afterEach(() => jest.useRealTimers());

describe('timeouts', () => {
  test('GET gets 70 s, a normal write keeps 15 s, the first write after idle gets 70 s', async () => {
    const { inst, calls } = client([200]);
    await inst.get('/a');
    await inst.post('/b', {});
    expect(calls[0].timeout).toBe(COLD_TIMEOUT_MS);
    expect(calls[1].timeout).toBe(15000);
    jest.setSystemTime(Date.now() + 6 * 60_000);
    await inst.post('/c', {});
    expect(calls[2].timeout).toBe(COLD_TIMEOUT_MS);
  });
});

describe('retries', () => {
  test.each([['timeout'], [502], [503], [504]] as const)('GET retried with backoff after %s, then succeeds', async (first) => {
    const { inst, calls } = client([first, first, 200]);
    const p = inst.get('/a');
    await flush(RETRY_DELAYS_MS[0]);
    expect(calls).toHaveLength(2);
    await flush(RETRY_DELAYS_MS[1]);
    await expect(p).resolves.toMatchObject({ data: 'ok' });
    expect(calls).toHaveLength(3);
  });

  test('gives up after the backoff schedule', async () => {
    const { inst, calls } = client([503]);
    const p = inst.get('/a').catch((e) => e);
    await flush(RETRY_DELAYS_MS.reduce((a, b) => a + b, 0) + 100);
    expect((await p).response.status).toBe(503);
    expect(calls).toHaveLength(RETRY_DELAYS_MS.length + 1);
  });

  test('4xx is not retried', async () => {
    const { inst, calls } = client([400]);
    await expect(inst.get('/a')).rejects.toBeTruthy();
    expect(calls).toHaveLength(1);
  });

  test.each(['post', 'put', 'delete'] as const)('%s without Idempotency-Key is never retried', async (m) => {
    const { inst, calls } = client(['timeout', 200]);
    await expect(inst.request({ url: '/w', method: m })).rejects.toBeTruthy();
    expect(calls).toHaveLength(1);
  });

  test('POST with an Idempotency-Key is retried', async () => {
    const { inst, calls } = client([503, 200]);
    const p = inst.post('/w', {}, { headers: { 'Idempotency-Key': 'k1' } });
    await flush(RETRY_DELAYS_MS[0]);
    await expect(p).resolves.toMatchObject({ data: 'ok' });
    expect(calls).toHaveLength(2);
  });
});

describe('waking banner', () => {
  test('appears after 4 s of waiting and disappears on the first response', async () => {
    render(<ApiWakeBanner />);
    const { inst } = client([200]);
    let release!: () => void;
    inst.defaults.adapter = (config: InternalAxiosRequestConfig) =>
      new Promise((resolve) => { release = () => resolve({ data: 'ok', status: 200, statusText: 'OK', headers: {}, config }); });
    const p = inst.get('/slow');
    await flush(3900);
    expect(screen.queryByRole('status')).toBeNull();
    await flush(200);
    expect(screen.getByRole('status')).toHaveTextContent(/Waking up the server, this can take up to a minute the first time\./);
    await act(async () => { release(); await p; });
    expect(screen.queryByRole('status')).toBeNull();
  });

  test('a fast response never shows it', async () => {
    render(<ApiWakeBanner />);
    const { inst } = client([200]);
    await inst.get('/fast');
    await flush(10_000);
    expect(screen.queryByRole('status')).toBeNull();
    expect(wakeStore.getSnapshot()).toBe(false);
  });

  test('stays up across gateway-error retries and clears on success', async () => {
    render(<ApiWakeBanner />);
    const { inst } = client([503, 503, 503, 200]);
    const p = inst.get('/a');
    await flush(RETRY_DELAYS_MS[0] + RETRY_DELAYS_MS[1]); // 3.5 s
    await flush(1000);
    expect(screen.getByRole('status')).toBeInTheDocument();
    await flush(RETRY_DELAYS_MS[2]);
    await p;
    expect(screen.queryByRole('status')).toBeNull();
  });
});

describe('warm-up ping', () => {
  const realFetch = global.fetch;
  afterEach(() => { global.fetch = realFetch; });

  test('one fire-and-forget GET <API base>/health/live (keeps the /api prefix), even if it fails', () => {
    const f = jest.fn().mockRejectedValue(new Error('net'));
    global.fetch = f as unknown as typeof fetch;
    warmUpApi('https://api.example.com/api');
    warmUpApi('https://api.example.com/api');
    expect(f).toHaveBeenCalledTimes(1);
    expect(f.mock.calls[0][0]).toBe('https://api.example.com/api/health/live');
    expect(f.mock.calls[0][1]).toMatchObject({ method: 'GET', credentials: 'omit' });
  });

  test('trailing slash on the base does not double up', () => {
    const f = jest.fn().mockResolvedValue({});
    global.fetch = f as unknown as typeof fetch;
    warmUpApi('https://api.example.com/api/');
    expect(f.mock.calls[0][0]).toBe('https://api.example.com/api/health/live');
  });

  test.each([['/', 1], ['/find', 1], ['/login', 1], ['/patient/orders', 0], ['/signup', 0]])('page %s -> %i ping', (path, n) => {
    const f = jest.fn().mockResolvedValue({});
    global.fetch = f as unknown as typeof fetch;
    window.history.pushState({}, '', path);
    render(<ApiWakeBanner />);
    expect(f).toHaveBeenCalledTimes(n);
  });
});
