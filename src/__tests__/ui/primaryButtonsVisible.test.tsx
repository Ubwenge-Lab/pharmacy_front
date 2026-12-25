import fs from 'fs';
import path from 'path';
import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';

const ORDER = {
  id: 'o1', orderNumber: 'ORD-1', status: 'PREPARING', total: 1000, subtotal: 1000, createdAt: '2026-12-01T10:00:00Z',
  orderItems: [], type: 'PICKUP', patient: { firstName: 'Ada', lastName: 'Bell' },
};
jest.mock('@/hooks/usePagedList', () => ({
  usePagedList: () => ({
    items: [ORDER], setItems: jest.fn(), total: 1, hasMore: false, loading: false, error: null,
    loadingMore: false, loadMoreFailed: false, loadMore: jest.fn(),
  }),
}));
jest.mock('@/context/AuthContext', () => ({ useAuth: () => ({ user: { role: 'PHARMACY_STAFF' } }) }));
jest.mock('@/hooks/useStaffPermissions', () => ({ useStaffPermissions: () => ({ can: () => true }) }));
jest.mock('@/components/shared/PermissionGate', () => ({ __esModule: true, default: ({ children }: { children: React.ReactNode }) => <>{children}</> }));
jest.mock('@/lib/api', () => ({ __esModule: true, default: { get: jest.fn(), patch: jest.fn() } }));
jest.mock('react-hot-toast', () => ({ __esModule: true, default: { success: jest.fn(), error: jest.fn() } }));

import StaffOrdersPage from '@/app/staff/orders/page';
import { initI18n } from '../verification/testkit';

beforeAll(initI18n);

describe('staff orders status buttons', () => {
  test('the first (primary) status button has the action fill and white text', () => {
    render(<StaffOrdersPage />);
    fireEvent.click(screen.getByRole('button', { name: /expand order for ada bell/i }));
    const primary = screen.getByRole('button', { name: /^mark as ready for pickup/i });
    expect(primary.className).toMatch(/\bbg-action\b/);
    expect(primary.className).toMatch(/\btext-white\b/);
    const second = screen.getByRole('button', { name: /^mark as out for delivery/i });
    expect(second.className).toMatch(/\bbg-tile\b/);
    expect(second.className).not.toMatch(/text-white/);
  });
});

/**
 * Guard for the class of bug "white text with no background": any class string that says
 * text-white must also carry a dark fill (or the tag must set an inline background).
 */
function walk(dir: string, out: string[] = []): string[] {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else if (/\.tsx$/.test(e.name)) out.push(p);
  }
  return out;
}
const DARK_FILL = /\bbg-(action|action-press|alert|forest|invert|ink|brass|black|accent|\[|gradient|linear|gray-[6-9]00)/;
const LIGHT_FILL = /\b(?:hover:)?bg-(accent-wash|wash|tile|canvas|brass-wash)\b(?!\/)/;

test('no class string pairs text-white with a light or missing fill', () => {
  const offenders: string[] = [];
  for (const f of walk(path.join(process.cwd(), 'src'))) {
    if (f.includes('__tests__')) continue;
    const src = fs.readFileSync(f, 'utf8');
    const re = /className=(?:"([^"]*)"|\{`([^`]*)`\})/g;
    let m: RegExpExecArray | null;
    while ((m = re.exec(src))) {
      const cls = m[1] ?? m[2] ?? '';
      if (!/(^|[\s'"])text-white($|[\s'"])/.test(cls)) continue;
      const before = src.slice(Math.max(0, m.index - 400), m.index);
      const tag = [...before.matchAll(/<([A-Za-z][\w.]*)\b/g)].pop()?.[1];
      if (/\bz-10\b/.test(cls)) continue; // sits above a sliding pill (WorkspaceSwitcher)
      if (!tag || !/^(button|a|Link|Button)$/.test(tag)) continue; // icons and headings sit on a dark parent
      const around = src.slice(Math.max(0, m.index - 300), m.index + m[0].length + 300);
      const hasInlineBg = /style=\{\{[^}]*(background|backgroundColor)/.test(around);
      const lightOnly = LIGHT_FILL.test(cls.replace(/(^|\s)(?:\w+:)?bg-(?:action|alert)\S*/g, '')) && !DARK_FILL.test(cls);
      if (lightOnly || (!DARK_FILL.test(cls) && !hasInlineBg && !/\bfrom-|\bvia-/.test(cls) && !/bg-\w+\/\d+/.test(cls))) {
        offenders.push(`${path.relative(process.cwd(), f)}: ${cls.trim().slice(0, 90)}`);
      }
    }
  }
  expect(offenders).toEqual([]);
});
