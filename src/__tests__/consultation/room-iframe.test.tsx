import React from 'react';
import { render, screen, waitFor, act, fireEvent } from '@testing-library/react';

jest.mock('next/navigation', () => ({
  useRouter: () => ({ push: jest.fn(), replace: jest.fn(), back: jest.fn() }),
}));

let mockRole = 'DOCTOR';
jest.mock('@/context/AuthContext', () => ({
  useAuth: () => ({ user: { id: 'user-123', role: mockRole } }),
}));

jest.mock('react-i18next', () => {
  const { en } = jest.requireActual('@/lib/i18n/en');
  const look = (k: string): string | undefined => k.split('.').reduce((o: any, p) => (o == null ? o : o[p]), en as any);
  return {
    useTranslation: () => ({
      t: (k: string, o?: Record<string, string>) => String(look(k) ?? k).replace(/\{\{(\w+)\}\}/g, (_: string, n: string) => o?.[n] ?? ''),
      i18n: { language: 'en' },
    }),
  };
});
const mockReport = jest.fn();
jest.mock('@/lib/videoErrorReport', () => ({ reportVideoScriptFailure: (...a: unknown[]) => mockReport(...a) }));
jest.mock('react-hot-toast', () => ({ __esModule: true, default: { success: jest.fn(), error: jest.fn() } }));
jest.mock('@/lib/api', () => ({ __esModule: true, default: { get: jest.fn(), post: jest.fn() } }));
jest.mock('lucide-react', () => {
  const i = () => <span />;
  return { ArrowLeft: i, CheckCircle2: i, Loader2: i, ShieldAlert: i, VideoOff: i, Mic: i, Clock: i };
});

import api from '@/lib/api';
import DoctorPage from '@/app/hospital/consultation/[id]/page';
import PatientPage from '@/app/patient/consultation/[id]/page';

const mockGet = api.get as jest.Mock;
const mockPost = api.post as jest.Mock;

/** A stand-in for the real IFrame API: records options and commands, lets the test fire events. */
class MockJitsi {
  static instances: MockJitsi[] = [];
  domain: string;
  options: any;
  commands: unknown[][] = [];
  handlers: Record<string, Array<(p?: any) => void>> = {};
  disposed = false;
  videoMuted = false;
  constructor(domain: string, options: any) {
    this.domain = domain;
    this.options = options;
    MockJitsi.instances.push(this);
  }
  addEventListener(name: string, fn: (p?: any) => void) {
    (this.handlers[name] ||= []).push(fn);
  }
  executeCommand(...args: unknown[]) {
    this.commands.push(args);
  }
  isVideoMuted() {
    return Promise.resolve(this.videoMuted);
  }
  dispose() {
    this.disposed = true;
  }
  emit(name: string, payload?: any) {
    act(() => (this.handlers[name] || []).forEach((fn) => fn(payload)));
  }
}
const last = () => MockJitsi.instances[MockJitsi.instances.length - 1];

const PUBLIC_ROOM = {
  provider: 'jitsi-public', domain: 'meet.jit.si', roomName: 'room-xyz', jitsiUrl: 'https://meet.jit.si/room-xyz', jwt: null,
  role: 'moderator', window: { opensAt: '2026-12-28T08:45:00.000Z', closesAt: '2026-12-28T10:30:00.000Z' },
  lobbyRequired: true, recordingAllowed: false,
  appointmentId: 'appt-abc', appointmentType: 'ONLINE', patientName: 'Alice P', doctorName: 'Dr. Smith', reason: 'Checkup',
};
const JAAS_ROOM = { ...PUBLIC_ROOM, provider: 'jaas', domain: '8x8.vc', roomName: 'vpaas-magic-cookie-abc123/roomhash', jwt: 'tok.en.value' };

const renderPage = async (Page: any = DoctorPage) => {
  await act(async () => {
    render(<Page params={{ id: 'appt-abc' }} />);
  });
};

/** Press Join on the device check and let the (mock) script finish loading. */
const joinRoom = async () => {
  fireEvent.click(await screen.findByRole('button', { name: 'Join the consultation' }));
  await waitFor(() => expect(document.querySelector('script[src*="external_api"]')).not.toBeNull());
  await act(async () => {
    (document.querySelector('script[src*="external_api"]') as any).onload();
  });
  await waitFor(() => expect(MockJitsi.instances.length).toBeGreaterThan(0));
};

