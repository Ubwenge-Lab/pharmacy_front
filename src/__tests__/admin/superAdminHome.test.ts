import { REVIEW_TARGET_DAYS, ageInDays, oldestWaitDays, recentDecisions } from '@/lib/superAdminHome';

const NOW = Date.parse('2026-12-28T07:00:00Z');
const daysAgo = (n: number) => new Date(NOW - n * 86_400_000 - 3_600_000).toISOString();

describe('super admin home helpers', () => {
  it('counts whole days and never goes negative', () => {
    expect(ageInDays(daysAgo(3), NOW)).toBe(3);
    expect(ageInDays(new Date(NOW - 3_600_000).toISOString(), NOW)).toBe(0);
    expect(ageInDays(new Date(NOW + 5 * 86_400_000).toISOString(), NOW)).toBe(0);
    expect(ageInDays(undefined, NOW)).toBeNull();
    expect(ageInDays('not a date', NOW)).toBeNull();
  });
  it('finds the longest wait and ignores rows without a date', () => {
    expect(oldestWaitDays([{ createdAt: daysAgo(1) }, { createdAt: daysAgo(6) }, { createdAt: null }], NOW)).toBe(6);
    expect(oldestWaitDays([{ createdAt: undefined }], NOW)).toBeNull();
    expect(oldestWaitDays([], NOW)).toBeNull();
  });
  it('lists only decided pharmacies, newest first, at most five', () => {
    const rows = [
      { id: 'a', name: 'A', status: 'PENDING', createdAt: daysAgo(1) },
      { id: 'b', name: 'B', status: 'APPROVED', createdAt: daysAgo(30), updatedAt: daysAgo(2) },
      { id: 'c', name: 'C', status: 'REJECTED', createdAt: daysAgo(10) },
      { id: 'd', name: 'D', status: 'APPROVED', createdAt: daysAgo(50), reviewedAt: daysAgo(1) },
      ...Array.from({ length: 6 }, (_, i) => ({ id: `x${i}`, name: `X${i}`, status: 'APPROVED', createdAt: daysAgo(100 + i) })),
    ];
    const out = recentDecisions(rows);
    expect(out).toHaveLength(5);
    expect(out.map((d) => d.id).slice(0, 3)).toEqual(['d', 'b', 'c']);
    expect(out.every((d) => d.outcome === 'APPROVED' || d.outcome === 'REJECTED')).toBe(true);
  });
  it('has a sensible target', () => {
    expect(REVIEW_TARGET_DAYS).toBeGreaterThan(0);
  });
});
