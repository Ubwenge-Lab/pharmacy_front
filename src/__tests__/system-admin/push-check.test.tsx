import React from 'react';
import { render, screen, fireEvent, waitFor, act, within } from '@testing-library/react';
import { api } from '@/lib/api';
import PushCheckPage from '@/app/system-admin/push-check/page';
import { initI18n, apiErr } from './kit';

const mockReplace = jest.fn();
jest.mock('next/navigation', () => ({ useRouter: () => ({ replace: mockReplace, push: jest.fn() }) }));
jest.mock('@/lib/api', () => { const client = { get: jest.fn(), post: jest.fn() }; return { __esModule: true, api: client, default: client }; });
const get = api.get as jest.Mock;
const post = api.post as jest.Mock;
beforeAll(initI18n);
beforeEach(() => {
  jest.clearAllMocks();
  get.mockResolvedValue({ data: { push: { configured: true, misconfigured: false, firebaseInit: 'ok', projectId: 'e-vuze-5521a' } } });
});

const good = {
  configured: true, misconfigured: false, firebaseInit: 'ok', firebaseProjectId: 'e-vuze-5521a',
  devices: { active: 2, revoked: 1, platforms: ['android'], lastSeen: '2026-12-28T06:00:00.000Z' },
  prefs: { pushEnabled: true, appointmentReminders: true, medicationReminders: false, quietHoursActiveNow: false },
  send: { attempted: false, sent: 0, failed: 0, errorCodes: [] },
  hint: 'All good. Ask the person to open the app once.',
};
const tone = (id: string) => screen.getByTestId(`push-row-${id}`).getAttribute('data-tone');
const fill = (v = 'amina@example.org') => fireEvent.change(screen.getByLabelText(/Account email/), { target: { value: v } });