beforeEach(() => {
  (window as any).JitsiMeetExternalAPI = MockJitsi;
  MockJitsi.instances = [];
  document.querySelectorAll('script[src*="external_api"]').forEach((el) => el.remove());
  jest.clearAllMocks();
  mockRole = 'DOCTOR';
  mockPost.mockResolvedValue({ data: {} });
  sessionStorage.clear();
});
afterEach(() => {
  jest.useRealTimers();
});

const leavePosts = () => mockPost.mock.calls.filter((c) => c[1]?.action === 'LEAVE');
const joinPosts = () => mockPost.mock.calls.filter((c) => c[1]?.action === 'JOIN');

describe('join flow', () => {
  test('public Jitsi: loads meet.jit.si API, no token, locked-down options', async () => {
    mockGet.mockResolvedValue({ data: PUBLIC_ROOM });
    await renderPage();
    await joinRoom();
    expect(document.querySelector('script[src="https://meet.jit.si/external_api.js"]')).not.toBeNull();
    const room = last();
    expect(room.domain).toBe('meet.jit.si');
    expect(room.options.roomName).toBe('room-xyz');
    expect(room.options).not.toHaveProperty('jwt');
    const cfg = room.options.configOverwrite;
    expect(cfg.prejoinConfig).toEqual({ enabled: false });
    expect(cfg.disableDeepLinking).toBe(true);
    expect(cfg.disableInviteFunctions).toBe(true);
    expect(cfg.subject).toBe('E-Vuze consultation');
    expect(cfg.toolbarButtons).toEqual(expect.arrayContaining(['microphone', 'camera', 'desktop', 'chat', 'raisehand', 'tileview', 'hangup', 'settings', 'fullscreen']));
    for (const banned of ['recording', 'livestreaming', 'sharedvideo', 'invite', 'security']) expect(cfg.toolbarButtons).not.toContain(banned);
  });

  test('JaaS: loads 8x8.vc/<appId>/external_api.js and passes the token', async () => {
    mockGet.mockResolvedValue({ data: JAAS_ROOM });
    await renderPage();
    await joinRoom();
    expect(document.querySelector('script[src="https://8x8.vc/vpaas-magic-cookie-abc123/external_api.js"]')).not.toBeNull();
    expect(last().domain).toBe('8x8.vc');
    expect(last().options.jwt).toBe('tok.en.value');
    expect(last().options.roomName).toBe('vpaas-magic-cookie-abc123/roomhash');
  });

  test('a patient does not get the desktop-share button', async () => {
    mockRole = 'PATIENT';
    mockGet.mockResolvedValue({ data: { ...PUBLIC_ROOM, role: 'participant' } });
    await renderPage(PatientPage);
    await joinRoom();
    expect(last().options.configOverwrite.toolbarButtons).not.toContain('desktop');
  });

  test('device check choices become the starting state', async () => {
    mockGet.mockResolvedValue({ data: PUBLIC_ROOM });
    await renderPage();
    fireEvent.click(await screen.findByRole('switch', { name: /Microphone on/ }));
    fireEvent.click(screen.getByRole('switch', { name: /Audio only/ }));
    await joinRoom();
    const cfg = last().options.configOverwrite;
    expect(cfg.startWithAudioMuted).toBe(true);
    expect(cfg.startAudioOnly).toBe(true);
    expect(cfg.startWithVideoMuted).toBe(true);
  });

  test('asks the server for a fresh room (new token) on every join', async () => {
    mockGet.mockResolvedValueOnce({ data: JAAS_ROOM }).mockResolvedValueOnce({ data: { ...JAAS_ROOM, jwt: 'second.token' } });
    await renderPage();
    expect(mockGet).toHaveBeenCalledTimes(1);
    await joinRoom();
    expect(mockGet).toHaveBeenCalledTimes(2);
    expect(last().options.jwt).toBe('second.token');
  });

  test('suggests audio only on a slow network', async () => {
    Object.defineProperty(navigator, 'connection', { configurable: true, value: { effectiveType: '2g', saveData: false } });
    mockGet.mockResolvedValue({ data: PUBLIC_ROOM });
    await renderPage();
    expect(await screen.findByRole('switch', { name: /Audio only/ })).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByText(/connection looks slow/i)).toBeInTheDocument();
    Object.defineProperty(navigator, 'connection', { configurable: true, value: undefined });
  });
});

