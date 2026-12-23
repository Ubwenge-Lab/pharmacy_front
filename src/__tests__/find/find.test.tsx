import React from 'react';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';

const mockPush = jest.fn();
const mockReplace = jest.fn();
jest.mock('next/navigation', () => ({
  useRouter: () => ({ push: mockPush, replace: mockReplace, prefetch: jest.fn() }),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => '/find',
  redirect: jest.fn(),
}));

// i18n: return the English text so assertions read like the UI.
import { en as mockEn } from '@/lib/i18n/en';
const en = mockEn;
jest.mock('react-i18next', () => {
  const get = (k: string) => k.split('.').reduce((o: any, p) => (o ? o[p] : undefined), mockEn);
  return {
    useTranslation: () => ({
      t: (k: string, o?: any) => {
        let s: string = get(k) ?? (typeof o === 'string' ? o : o?.defaultValue ?? k);
        if (o && typeof o === 'object') for (const [a, b] of Object.entries(o)) s = s.replace(`{{${a}}}`, String(b));
        return s;
      },
      i18n: { language: 'en', changeLanguage: jest.fn() },
    }),
  };
});

// Suggestions go through the app client; record every call it makes.
const mockApiGet = jest.fn().mockResolvedValue({ data: { suggestions: [] } });
jest.mock('@/lib/api', () => ({ __esModule: true, default: { get: (...a: unknown[]) => mockApiGet(...a) } }));

import FindClient from '@/app/find/FindClient';
import BranchClient from '@/app/find/branch/[id]/BranchClient';
import { publicHttp, mapsLink } from '@/lib/publicFind';

const ROW = {
  medicationId: 'm1', name: 'Amoxicillin 500mg', chemicalName: 'Amoxicillin', price: 1500, requiresPrescription: true,
  pharmacyId: 'p1', pharmacyName: 'Kacyiru Pharmacy', branchId: 'b-1', branchName: 'Kacyiru Main',
  address: 'KG 7 Ave, Kacyiru', phone: '+250788000111', distanceKm: 1.234, inStock: true,
};
const OK = { data: { query: 'amox', origin: {}, count: 1, results: [ROW], nearestOutsideRadius: [] } };

let getSpy: jest.SpyInstance;
beforeEach(() => {
  jest.clearAllMocks();
  mockApiGet.mockResolvedValue({ data: { suggestions: [] } });
  getSpy = jest.spyOn(publicHttp, 'get');
  localStorage.clear();
  sessionStorage.clear();
});
afterEach(() => getSpy.mockRestore());

function typeAndSearch(text: string) {
  const input = screen.getByRole('combobox', { name: en.find.searchLabel });
  fireEvent.change(input, { target: { value: text } });
  fireEvent.submit(input.closest('form')!);
}