describe('push check page', () => {
  it('shows the setup summary once and runs a check only', async () => {
    post.mockResolvedValue({ data: good });
    render(<PushCheckPage />);
    await waitFor(() => expect(screen.getByTestId('push-setup')).toHaveTextContent('Firebase project: e-vuze-5521a'));
    expect(get).toHaveBeenCalledTimes(1);
    fill();
    fireEvent.click(screen.getByRole('button', { name: 'Check only' }));
    expect(await screen.findByTestId('push-rows')).toBeInTheDocument();
    expect(post).toHaveBeenCalledWith('/system-admin/push/test', { email: 'amina@example.org', send: false });
    for (const id of ['key', 'started', 'project', 'phones', 'prefs', 'quiet']) expect(tone(id)).toBe('ok');
    expect(tone('send')).toBe('neutral');
    expect(screen.getByTestId('push-hint')).toHaveTextContent('Ask the person to open the app once.');
    expect(screen.getByTestId('push-row-phones')).toHaveTextContent('2 active');
  });

  it('validates the email before calling the server', async () => {
    render(<PushCheckPage />);
    fill('nope');
    fireEvent.click(screen.getByRole('button', { name: 'Check only' }));
    expect(await screen.findByText('Enter a valid email address.')).toBeInTheDocument();
    expect(post).not.toHaveBeenCalled();
  });

  it('asks for confirmation before sending a real push', async () => {
    post.mockResolvedValue({ data: { ...good, send: { attempted: true, sent: 1, failed: 0, errorCodes: [] } } });
    render(<PushCheckPage />);
    fill();
    fireEvent.click(screen.getByRole('button', { name: 'Send a test push' }));
    expect(screen.getByTestId('push-confirm')).toHaveTextContent('one real notification');
    expect(post).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Yes, send it' }));
    await waitFor(() => expect(tone('send')).toBe('ok'));
    expect(post).toHaveBeenCalledWith('/system-admin/push/test', { email: 'amina@example.org', send: true });
  });

  it('cancel does not send', () => {
    render(<PushCheckPage />);
    fill();
    fireEvent.click(screen.getByRole('button', { name: 'Send a test push' }));
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByTestId('push-confirm')).not.toBeInTheDocument();
    expect(post).not.toHaveBeenCalled();
  });

  it('marks a bad key, failed start, other project, no phones, quiet hours and send errors', async () => {
    post.mockResolvedValue({
      data: {
        ...good, misconfigured: true, firebaseInit: 'failed', firebaseProjectId: 'other-proj',
        devices: { active: 0, revoked: 3, platforms: [] },
        prefs: { pushEnabled: false, appointmentReminders: false, medicationReminders: false, quietHoursActiveNow: true },
        send: { attempted: true, sent: 0, failed: 2, errorCodes: ['messaging/registration-token-not-registered'] },
        hint: 'Fix the key.',
      },
    });
    render(<PushCheckPage />);
    fill();
    fireEvent.click(screen.getByRole('button', { name: 'Check only' }));
    await screen.findByTestId('push-rows');
    expect(tone('key')).toBe('bad');
    expect(tone('started')).toBe('bad');
    expect(tone('project')).toBe('warn');
    expect(screen.getByTestId('push-row-project')).toHaveTextContent('Expected e-vuze-5521a');
    expect(tone('phones')).toBe('warn');
    expect(tone('prefs')).toBe('warn');
    expect(tone('quiet')).toBe('warn');
    expect(tone('send')).toBe('bad');
    expect(screen.getByTestId('push-row-send')).toHaveTextContent('messaging/registration-token-not-registered');
  });

  it('explains why a requested send was skipped', async () => {
    post.mockResolvedValue({ data: { ...good, send: { attempted: false, skippedBecause: 'no-devices', sent: 0, failed: 0, errorCodes: [] } } });
    render(<PushCheckPage />);
    fill();
    fireEvent.click(screen.getByRole('button', { name: 'Send a test push' }));
    fireEvent.click(screen.getByRole('button', { name: 'Yes, send it' }));
    await waitFor(() => expect(tone('send')).toBe('warn'));
    expect(screen.getByTestId('push-row-send')).toHaveTextContent('No phone is registered.');
  });

  it('copies the result as JSON', async () => {
    const writeText = jest.fn().mockResolvedValue(undefined);
    Object.assign(navigator, { clipboard: { writeText } });
    post.mockResolvedValue({ data: good });
    render(<PushCheckPage />);
    fill();
    fireEvent.click(screen.getByRole('button', { name: 'Check only' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Copy result' }));
    await waitFor(() => expect(writeText).toHaveBeenCalled());
    expect(JSON.parse(writeText.mock.calls[0][0]).devices.active).toBe(2);
    expect(await screen.findByRole('button', { name: 'Copied' })).toBeInTheDocument();
  });

  it.each([
    [429, 'Try again in a minute'],
    [403, 'not allowed'],
    [500, 'The check failed'],
  ])('handles HTTP %s', async (status, msg) => {
    post.mockRejectedValue(apiErr(status));
    render(<PushCheckPage />);
    fill();
    fireEvent.click(screen.getByRole('button', { name: 'Check only' }));
    expect(await screen.findByTestId('push-error')).toHaveTextContent(msg);
  });

  it('sends a 401 to the login page', async () => {
    post.mockRejectedValue(apiErr(401));
    render(<PushCheckPage />);
    fill();
    fireEvent.click(screen.getByRole('button', { name: 'Check only' }));
    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith('/login'));
  });

  it('says the server is waking, then reports a network failure', async () => {
    jest.useFakeTimers();
    let fail: (e: unknown) => void = () => undefined;
    post.mockReturnValue(new Promise((_, rej) => { fail = rej; }));
    render(<PushCheckPage />);
    fill();
    fireEvent.click(screen.getByRole('button', { name: 'Check only' }));
    expect(screen.queryByTestId('push-waking')).not.toBeInTheDocument();
    act(() => { jest.advanceTimersByTime(4500); });
    expect(screen.getByTestId('push-waking')).toHaveTextContent('Waking the server');
    await act(async () => { fail(new Error('Network Error')); });
    expect(screen.getByTestId('push-error')).toHaveTextContent('Could not reach the server');
    expect(screen.queryByTestId('push-waking')).not.toBeInTheDocument();
    jest.useRealTimers();
  });

  it('still works when the setup summary cannot load', async () => {
    get.mockRejectedValue(apiErr(500));
    render(<PushCheckPage />);
    await waitFor(() => expect(screen.getByTestId('push-setup')).toHaveAttribute('data-tone', 'neutral'));
    expect(within(screen.getByTestId('push-setup')).getByText(/did not say/)).toBeInTheDocument();
  });
});