describe('lobby', () => {
  test('doctor turns the lobby on, then admits and denies from the in-app bar', async () => {
    mockGet.mockResolvedValue({ data: PUBLIC_ROOM });
    await renderPage();
    await joinRoom();
    last().emit('videoConferenceJoined', { id: 'me' });
    last().emit('participantRoleChanged', { id: 'me', role: 'moderator' });
    expect(last().commands).toContainEqual(['toggleLobby', true]);
    expect(screen.queryByText(/waiting room could not be turned on/i)).not.toBeInTheDocument();

    last().emit('knockingParticipantFound', { participant: { id: 'p1', name: 'Alice P' } });
    expect(await screen.findByText('Alice P is waiting to join')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Admit' }));
    expect(last().commands).toContainEqual(['answerKnockingParticipant', 'p1', true]);
    expect(screen.queryByText('Alice P is waiting to join')).not.toBeInTheDocument();

    last().emit('knockingParticipantFound', { participant: { id: 'p2', name: 'Someone' } });
    fireEvent.click(await screen.findByRole('button', { name: 'Deny' }));
    expect(last().commands).toContainEqual(['answerKnockingParticipant', 'p2', false]);
  });

  test('when no moderator role arrives, the doctor sees a calm note and the call is not blocked', async () => {
    jest.useFakeTimers();
    mockGet.mockResolvedValue({ data: PUBLIC_ROOM });
    await renderPage();
    fireEvent.click(await screen.findByRole('button', { name: 'Join the consultation' }));
    await act(async () => {
      await Promise.resolve();
    });
    await act(async () => {
      (document.querySelector('script[src*="external_api"]') as any).onload();
    });
    last().emit('videoConferenceJoined', { id: 'me' });
    act(() => {
      jest.advanceTimersByTime(5100);
    });
    expect(screen.getByRole('note')).toHaveTextContent(/waiting room could not be turned on/i);
    expect(screen.getByRole('button', { name: 'Leave call' })).toBeEnabled();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  test('if the command itself throws, the note shows without an error', async () => {
    mockGet.mockResolvedValue({ data: PUBLIC_ROOM });
    await renderPage();
    await joinRoom();
    last().executeCommand = () => {
      throw new Error('not allowed');
    };
    last().emit('videoConferenceJoined', { id: 'me' });
    expect(screen.getByRole('note')).toBeInTheDocument();
  });

  test('patient sees a friendly waiting state, then connects when admitted', async () => {
    mockRole = 'PATIENT';
    mockGet.mockResolvedValue({ data: { ...PUBLIC_ROOM, role: 'participant' } });
    await renderPage(PatientPage);
    await joinRoom();
    expect(screen.getAllByText('Waiting for your doctor to let you in').length).toBeGreaterThan(0);
    expect(screen.queryByRole('button', { name: 'Admit' })).not.toBeInTheDocument();
    last().emit('videoConferenceJoined', { id: 'pat' });
    expect(last().commands).not.toContainEqual(['toggleLobby', true]);
    expect(screen.queryByText('Waiting for your doctor to let you in')).not.toBeInTheDocument();
    last().emit('participantJoined', { id: 'doc' });
    expect(screen.getByText(/Connected/)).toBeInTheDocument();
  });
});

describe('slow joins', () => {
  test('the connecting cover goes away after a while so the video service can show its own prompts', async () => {
    jest.useFakeTimers();
    mockGet.mockResolvedValue({ data: PUBLIC_ROOM });
    await renderPage();
    fireEvent.click(await screen.findByRole('button', { name: 'Join the consultation' }));
    await act(async () => {
      await Promise.resolve();
    });
    await act(async () => {
      (document.querySelector('script[src*="external_api"]') as any).onload();
    });
    expect(screen.getByText('Connecting to the room…')).toBeInTheDocument();
    act(() => {
      jest.advanceTimersByTime(8100);
    });
    expect(screen.queryByText('Connecting to the room…')).not.toBeInTheDocument();
  });
});

describe('window and errors', () => {
  const notOpen = (opensAt: string) => ({
    response: { status: 403, data: { code: 'TELEMEDICINE_NOT_OPEN', opensAt, closesAt: '2026-12-28T10:30:00.000Z' } },
  });

  test('NOT_OPEN shows a live countdown, Kigali time and a note, and opens by itself', async () => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date('2026-12-28T08:44:00.000Z'));
    mockGet.mockRejectedValueOnce(notOpen('2026-12-28T08:45:00.000Z')).mockResolvedValue({ data: PUBLIC_ROOM });
    await act(async () => {
      render(<DoctorPage params={{ id: 'appt-abc' }} />);
    });
    expect(screen.getByText('Your visit opens soon')).toBeInTheDocument();
    expect(screen.getByRole('timer')).toHaveTextContent('01:00');
    act(() => {
      jest.advanceTimersByTime(5000);
    });
    expect(screen.getByRole('timer')).toHaveTextContent('00:55');
    // 08:45Z is 10:45 in Kigali, whatever the browser's own zone is
    expect(document.querySelector('time')).toHaveTextContent('Mon 28 Dec, 10:45');
    expect(screen.getByText('All visit times are shown in Kigali time (UTC+2).')).toBeInTheDocument();
    expect(mockGet).toHaveBeenCalledTimes(1);

    await act(async () => {
      jest.advanceTimersByTime(56_000);
    });
    expect(mockGet).toHaveBeenCalledTimes(2);
    expect(screen.getByRole('button', { name: 'Join the consultation' })).toBeInTheDocument();
  });

  test('CLOSED explains and links back to appointments', async () => {
    mockRole = 'PATIENT';
    mockGet.mockRejectedValue({ response: { status: 409, data: { code: 'TELEMEDICINE_CLOSED' } } });
    await renderPage(PatientPage);
    expect(await screen.findByText('This visit is closed')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Back to appointments/ })).toHaveAttribute('href', '/patient/appointments');
  });

  test('401 asks to sign in; a network failure offers retry', async () => {
    mockGet.mockRejectedValueOnce({ response: { status: 401, data: {} } });
    await renderPage();
    expect(await screen.findByText('Please sign in again')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Sign in' })).toHaveAttribute('href', '/login');
  });

  test('network failure then retry works', async () => {
    mockGet.mockRejectedValueOnce(new Error('Network Error')).mockResolvedValue({ data: PUBLIC_ROOM });
    await renderPage();
    expect(await screen.findByText('No connection')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByRole('button', { name: 'Join the consultation' })).toBeInTheDocument();
  });

  test('a NOT_OPEN answer at join time returns to the countdown', async () => {
    mockGet.mockResolvedValueOnce({ data: JAAS_ROOM }).mockRejectedValueOnce(notOpen(new Date(Date.now() + 3600_000).toISOString()));
    await renderPage();
    fireEvent.click(await screen.findByRole('button', { name: 'Join the consultation' }));
    expect(await screen.findByText('Your visit opens soon')).toBeInTheDocument();
  });
});

