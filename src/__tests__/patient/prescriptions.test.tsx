import React from 'react';
import { render, screen, waitFor, fireEvent, within } from '@testing-library/react';
import { en } from '@/lib/i18n/en';
import { fr } from '@/lib/i18n/fr';
import { rw } from '@/lib/i18n/rw';

jest.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, v?: any) => {
      const def = typeof v === 'string' ? v : v?.defaultValue ?? key;
      return def.replace(/\{\{(\w+)\}\}/g, (_: string, k: string) => String(v?.[k] ?? ''));
    },
  }),
}));
jest.mock('@/lib/api', () => {
  const apiObj = { get: jest.fn(), post: jest.fn() };
  return { __esModule: true, default: apiObj, api: apiObj };
});
jest.mock('next/link', () => ({ __esModule: true, default: ({ children, href }: any) => <a href={href}>{children}</a> }));
jest.mock('react-hot-toast', () => ({ __esModule: true, default: { success: jest.fn(), error: jest.fn() } }));

import api from '@/lib/api';
import toast from 'react-hot-toast';
import Page from '@/app/patient/prescriptions/page';
import { buildOrderPayload, orderErrorKey, prescriptionHref, lineState } from '@/lib/prescriptionRequests';

const mockGet = api.get as jest.Mock;
const mockPost = api.post as jest.Mock;

const future = new Date(Date.now() + 5 * 86400000).toISOString();
const doctorRx = (over: any = {}) => ({
  id: 'EVUZE-PRESC-2026-422086',
  status: 'APPROVED',
  source: 'DOCTOR',
  createdAt: new Date().toISOString(),
  doctor: { id: 'd1', name: 'Uwase' },
  hospital: { id: 'h1', name: 'King Faisal' },
  diagnosis: 'E2E TEST',
  refillsAllowed: 3,
  refillsRemaining: 2,
  expiresAt: future,
  expired: false,
  canOrder: true,
  branch: null,
  order: null,
  suggestedPharmacy: { pharmacyId: 'ph1', branchId: 'br1', name: 'Kigali Pharma' },
  items: [
    { id: 'i1', medicationName: 'Amoxicillin', quantity: 2, matchedMedicationId: 'm1', instructions: '1 tablet, 3 times a day, for 5 days', dispenseStatus: 'PENDING', isHospitalMed: false, orderable: true },
    { id: 'i2', medicationName: 'Paracetamol', quantity: 1, matchedMedicationId: 'm2', instructions: null, dispenseStatus: 'HOSPITAL_DISPENSED', isHospitalMed: true, orderable: false },
    { id: 'i3', medicationName: 'Zinc', quantity: 1, matchedMedicationId: null, dispenseStatus: 'PENDING', isHospitalMed: false, orderable: false },
  ],
  ...over,
});
const scanRx = {
  id: '11111111-1111-4111-8111-111111111111',
  status: 'REJECTED',
  rejectionReason: 'Image unreadable',
  createdAt: '2026-01-01T00:00:00Z',
  branch: { id: 'b', name: 'B', pharmacyId: 'p', pharmacyName: 'P' },
  items: [],
  canOrder: false,
};

beforeEach(() => {
  mockGet.mockReset();
  mockPost.mockReset();
  (toast.error as jest.Mock).mockClear();
  (toast.success as jest.Mock).mockClear();
});

