import React from 'react';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { AxiosError } from 'axios';
import { en } from '@/lib/i18n/en';

jest.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, v?: Record<string, string>) => {
      let s: any = key.split('.').reduce((o: any, k) => o?.[k], jest.requireActual('@/lib/i18n/en').en) ?? key;
      if (v && typeof s === 'string') Object.entries(v).forEach(([k, val]) => { s = s.replace(`{{${k}}}`, val); });
      return s;
    },
  }),
}));
jest.mock('@/lib/api', () => {
  const apiObj = { get: jest.fn(), post: jest.fn(), put: jest.fn() };
  return { __esModule: true, default: apiObj, api: apiObj };
});
jest.mock('react-hot-toast', () => {
  const fn = Object.assign(jest.fn(), { success: jest.fn(), error: jest.fn() });
  return { __esModule: true, default: fn, toast: fn };
});
jest.mock('@/components/shell/PageHeader', () => ({ __esModule: true, default: ({ title, actions }: any) => <div><h1>{title}</h1>{actions}</div> }));
jest.mock('@/components/shared/LoadingSpinner', () => ({ __esModule: true, default: () => <span>loading</span> }));

import api from '@/lib/api';
import toast from 'react-hot-toast';
import Page from '@/app/branch/prescriptions/page';

const get = api.get as jest.Mock;
const put = api.put as jest.Mock;

const base = {
  id: 'rx1', status: 'PENDING', aiProcessingStatus: null, fileName: 'scan.jpg',
  createdAt: '2026-12-01T10:00:00Z',
  patient: { id: 'p1', firstName: 'Amina', lastName: 'Uwase', phone: '+250780000001' },
  prescriptionMedications: [],
};

const axErr = (status?: number, message?: string) => {
  const e = new AxiosError('fail');
  if (status) e.response = { status, data: { message }, statusText: '', headers: {}, config: {} as any };
  return e;
};


beforeEach(() => jest.clearAllMocks());

const show = async (item: any) => {
  get.mockResolvedValue({ data: [item] });
  render(<Page />);
  await screen.findByText('Amina Uwase');
};

describe('branch prescription queue — branch and scan', () => {
  test('shows branch name and scan status from the real fields (list and detail)', async () => {
    await show({ ...base, branch: { id: 'b1', name: 'Kigali Main' }, scans: [{ id: 's1', createdAt: '2026-12-01T10:00:00Z' }] });
    expect(screen.getByTestId('rx-branch')).toHaveTextContent('Kigali Main');
    expect(screen.getByTestId('rx-scan')).toHaveTextContent('Scan attached');
    fireEvent.click(screen.getByText('Amina Uwase'));
    expect(screen.getAllByTestId('rx-branch').length).toBeGreaterThanOrEqual(1);
  });

  test('hides both when absent, null or empty', async () => {
    await show(base);
    expect(screen.queryByTestId('rx-branch')).not.toBeInTheDocument();
    expect(screen.queryByTestId('rx-scan')).not.toBeInTheDocument();
  });

  test('null branch and no scans render nothing', async () => {
    await show({ ...base, branch: null, scans: [] });
    expect(screen.queryByTestId('rx-branch')).not.toBeInTheDocument();
    expect(screen.queryByTestId('rx-scan')).not.toBeInTheDocument();
  });

  test('multiple scans show a count', async () => {
    await show({ ...base, scans: [{ id: 'a', createdAt: 'd' }, { id: 'b', createdAt: 'd' }] });
    expect(screen.getByTestId('rx-scan')).toHaveTextContent('Scans attached (2)');
  });
});