describe('video script failure', () => {
  test.each([['DOCTOR', DoctorPage], ['PATIENT', PatientPage]])('%s: provider outage shows the calm message, reports once, retry is rate limited', async (role, Page) => {
    mockRole = role as string;
    mockGet.mockResolvedValue({ data: JAAS_ROOM });
    await renderPage(Page);
    fireEvent.click(await screen.findByRole('button', { name: 'Join the consultation' }));
    await waitFor(() => expect(document.querySelector('script[src*="external_api"]')).not.toBeNull());
    await act(async () => {
      (document.querySelector('script[src*="external_api"]') as any).onerror();
    });
    expect(await screen.findByText('The video service is not answering right now')).toBeInTheDocument();
    expect(screen.getByText(/usually on the video provider/)).toBeInTheDocument();
    expect(mockReport).toHaveBeenCalledTimes(1);
    expect(mockReport).toHaveBeenCalledWith();
    const retry = screen.getByRole('button', { name: 'Try again' });
    fireEvent.click(retry);
    await waitFor(() => expect(document.querySelector('script[src*="external_api"]')).not.toBeNull());
    await act(async () => {
      (document.querySelector('script[src*="external_api"]') as any).onerror();
    });
    expect(mockReport).toHaveBeenCalledTimes(1);
    // Failing again right away: the button is back but cooling down, so it cannot be hammered.
    expect(await screen.findByRole('button', { name: 'Try again' })).toBeDisabled();
  });
});