describe('/find (signed out)', () => {
  test('renders without any redirect or API call, shows the location note and sign-in actions', () => {
    render(<FindClient />);
    expect(screen.getByRole('heading', { level: 1, name: en.find.title })).toBeInTheDocument();
    expect(screen.getByText(new RegExp(en.find.locationNote.replace('.', '\\.')))).toBeInTheDocument();
    expect(mockPush).not.toHaveBeenCalled();
    expect(mockReplace).not.toHaveBeenCalled();
    expect(getSpy).not.toHaveBeenCalled();
    const signIn = screen.getAllByRole('link', { name: en.find.signInToOrder })[0];
    expect(signIn).toHaveAttribute('href', '/login?next=%2Ffind');
  });

  test('search flow: results with price, in-stock badge, rx badge and a branch link; no distance without location', async () => {
    getSpy.mockResolvedValue(OK);
    render(<FindClient />);
    typeAndSearch('amox');
    await screen.findByText('Amoxicillin 500mg');
    expect(getSpy).toHaveBeenCalledTimes(1);
    const [url, cfg] = getSpy.mock.calls[0];
    expect(url).toBe('/availability/public');
    expect(cfg.params).toMatchObject({ q: 'amox', lat: -1.944, lng: 30.062 });
    expect(screen.getByText('1,500 RWF')).toBeInTheDocument();
    expect(screen.getByText(en.find.inStock)).toBeInTheDocument();
    expect(screen.getByText(en.find.rxNeeded)).toBeInTheDocument();
    expect(screen.queryByText(/away/)).toBeNull();
    expect(screen.getByRole('link', { name: en.find.branchDetails })).toHaveAttribute('href', '/find/branch/b-1');
  });

  test('geolocation only on tap; coordinates only on the search request, never stored', async () => {
    const getCurrentPosition = jest.fn((ok: any) => ok({ coords: { latitude: -1.95123456, longitude: 30.07654321 } }));
    Object.defineProperty(global.navigator, 'geolocation', { value: { getCurrentPosition }, configurable: true });
    const setItem = jest.spyOn(Storage.prototype, 'setItem');
    getSpy.mockResolvedValue(OK);

    render(<FindClient />);
    expect(getCurrentPosition).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: en.find.useLocation }));
    expect(getCurrentPosition).toHaveBeenCalledTimes(1);
    expect(screen.getByText(new RegExp(en.find.aroundYou))).toBeInTheDocument();
    typeAndSearch('amox');
    await screen.findByText(/1\.2 km away/);

    // Rounded to 3 decimals, on the one search request only.
    expect(getSpy).toHaveBeenCalledTimes(1);
    expect(getSpy.mock.calls[0][1].params).toMatchObject({ lat: -1.951, lng: 30.077 });
    const everyCall = JSON.stringify([...getSpy.mock.calls, ...mockApiGet.mock.calls]);
    expect(everyCall.match(/-1\.95/g)).toHaveLength(1);
    // Nothing else carries coordinates: suggestion calls have only the typed text.
    for (const call of mockApiGet.mock.calls) expect(JSON.stringify(call)).not.toMatch(/lat|lng|1\.95|30\.07/);

    // No storage writes with coordinates (or at all from this page).
    for (const [, v] of setItem.mock.calls) expect(String(v)).not.toMatch(/1\.95|30\.07/);
    expect(JSON.stringify({ ...localStorage })).not.toMatch(/1\.95|30\.07/);
    expect(JSON.stringify({ ...sessionStorage })).not.toMatch(/1\.95|30\.07/);
    expect(document.cookie).not.toMatch(/1\.95|30\.07/);
    setItem.mockRestore();
  });

  test('location denied falls back to Kigali centre with a message', async () => {
    Object.defineProperty(global.navigator, 'geolocation', {
      value: { getCurrentPosition: (_ok: any, fail: any) => fail({ code: 1 }) },
      configurable: true,
    });
    render(<FindClient />);
    fireEvent.click(screen.getByRole('button', { name: en.find.useLocation }));
    expect(await screen.findByText(en.find.geoDenied)).toBeInTheDocument();
  });

  test('429 shows a calm message and pauses searching without retry loops', async () => {
    getSpy.mockRejectedValue({ response: { status: 429, headers: { 'retry-after': '20' } } });
    render(<FindClient />);
    typeAndSearch('amox');
    expect(await screen.findByText(/try again in 20 seconds/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: en.find.search })).toBeDisabled();
    await act(async () => { await new Promise((r) => setTimeout(r, 50)); });
    expect(getSpy).toHaveBeenCalledTimes(1);
  });

  test('offline shows an offline message with a retry button', async () => {
    getSpy.mockRejectedValue({ message: 'Network Error' });
    render(<FindClient />);
    typeAndSearch('amox');
    expect(await screen.findByText(en.find.errOffline)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: en.find.retry })).toBeInTheDocument();
  });

  test('a newer search aborts the stale request and only its result is shown', async () => {
    let firstSignal: AbortSignal | undefined;
    getSpy.mockImplementationOnce((_u: string, cfg: any) => {
      firstSignal = cfg.signal;
      return new Promise((_res, rej) => cfg.signal.addEventListener('abort', () => rej({ code: 'ERR_CANCELED' })));
    });
    getSpy.mockResolvedValueOnce({ data: { results: [{ ...ROW, name: 'Second result' }], nearestOutsideRadius: [] } });
    render(<FindClient />);
    typeAndSearch('first');
    typeAndSearch('second');
    await screen.findByText('Second result');
    expect(firstSignal?.aborted).toBe(true);
    expect(screen.queryByText(en.find.errFailed)).toBeNull();
  });

  test('requires two characters before calling the API', () => {
    render(<FindClient />);
    typeAndSearch('a');
    expect(screen.getByText(en.find.typeMore)).toBeInTheDocument();
    expect(getSpy).not.toHaveBeenCalled();
  });
});