describe('patient prescriptions page', () => {
  test('doctor row shows doctor, hospital, validity, diagnosis, refills, instructions and line states', async () => {
    mockGet.mockResolvedValue({ data: [doctorRx()] });
    render(<Page />);
    expect(await screen.findByText('Dr Uwase · King Faisal')).toBeInTheDocument();
    expect(screen.getByText(/Valid until/)).toBeInTheDocument();
    expect(screen.getByText(/E2E TEST/)).toBeInTheDocument();
    expect(screen.getByText('2 of 3 refills remaining')).toBeInTheDocument();
    expect(screen.getByText('1 tablet, 3 times a day, for 5 days')).toBeInTheDocument();
    expect(screen.getByText('Ready to order')).toBeInTheDocument();
    expect(screen.getByText('Collect at the hospital')).toBeInTheDocument();
    expect(screen.getByText('Not available now')).toBeInTheDocument();
    expect(screen.queryByText('Expired')).toBeNull();
    expect(screen.getByRole('list', { name: 'Medicines' })).toBeInTheDocument();
    expect(screen.getByRole('article')).toHaveAccessibleName('Dr Uwase · King Faisal');
  });

  test('expired prescription shows the Expired chip, no order button and a plain note', async () => {
    mockGet.mockResolvedValue({ data: [doctorRx({ expired: true, canOrder: false, suggestedPharmacy: null, items: doctorRx().items.map((i: any) => ({ ...i, orderable: false })) })] });
    render(<Page />);
    expect(await screen.findByText('Expired')).toBeInTheDocument();
    expect(screen.queryByText(/Valid until/)).toBeNull();
    expect(screen.queryByRole('button', { name: /Order from/ })).toBeNull();
    expect(screen.getByRole('note')).toHaveTextContent('Ask your doctor for a new one');
  });

  test('canOrder false with all lines hospital-dispensed explains why and offers no order', async () => {
    const items = [{ id: 'i1', medicationName: 'Paracetamol', quantity: 1, dispenseStatus: 'HOSPITAL_DISPENSED', isHospitalMed: true, orderable: false }];
    mockGet.mockResolvedValue({ data: [doctorRx({ canOrder: false, suggestedPharmacy: null, items })] });
    render(<Page />);
    expect(await screen.findByRole('note')).toHaveTextContent('The hospital gives you these medicines');
    expect(screen.queryByRole('button', { name: /Order from/ })).toBeNull();
  });

  test('canOrder false for stock reasons says no pharmacy can supply now', async () => {
    const items = [{ id: 'i1', medicationName: 'Zinc', quantity: 1, dispenseStatus: 'PENDING', orderable: false }];
    mockGet.mockResolvedValue({ data: [doctorRx({ canOrder: false, suggestedPharmacy: null, items })] });
    render(<Page />);
    expect(await screen.findByRole('note')).toHaveTextContent('No pharmacy can supply these medicines right now');
  });

  test('scan row renders without any doctor field and does not break', async () => {
    mockGet.mockResolvedValue({ data: [scanRx] });
    render(<Page />);
    expect(await screen.findByText('Sent by you')).toBeInTheDocument();
    expect(screen.getByText('Rejected')).toBeInTheDocument();
    expect(screen.getByText('Reason: Image unreadable')).toBeInTheDocument();
    expect(screen.queryByText('Diagnosis')).toBeNull();
    expect(screen.queryByText(/refills/)).toBeNull();
  });

  test('ordering sends only orderable lines, the suggested branch, cash pickup and an Idempotency-Key, then refreshes', async () => {
    mockGet.mockResolvedValueOnce({ data: [doctorRx()] }).mockResolvedValue({ data: [doctorRx({ canOrder: false, suggestedPharmacy: null, order: { id: 'o1', orderNumber: 'N1', status: 'PENDING' } })] });
    mockPost.mockResolvedValue({ data: { id: 'o1' } });
    render(<Page />);
    fireEvent.click(await screen.findByRole('button', { name: 'Order from Kigali Pharma' }));
    await waitFor(() => expect(mockPost).toHaveBeenCalledTimes(1));
    const [url, body, cfg] = mockPost.mock.calls[0];
    expect(url).toBe('/orders');
    expect(body).toEqual({
      prescriptionId: 'EVUZE-PRESC-2026-422086',
      pharmacyId: 'ph1',
      branchId: 'br1',
      type: 'PICKUP',
      paymentMethod: 'CASH',
      items: [{ medicationId: 'm1', quantity: 2 }],
    });
    expect(cfg.headers['Idempotency-Key']).toMatch(/.{8,}/);
    await waitFor(() => expect(mockGet).toHaveBeenCalledTimes(2));
    expect(await screen.findByText('View order N1')).toHaveAttribute('href', '/patient/orders/o1');
    expect(screen.queryByRole('button', { name: /Order from/ })).toBeNull();
  });

  test.each([
    [400, 'This prescription has expired. Ask your doctor for a new one.', 'This prescription has expired. Ask your doctor for a new one.'],
    [409, 'This prescription has already been used for an order', 'This prescription was already used for an order.'],
    [400, 'Item not on prescription', 'Some medicines cannot be ordered with this prescription. Refresh and try again.'],
    [500, 'boom', 'We could not place the order. Please try again.'],
  ])('order error %s shows a friendly message', async (status, message, shown) => {
    mockGet.mockResolvedValue({ data: [doctorRx()] });
    mockPost.mockRejectedValue(Object.assign(new Error('x'), { isAxiosError: true, response: { status, data: { message } } }));
    render(<Page />);
    fireEvent.click(await screen.findByRole('button', { name: /Order from/ }));
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith(shown));
  });

  test('older server without any new fields does not break', async () => {
    mockGet.mockResolvedValue({ data: [{ id: 'x1', status: 'APPROVED', items: [{ medicationName: 'Old' }] }] });
    render(<Page />);
    expect(await screen.findByText('Old')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Order from/ })).toBeNull();
  });

  test('empty state and load failure with retry', async () => {
    mockGet.mockRejectedValueOnce(new Error('net')).mockResolvedValueOnce({ data: [] });
    render(<Page />);
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not load your prescriptions');
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('No prescriptions yet')).toBeInTheDocument();
  });

  test('360px layout: cards stack (no fixed widths) and the order button is full width', async () => {
    window.innerWidth = 360;
    mockGet.mockResolvedValue({ data: [doctorRx()] });
    render(<Page />);
    const btn = await screen.findByRole('button', { name: /Order from/ });
    expect(btn.className).toMatch(/w-full/);
    const row = within(screen.getByRole('list', { name: 'Medicines' })).getAllByRole('listitem')[0];
    expect(row.className).toMatch(/flex-col/);
  });
});