describe('audio only, safety and leaving', () => {
  test('audio-only toggle in the call lowers quality and turns the camera off', async () => {
    mockGet.mockResolvedValue({ data: PUBLIC_ROOM });
    await renderPage();
    await joinRoom();
    fireEvent.click(screen.getByRole('switch', { name: 'Audio only' }));
    await waitFor(() => expect(last().commands).toContainEqual(['toggleVideo']));
    expect(last().commands).toContainEqual(['setVideoQuality', 180]);
    expect(sessionStorage.getItem('evuze.tele.audioOnly')).toBe('1');
    expect(screen.getByRole('switch', { name: 'Audio only: on' })).toBeInTheDocument();
  });

  test('a weak connection suggests audio only without forcing it', async () => {
    mockGet.mockResolvedValue({ data: PUBLIC_ROOM });
    await renderPage();
    await joinRoom();
    last().emit('connectionQualityChanged', { connectionQuality: 10 });
    expect(screen.getByText(/connection is weak/i)).toBeInTheDocument();
    expect(last().commands).not.toContainEqual(['toggleVideo']);
    fireEvent.click(screen.getByRole('button', { name: 'Switch to audio only' }));
    await waitFor(() => expect(last().commands).toContainEqual(['toggleVideo']));
  });

  test('there is no record button, only a not-recorded notice', async () => {
    mockGet.mockResolvedValue({ data: PUBLIC_ROOM });
    await renderPage();
    await joinRoom();
    expect(screen.getByText('This call is not recorded.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /record|livestream|stream/i })).not.toBeInTheDocument();
  });

  test('leave is confirmed, hangs up, and logs LEAVE exactly once', async () => {
    mockGet.mockResolvedValue({ data: PUBLIC_ROOM });
    let view: ReturnType<typeof render>;
    await act(async () => {
      view = render(<DoctorPage params={{ id: 'appt-abc' }} />);
    });
    await joinRoom();
    last().emit('videoConferenceJoined', { id: 'me' });
    expect(joinPosts()).toHaveLength(1);

    fireEvent.click(screen.getByRole('button', { name: 'Leave call' }));
    expect(screen.getByRole('alertdialog')).toHaveTextContent(/consultation stays open/i);
    fireEvent.click(screen.getByRole('button', { name: 'Leave' }));
    expect(last().commands).toContainEqual(['hangup']);
    last().emit('videoConferenceLeft');
    last().emit('readyToClose');
    window.dispatchEvent(new Event('pagehide'));
    view!.unmount();
    expect(leavePosts()).toHaveLength(1);
    expect(mockPost).toHaveBeenCalledWith('/appointments/appt-abc/consultation-session', { userId: 'user-123', role: 'DOCTOR', action: 'LEAVE' });
    expect(mockPost.mock.calls.some((c) => String(c[0]).endsWith('/consult'))).toBe(false);
  });

  test('closing the tab while in the call logs one LEAVE', async () => {
    mockGet.mockResolvedValue({ data: PUBLIC_ROOM });
    await renderPage();
    await joinRoom();
    last().emit('videoConferenceJoined', { id: 'me' });
    window.dispatchEvent(new Event('pagehide'));
    window.dispatchEvent(new Event('pagehide'));
    expect(leavePosts()).toHaveLength(1);
  });

  test('patient end screen offers Back to appointments', async () => {
    mockRole = 'PATIENT';
    mockGet.mockResolvedValue({ data: { ...PUBLIC_ROOM, role: 'participant' } });
    await renderPage(PatientPage);
    await joinRoom();
    last().emit('videoConferenceJoined', { id: 'pat' });
    last().emit('readyToClose');
    expect(await screen.findByText('Your video visit has ended')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Back to appointments' })).toHaveAttribute('href', '/patient/appointments');
    expect(leavePosts()).toHaveLength(1);
    expect(mockPost).toHaveBeenCalledWith(expect.any(String), expect.objectContaining({ role: 'PATIENT', action: 'LEAVE' }));
  });

  test('coming back after 10+ minutes away fetches a new token and rebuilds the room', async () => {
    mockGet.mockResolvedValueOnce({ data: JAAS_ROOM }).mockResolvedValueOnce({ data: JAAS_ROOM }).mockResolvedValueOnce({ data: { ...JAAS_ROOM, jwt: 'fresh.token' } });
    await renderPage();
    await joinRoom();
    const first = last();
    const now = Date.now();
    const spy = jest.spyOn(Date, 'now');
    spy.mockReturnValue(now);
    window.dispatchEvent(new Event('offline'));
    spy.mockReturnValue(now + 11 * 60_000);
    await act(async () => {
      window.dispatchEvent(new Event('online'));
    });
    await act(async () => {
      (document.querySelector('script[src*="external_api"]') as any)?.onload?.();
    });
    await waitFor(() => expect(MockJitsi.instances.length).toBe(2));
    expect(first.disposed).toBe(true);
    expect(last().options.jwt).toBe('fresh.token');
    spy.mockRestore();
  });
});