describe('/find/branch/[id] (signed out)', () => {
  const BRANCH = {
    id: 'b-1', name: 'Kacyiru Pharmacy - Main', address: 'KG 7 Ave, Kacyiru', phone: '+250 788 000 111',
    latitude: -1.9441, longitude: 30.0619, status: 'OPEN', hours: '08:00-20:00',
  };

  test('shows details, maps link, tel link and a sign-in that returns to this page', async () => {
    getSpy.mockResolvedValue({ data: [{ ...BRANCH, id: 'other', name: 'Nope' }, BRANCH] });
    render(<BranchClient id="b-1" />);
    await screen.findByRole('heading', { level: 1, name: BRANCH.name });
    expect(getSpy.mock.calls[0][0]).toBe('/pharmacies/locations/public');
    expect(screen.getByText(BRANCH.address)).toBeInTheDocument();
    expect(screen.getByText(/08:00-20:00/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: en.find.openInMaps })).toHaveAttribute(
      'href',
      'https://www.google.com/maps/search/?api=1&query=-1.9441,30.0619',
    );
    expect(screen.getByRole('link', { name: BRANCH.phone })).toHaveAttribute('href', 'tel:+250788000111');
    const signIn = screen.getAllByRole('link', { name: en.find.signInToOrder });
    expect(signIn.some((a) => a.getAttribute('href') === '/login?next=%2Ffind%2Fbranch%2Fb-1')).toBe(true);
    expect(screen.getAllByRole('link', { name: en.find.createAccount }).some((a) => a.getAttribute('href') === '/signup?next=%2Ffind%2Fbranch%2Fb-1')).toBe(true);
  });

  test('no phone row when the public API returns none; unknown branch says so', async () => {
    getSpy.mockResolvedValue({ data: [{ ...BRANCH, phone: null }] });
    const { unmount } = render(<BranchClient id="b-1" />);
    await screen.findByRole('heading', { level: 1 });
    expect(screen.queryByText(en.find.phone)).toBeNull();
    unmount();
    getSpy.mockResolvedValue({ data: [] });
    render(<BranchClient id="zzz" />);
    expect(await screen.findByText(en.find.branchNotFound)).toBeInTheDocument();
  });

  test('mapsLink is a plain https URL (no key, no JS API)', () => {
    expect(mapsLink(1.5, 2.5)).toBe('https://www.google.com/maps/search/?api=1&query=1.5,2.5');
  });
});

describe('area picker', () => {
  test('choosing an area searches with that area centre; only the area id is remembered', async () => {
    getSpy.mockResolvedValue(OK);
    const setItem = jest.spyOn(Storage.prototype, 'setItem');
    render(<FindClient />);
    fireEvent.change(screen.getByLabelText(en.find.chooseArea), { target: { value: 'remera' } });
    expect(screen.getByText(/Remera/, { selector: 'span' })).toBeInTheDocument();
    typeAndSearch('amox');
    await screen.findByText('Amoxicillin 500mg');
    expect(getSpy.mock.calls[0][1].params).toMatchObject({ lat: -1.957, lng: 30.11 });
    expect(sessionStorage.getItem('evuze.find.area')).toBe('remera');
    for (const [, v] of setItem.mock.calls) expect(String(v)).not.toMatch(/1\.95|30\.1/);
    expect(JSON.stringify({ ...localStorage })).toBe('{}');
    setItem.mockRestore();
  });

  test('changing area re-runs the last search; remembered area is restored on load', async () => {
    getSpy.mockResolvedValue(OK);
    sessionStorage.setItem('evuze.find.area', 'kicukiro');
    render(<FindClient />);
    await waitFor(() => expect((screen.getByLabelText(en.find.chooseArea) as HTMLSelectElement).value).toBe('kicukiro'));
    typeAndSearch('amox');
    await screen.findByText('Amoxicillin 500mg');
    fireEvent.change(screen.getByLabelText(en.find.chooseArea), { target: { value: 'gikondo' } });
    await waitFor(() => expect(getSpy).toHaveBeenCalledTimes(2));
    expect(getSpy.mock.calls[1][1].params).toMatchObject({ lat: -1.97, lng: 30.075 });
  });

  test('junk stored value is ignored', () => {
    sessionStorage.setItem('evuze.find.area', '-1.95,30.07');
    render(<FindClient />);
    expect((screen.getByLabelText(en.find.chooseArea) as HTMLSelectElement).value).toBe('kigali-centre');
  });
});