describe('prescriptionRequests helpers', () => {
  test('doctor ids are never UUID-validated and link through unchanged', () => {
    expect(prescriptionHref('EVUZE-PRESC-2026-422086')).toBe('/patient/prescriptions?id=EVUZE-PRESC-2026-422086');
    expect(prescriptionHref(null)).toBe('/patient/prescriptions');
  });
  test('buildOrderPayload is null when nothing is orderable', () => {
    expect(buildOrderPayload(doctorRx({ canOrder: false }) as any)).toBeNull();
    expect(buildOrderPayload(doctorRx({ expired: true }) as any)).toBeNull();
  });
  test('lineState precedence', () => {
    expect(lineState({ dispenseStatus: 'FULFILLED', orderable: true })).toBe('fulfilled');
    expect(lineState({ dispenseStatus: 'DISPATCHED_TO_PHARMACY' })).toBe('sent');
    expect(lineState({ isHospitalMed: true, orderable: true })).toBe('hospital');
    expect(orderErrorKey(new Error('x'))).toBeNull();
  });
});

describe('strings exist in en, fr and rw', () => {
  const keys = Object.keys(en.rxPatient);
  test.each([['fr', fr], ['rw', rw]] as const)('%s has every rxPatient and rxNotif key, non-empty and placeholders kept', (_n, lang: any) => {
    for (const k of keys) {
      expect(typeof lang.rxPatient[k]).toBe('string');
      expect(lang.rxPatient[k].length).toBeGreaterThan(0);
      const ph = (s: string) => (s.match(/\{\{\w+\}\}/g) ?? []).sort().join();
      expect(ph(lang.rxPatient[k])).toBe(ph((en.rxPatient as any)[k]));
    }
    for (const k of Object.keys(en.rxNotif)) expect(lang.rxNotif[k]).toBeTruthy();
  });
  test('no payment provider is named', () => {
    const all = JSON.stringify([en.rxPatient, fr.rxPatient, rw.rxPatient]).toLowerCase();
    expect(all).not.toMatch(/momo|mtn|airtel|mobile.?money|visa|stripe/);
  });
});
