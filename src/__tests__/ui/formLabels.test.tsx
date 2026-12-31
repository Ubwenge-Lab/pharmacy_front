import fs from 'fs';
import path from 'path';
import React from 'react';
import { render, screen } from '@testing-library/react';

jest.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string, v?: string | Record<string, unknown>) => (typeof v === 'string' ? v : key) }),
}));
jest.mock('react-hot-toast', () => ({ __esModule: true, default: { success: jest.fn(), error: jest.fn() } }));
jest.mock('@/lib/api', () => ({
  __esModule: true,
  default: {
    get: jest.fn().mockResolvedValue({ data: [{ type: 'ANNUAL', label: 'Annual', defaultDays: 18, description: 'd', legalReference: 'r' }] }),
    post: jest.fn(),
  },
}));

import LeaveRequestForm from '@/components/shared/LeaveRequestForm';

describe('staff leave form', () => {
  test('every field has an accessible name', async () => {
    render(<LeaveRequestForm />);
    expect(await screen.findByLabelText('leave.leaveType')).toBeInstanceOf(HTMLSelectElement);
    expect(screen.getByLabelText('leave.startDate')).toHaveAttribute('type', 'date');
    expect(screen.getByLabelText('leave.endDate')).toHaveAttribute('type', 'date');
    expect(screen.getByLabelText('leave.reason')).toBeInstanceOf(HTMLTextAreaElement);
    expect(screen.getByLabelText(/leave\.attachmentUrl/)).toBeInTheDocument();
  });
});

/** Static guard: a <label> must wrap its control or point at it with htmlFor. */
function walk(dir: string, out: string[] = []): string[] {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else if (/\.tsx$/.test(e.name)) out.push(p);
  }
  return out;
}
// Labels that title a group of controls that each carry their own aria-label (verification code digits, items rows, map picker).
const GROUP_LABELS = [
  'src/app/verify-email/page.tsx',
  'src/app/reset-password/page.tsx',
  'src/components/shared/LocationPicker.tsx',
];

test('no <label> is left without a control (htmlFor or wrapped)', () => {
  const offenders: string[] = [];
  for (const f of walk(path.join(process.cwd(), 'src'))) {
    const rel = path.relative(process.cwd(), f);
    if (rel.includes('__tests__') || GROUP_LABELS.includes(rel)) continue;
    const src = fs.readFileSync(f, 'utf8');
    for (const m of src.matchAll(/<label\b([^>]*)>/g)) {
      if (/htmlFor|\bfor=/.test(m[1])) continue;
      const end = src.indexOf('</label>', m.index! + m[0].length);
      const inner = end > 0 ? src.slice(m.index! + m[0].length, end) : '';
      if (/<(input|select|textarea|Input|Select|Textarea)\b/.test(inner)) continue;
      const line = src.slice(0, m.index).split('\n').length;
      offenders.push(`${rel}:${line}`);
    }
  }
  // "Items *" in the transfer form titles a list whose rows are individually labelled.
  expect(offenders.filter((o) => !o.startsWith('src/app/branch/transfers/page.tsx'))).toEqual([]);
});
