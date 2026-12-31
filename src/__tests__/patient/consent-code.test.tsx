import React from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';

import { translate as mockTranslate } from '../helpers/i18nMock';
jest.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (k: string, o?: string | Record<string, unknown>) => mockTranslate(k, o) }),
}));
jest.mock('@/lib/api', () => ({ __esModule: true, default: { get: jest.fn() }, api: { get: jest.fn() } }));
jest.mock('js-cookie', () => ({ __esModule: true, default: { get: jest.fn(() => 'access-token') } }));

const handlers: Record<string, (p: unknown) => void> = {};
const fakeSocket = {
  on: jest.fn((e: string, cb: (p: unknown) => void) => { handlers[e] = cb; return fakeSocket; }),
  removeAllListeners: jest.fn(),
  disconnect: jest.fn(),
};
const mockIo = jest.fn((..._a: unknown[]) => fakeSocket);
jest.mock('socket.io-client', () => ({ io: (...a: unknown[]) => mockIo(...a) }));

import api from '@/lib/api';
import ConsentCodeListener from '@/components/patient/ConsentCodeListener';
import ConsentCodeCard from '@/components/patient/ConsentCodeCard';
import LinkedHospitals from '@/components/patient/LinkedHospitals';

const NOW = Date.parse('2030-01-01T10:00:00Z');
const iso = (s: number) => new Date(NOW + s * 1000).toISOString();
const event = (over = {}) => ({ challengeId: 'c1', code: '482913', hospitalName: 'CHUK', expiresAt: iso(600), ...over });

describe('patient consent card', () => {
  beforeEach(() => { jest.useFakeTimers(); jest.setSystemTime(NOW); });
  afterEach(() => jest.useRealTimers());

  it('shows the hospital, the code in large digits, a countdown and the safety line', () => {
    render(<ConsentCodeCard request={event()} onClose={() => {}} />);
    expect(screen.getByRole('dialog', { name: 'A hospital asks to register you' })).toBeInTheDocument();
    expect(screen.getByText(/CHUK asked to add you as a patient/)).toBeInTheDocument();
    expect(screen.getByTestId('consent-card-code')).toHaveAttribute('aria-label', 'Your one-time code is 4 8 2 9 1 3');
    expect(screen.getByTestId('consent-card-code')).toHaveTextContent('482913');
    expect(screen.getByTestId('consent-card-expiry')).toHaveTextContent('Expires in 10:00');
    expect(screen.getByText("Only share this code if you are with this hospital's staff right now.")).toBeInTheDocument();
    act(() => { jest.advanceTimersByTime(3000); });
    expect(screen.getByTestId('consent-card-expiry')).toHaveTextContent('Expires in 9:57');
  });

  it('replaces the digits with an expired message when time is up', () => {
    render(<ConsentCodeCard request={event({ expiresAt: iso(2) })} onClose={() => {}} />);
    act(() => { jest.advanceTimersByTime(3000); });
    expect(screen.queryByTestId('consent-card-code')).toBeNull();
    expect(screen.getByRole('alert')).toHaveTextContent(/has expired/);
  });

  it('falls back to a generic hospital name', () => {
    render(<ConsentCodeCard request={event({ hospitalName: '' })} onClose={() => {}} />);
    expect(screen.getByText(/A hospital asked to add you/)).toBeInTheDocument();
  });
});

describe('socket listener', () => {
  beforeEach(() => { jest.clearAllMocks(); Object.keys(handlers).forEach((k) => delete handlers[k]); });

  it('connects lazily to /notifications with the access token and shows the card on patientConsentCode', async () => {
    render(<ConsentCodeListener />);
    await waitFor(() => expect(mockIo).toHaveBeenCalled());
    const [url, opts] = mockIo.mock.calls[0] as [string, { auth: (cb: (a: unknown) => void) => void }];
    expect(url).toMatch(/\/notifications$/);
    const cb = jest.fn();
    opts.auth(cb);
    expect(cb).toHaveBeenCalledWith({ token: 'access-token' });
    expect(screen.queryByRole('dialog')).toBeNull();
    act(() => handlers.patientConsentCode(event()));
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    expect(screen.getByTestId('consent-card-code')).toHaveTextContent('482913');
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('ignores malformed events and does not store the code', async () => {
    const setItem = jest.spyOn(Storage.prototype, 'setItem');
    render(<ConsentCodeListener />);
    await waitFor(() => expect(mockIo).toHaveBeenCalled());
    act(() => handlers.patientConsentCode({ challengeId: 'c', code: 'abc', expiresAt: iso(60) }));
    expect(screen.queryByRole('dialog')).toBeNull();
    act(() => handlers.patientConsentCode(event()));
    expect(setItem).not.toHaveBeenCalled();
    setItem.mockRestore();
  });

  it('a newer request replaces the older one', async () => {
    render(<ConsentCodeListener />);
    await waitFor(() => expect(mockIo).toHaveBeenCalled());
    act(() => handlers.patientConsentCode(event()));
    act(() => handlers.patientConsentCode(event({ challengeId: 'c2', code: '111222' })));
    expect(screen.getAllByRole('dialog')).toHaveLength(1);
    expect(screen.getByTestId('consent-card-code')).toHaveTextContent('111222');
  });

  it('disconnects on unmount', async () => {
    const { unmount } = render(<ConsentCodeListener />);
    await waitFor(() => expect(mockIo).toHaveBeenCalled());
    unmount();
    expect(fakeSocket.disconnect).toHaveBeenCalled();
  });
});

describe('linked hospitals list', () => {
  const get = api.get as jest.Mock;
  beforeEach(() => jest.clearAllMocks());

  it('shows a skeleton, then the hospitals', async () => {
    get.mockResolvedValue({ data: [{ hospitalId: 'h1', name: 'CHUK', address: 'Kigali', registeredAt: '2030-01-01T10:00:00Z' }] });
    render(<LinkedHospitals />);
    expect(screen.getByText('Loading')).toBeInTheDocument();
    expect(await screen.findByText('CHUK')).toBeInTheDocument();
    expect(get).toHaveBeenCalledWith('/patient-portal/linked-hospitals');
    expect(screen.getByText('Registered 2030-01-01')).toBeInTheDocument();
  });

  it('shows an empty state', async () => {
    get.mockResolvedValue({ data: [] });
    render(<LinkedHospitals />);
    expect(await screen.findByText('No hospital is linked to you yet')).toBeInTheDocument();
  });

  it('shows an error with retry', async () => {
    get.mockRejectedValueOnce(new Error('x')).mockResolvedValueOnce({ data: [] });
    render(<LinkedHospitals />);
    expect(await screen.findByRole('alert')).toHaveTextContent(/could not be loaded/);
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('No hospital is linked to you yet')).toBeInTheDocument();
  });
});
