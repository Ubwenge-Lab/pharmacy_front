const mockCapture = jest.fn();
jest.mock('@sentry/nextjs', () => ({ captureMessage: (...a: unknown[]) => mockCapture(...a) }));
import { reportVideoScriptFailure } from '@/lib/videoErrorReport';

test('reports a fixed message with only the video area tag', () => {
  reportVideoScriptFailure();
  expect(mockCapture).toHaveBeenCalledWith('Video provider script failed to load', { level: 'warning', tags: { area: 'video' } });
});

test('never throws if the SDK does', () => {
  mockCapture.mockImplementationOnce(() => { throw new Error('x'); });
  expect(() => reportVideoScriptFailure()).not.toThrow();
});
