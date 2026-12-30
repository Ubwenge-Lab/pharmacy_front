const mockCapture = jest.fn();
const scope = { setLevel: jest.fn(), setTag: jest.fn(), setFingerprint: jest.fn() };
const mockWithScope = jest.fn((cb: (s: typeof scope) => void) => cb(scope));
jest.mock('@sentry/nextjs', () => ({
  captureMessage: (...a: unknown[]) => mockCapture(...a),
  withScope: (cb: (s: typeof scope) => void) => mockWithScope(cb),
}));
import { DEDUPE_WINDOW_MS, MAX_PER_HOUR, failureCode, reportFailure, resetFailureState } from '@/lib/reportFailure';
import { scrubEvent } from '@/lib/sentryScrub';

const http = (status: number) => ({ response: { status }, message: 'Request failed for jane@example.com' });

beforeEach(() => {
  jest.clearAllMocks();
  resetFailureState();
});

test('reports a 5xx once with a fixed message, tags and a stable fingerprint', () => {
  expect(reportFailure('dashboard', 'doctor-appointments', http(503))).toBe(true);
  expect(mockCapture).toHaveBeenCalledTimes(1);
  expect(mockCapture).toHaveBeenCalledWith('Silent failure: dashboard.doctor-appointments');
  expect(scope.setTag).toHaveBeenCalledWith('area', 'dashboard');
  expect(scope.setTag).toHaveBeenCalledWith('operation', 'dashboard.doctor-appointments');
  expect(scope.setFingerprint).toHaveBeenCalledWith(['dashboard', 'doctor-appointments', 'HTTP503']);
});

test('ignores expected failures: 4xx, cancelled requests, plain network drops', () => {
  expect(reportFailure('auth', 'x', http(401))).toBe(false);
  expect(reportFailure('auth', 'x', http(404))).toBe(false);
  expect(reportFailure('auth', 'x', { name: 'CanceledError', code: 'ERR_CANCELED' })).toBe(false);
  expect(reportFailure('auth', 'x', { code: 'ERR_NETWORK', message: 'Network Error' })).toBe(false);
  expect(reportFailure('auth', 'x', { name: 'AbortError' })).toBe(false);
  expect(mockCapture).not.toHaveBeenCalled();
});

test('reports unexpected non-HTTP errors by class name only', () => {
  expect(failureCode(new TypeError('x is undefined'))).toBe('TypeError');
  expect(failureCode(undefined)).toBe('Error');
  expect(failureCode({ name: 'has spaces and jane@example.com' })).toBe('Error');
});

test('dedupes per fingerprint inside the window and caps the hourly total', () => {
  expect(reportFailure('clinical', 'vitals', http(500), 0)).toBe(true);
  expect(reportFailure('clinical', 'vitals', http(500), 1000)).toBe(false);
  expect(reportFailure('clinical', 'vitals', http(502), 1000)).toBe(true); // other code
  expect(reportFailure('clinical', 'vitals', http(500), DEDUPE_WINDOW_MS + 1)).toBe(true);
  resetFailureState();
  mockCapture.mockClear();
  for (let i = 0; i < MAX_PER_HOUR + 5; i++) reportFailure('dashboard', `op${i}`, http(500), i);
  expect(mockCapture).toHaveBeenCalledTimes(MAX_PER_HOUR);
});

test('sends no error message, user data or request detail', () => {
  reportFailure('auth', 'logout', { ...http(500), config: { url: '/auth/logout', data: '{"password":"hunter2"}', headers: { Authorization: 'Bearer abc.def.ghi' } } });
  const sent = JSON.stringify([mockCapture.mock.calls, scope.setTag.mock.calls, scope.setFingerprint.mock.calls]);
  for (const bad of ['jane', 'example.com', 'hunter2', 'Bearer', '/auth/logout']) expect(sent).not.toContain(bad);
});

test('never throws, even when the SDK does', () => {
  mockWithScope.mockImplementationOnce(() => { throw new Error('sdk down'); });
  expect(() => reportFailure('auth', 'logout', http(500))).not.toThrow();
  const hostile = { get response(): never { throw new Error('getter'); } };
  expect(() => reportFailure('auth', 'logout', hostile)).not.toThrow();
});

test('the event it produces passes the existing scrubber untouched', () => {
  const ev: any = { message: 'Silent failure: auth.logout', tags: { area: 'auth', operation: 'auth.logout' }, fingerprint: ['auth', 'logout', 'HTTP500'] };
  const out: any = scrubEvent(ev);
  expect(out.message).toBe('Silent failure: auth.logout');
  expect(out.tags.area).toBe('auth');
});
