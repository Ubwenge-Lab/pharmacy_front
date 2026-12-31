import React from 'react';
import { render, screen, act } from '@testing-library/react';

jest.mock('react-i18next', () => {
  const { en } = jest.requireActual('@/lib/i18n/en');
  const look = (k: string): string | undefined => k.split('.').reduce((o: any, p) => (o == null ? o : o[p]), en as any);
  return { useTranslation: () => ({ t: (k: string) => String(look(k) ?? k), i18n: { language: 'en' } }) };
});

import JoinVideoButton from '@/components/patient/JoinVideoButton';
import { splitAppointments } from '@/lib/patientAppointments';
import { classifyRoomError, externalApiUrl, hintWindow, shouldSuggestAudioOnly } from '@/lib/telemedicine';

afterEach(() => jest.useRealTimers());

describe('JoinVideoButton', () => {
  test('is disabled with a countdown before the window, then becomes a link', () => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date('2026-12-28T08:40:00.000Z'));
    render(<JoinVideoButton appointmentId="a1" date="2026-12-28T11:00:00.000Z" />);
    expect(screen.getByRole('button', { name: 'Join video visit' })).toBeDisabled();
    expect(screen.getByText('05:00')).toBeInTheDocument();
    act(() => {
      jest.advanceTimersByTime(5 * 60_000 + 1000);
    });
    expect(screen.getByRole('link', { name: 'Join video visit' })).toHaveAttribute('href', '/patient/consultation/a1');
  });

  test('startsAt (the real instant) wins over the stored wall clock date', () => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date('2026-12-28T08:40:00.000Z'));
    render(<JoinVideoButton appointmentId="a1" date="2026-12-28T11:00:00.000Z" startsAt="2026-12-28T10:00:00.000Z" />);
    expect(screen.getByText('01:05:00')).toBeInTheDocument(); // opens 09:45Z, not 08:45Z
  });

  test('disappears after the window', () => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date('2026-12-28T11:00:00.000Z'));
    const { container } = render(<JoinVideoButton appointmentId="a1" date="2026-12-28T11:00:00.000Z" />);
    expect(container).toBeEmptyDOMElement();
  });
});

describe('helpers', () => {
  test('an online visit that already started is still upcoming; an in-person one is not', () => {
    // 09:00 Kigali is 07:00Z; at 07:10Z the visit started 10 minutes ago
    const now = new Date('2026-12-28T07:10:00.000Z');
    const list = [
      { id: 'o', date: '2026-12-28T09:00:00.000Z', startsAt: '2026-12-28T07:00:00.000Z', status: 'SCHEDULED', type: 'ONLINE' },
      { id: 'p', date: '2026-12-28T09:00:00.000Z', startsAt: '2026-12-28T07:00:00.000Z', status: 'SCHEDULED', type: 'IN_PERSON' },
    ];
    const { upcoming, earlier } = splitAppointments(list, now);
    expect(upcoming.map((x) => x.id)).toEqual(['o']);
    expect(earlier.map((x) => x.id)).toEqual(['p']);
  });
  test('hintWindow uses 15 minutes before and 90 after', () => {
    expect(hintWindow('2026-12-28T07:00:00.000Z')).toEqual({ opensAt: '2026-12-28T06:45:00.000Z', closesAt: '2026-12-28T08:30:00.000Z' });
  });
  test('script URL: JaaS uses the app id, unknown domains fall back to public', () => {
    expect(externalApiUrl({ provider: 'jaas', domain: '8x8.vc', roomName: 'vpaas-magic-cookie-x/room' })).toBe('https://8x8.vc/vpaas-magic-cookie-x/external_api.js');
    expect(externalApiUrl({ provider: 'jitsi-public', domain: 'evil.example', roomName: 'r' })).toBe('https://meet.jit.si/external_api.js');
  });
  test('error classification reads nested Nest bodies', () => {
    expect(classifyRoomError({ response: { status: 403, data: { message: { code: 'TELEMEDICINE_NOT_OPEN', opensAt: 'x' } } } })).toMatchObject({ kind: 'not_open', opensAt: 'x' });
  });
  test('slow networks and data saver suggest audio only', () => {
    expect(shouldSuggestAudioOnly({ connection: { effectiveType: '3g' } })).toBe(true);
    expect(shouldSuggestAudioOnly({ connection: { effectiveType: '4g', saveData: true } })).toBe(true);
    expect(shouldSuggestAudioOnly({ connection: { effectiveType: '4g' } })).toBe(false);
    expect(shouldSuggestAudioOnly({})).toBe(false);
  });
});
