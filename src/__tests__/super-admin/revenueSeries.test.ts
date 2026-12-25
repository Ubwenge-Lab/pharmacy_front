import { niceMax, normaliseRevenue, periodRange } from '@/lib/revenueSeries';

describe('normaliseRevenue', () => {
  it('reads a clean payload and sorts by day', () => {
    const s = normaliseRevenue({
      totalRevenue: 3500,
      transactionCount: 3,
      revenueByDate: { '2026-12-03': 500, '2026-12-01': '1000.50', '2026-12-02': 2000 },
    });
    expect(s.points.map((p) => p.date)).toEqual(['2026-12-01', '2026-12-02', '2026-12-03']);
    expect(s.points[0].amount).toBe(1000.5);
    expect(s.total).toBe(3500);
    expect(s.count).toBe(3);
    expect(s.skipped).toBe(0);
  });

  it('drops concatenated or malformed amounts instead of guessing', () => {
    const s = normaliseRevenue({
      revenueByDate: { '2026-12-01': '01000.002500.00', '2026-12-02': 'abc', '2026-12-03': -4, '2026-12-04': 700 },
    });
    expect(s.points).toEqual([{ date: '2026-12-04', amount: 700 }]);
    expect(s.skipped).toBe(3);
  });

  it('ignores bad day keys', () => {
    const s = normaliseRevenue({ revenueByDate: { today: 5, '2026-13-45': 5, '2026-12-02': 5 } });
    expect(s.points).toHaveLength(1);
    expect(s.skipped).toBe(2);
  });

  it.each([null, undefined, 'x', 42, [], {}, { revenueByDate: null }, { revenueByDate: [1, 2] }])(
    'tolerates empty or odd payload %p',
    (payload) => {
      const s = normaliseRevenue(payload);
      expect(s.points).toEqual([]);
      expect(s.total).toBeNull();
      expect(s.count).toBeNull();
    },
  );

  it('unwraps a { data } envelope and tolerates missing totals', () => {
    const s = normaliseRevenue({ data: { revenueByDate: { '2026-12-01': 10 } } });
    expect(s.points).toHaveLength(1);
    expect(s.total).toBeNull();
  });
});

describe('periodRange / niceMax', () => {
  it('covers today and the days before, in UTC', () => {
    const r = periodRange(7, new Date('2026-12-25T15:00:00Z'));
    expect(r.startDate).toBe('2026-12-19T00:00:00.000Z');
    expect(r.endDate).toBe('2026-12-25T23:59:59.999Z');
  });
  it('rounds the axis up to a tidy value', () => {
    expect(niceMax(0)).toBe(1);
    expect(niceMax(730)).toBe(1000);
    expect(niceMax(1200)).toBe(2000);
    expect(niceMax(2300)).toBe(2500);
    expect(niceMax(4100)).toBe(5000);
  });
});
