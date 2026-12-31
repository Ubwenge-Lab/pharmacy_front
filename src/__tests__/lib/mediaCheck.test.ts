import { deviceStateFromError, levelFromSamples, formatElapsed } from '@/lib/mediaCheck';

describe('mediaCheck', () => {
  it('maps getUserMedia failures to a plain state', () => {
    expect(deviceStateFromError({ name: 'NotAllowedError' })).toBe('blocked');
    expect(deviceStateFromError({ name: 'NotFoundError' })).toBe('missing');
    expect(deviceStateFromError({ name: 'NotReadableError' })).toBe('busy');
    expect(deviceStateFromError(new Error('x'))).toBe('error');
    expect(deviceStateFromError(null)).toBe('error');
  });
  it('turns analyser samples into a 0..100 level', () => {
    expect(levelFromSamples([])).toBe(0);
    expect(levelFromSamples([128, 128, 128])).toBe(0);
    expect(levelFromSamples([128, 255, 1])).toBe(100);
    expect(levelFromSamples([128, 160])).toBeGreaterThan(0);
  });
  it('formats the call clock', () => {
    expect(formatElapsed(0)).toBe('00:00');
    expect(formatElapsed(75)).toBe('01:15');
    expect(formatElapsed(3725)).toBe('1:02:05');
    expect(formatElapsed(-5)).toBe('00:00');
  });
});
