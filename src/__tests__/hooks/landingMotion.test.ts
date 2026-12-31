import { countUpValue } from '@/hooks/useCountUp';
import { supportsScrollTimeline } from '@/hooks/useScrollReveal';

describe('countUpValue', () => {
  test('starts at 0, ends exactly on the target, never overshoots', () => {
    expect(countUpValue(15, 0, 900)).toBe(0);
    expect(countUpValue(15, 900, 900)).toBe(15);
    expect(countUpValue(15, 5000, 900)).toBe(15);
    for (let t = 0; t <= 900; t += 50) expect(countUpValue(15, t, 900)).toBeLessThanOrEqual(15);
  });
  test('is monotonic', () => {
    let prev = -1;
    for (let t = 0; t <= 900; t += 30) {
      const v = countUpValue(40, t, 900);
      expect(v).toBeGreaterThanOrEqual(prev);
      prev = v;
    }
  });
  test('zero duration returns the target', () => expect(countUpValue(3, 0, 0)).toBe(3));
});

describe('supportsScrollTimeline', () => {
  test('is false where CSS.supports does not know animation-timeline (jsdom)', () => {
    expect(supportsScrollTimeline()).toBe(false);
  });
});
