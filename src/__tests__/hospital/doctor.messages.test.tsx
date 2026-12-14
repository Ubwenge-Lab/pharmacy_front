import React from 'react';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';

jest.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string, v?: string | Record<string, unknown>) => typeof v === 'string' ? v : key }),
}));
jest.mock('@/lib/api', () => {
  const apiObj = { get: jest.fn(), post: jest.fn(), patch: jest.fn() };
  return { __esModule: true, default: apiObj, api: apiObj, unwrapData: jest.fn((d: any) => Array.isArray(d) ? d : (d?.data ?? [])), authApi: { changePassword: jest.fn() } };
});
jest.mock('@heroicons/react/24/outline', () => {
  const i = () => <span />;
  return { MagnifyingGlassIcon: i, ChatBubbleLeftRightIcon: i, ArrowPathIcon: i, PaperAirplaneIcon: i };
});

const mockReplace = jest.fn();
let mockAppointmentParam: string | null = null;
jest.mock('next/navigation', () => ({
  useRouter: () => ({ replace: mockReplace }),
  useSearchParams: () => ({ get: () => mockAppointmentParam }),
}));
// The thread itself needs a socket; it is covered by the lib tests and the live two-account check.
jest.mock('@/components/chat/ChatThread', () => ({
  __esModule: true,
  default: ({ appointmentId, title }: { appointmentId: string; title: string }) => <div data-testid="thread">{title}:{appointmentId}</div>,
}));

import api from '@/lib/api';
import DoctorMessagesPage from '@/app/hospital/doctor/messages/page';

const mockGet = api.get as jest.Mock;

const appt = (id: string, first: string, status = 'SCHEDULED') => ({
  id, status, date: new Date().toISOString(), reason: 'Checkup', patient: { firstName: first, lastName: 'Test' },
});

beforeEach(() => { jest.clearAllMocks(); mockAppointmentParam = null; });

describe('DoctorMessagesPage', () => {
  test('shows loading skeleton while fetching', () => {
    mockGet.mockReturnValue(new Promise(() => {}));
    const { container } = render(<DoctorMessagesPage />);
    expect(container.querySelectorAll('.animate-pulse').length).toBeGreaterThan(0);
  });

  test('loads the doctor\'s appointments as conversations', async () => {
    mockGet.mockResolvedValue({ data: [appt('a1', 'Alice'), appt('a2', 'Bob')] });
    render(<DoctorMessagesPage />);
    await waitFor(() => expect(screen.getByText('Alice Test')).toBeTruthy());
    expect(mockGet).toHaveBeenCalledWith('/appointments');
    expect(screen.getByText(/End of conversations - 2 of 2/)).toBeTruthy();
  });

  test('cancelled and no-show appointments are not conversations', async () => {
    mockGet.mockResolvedValue({ data: [appt('a1', 'Alice'), appt('a2', 'Bob', 'CANCELLED'), appt('a3', 'Cara', 'NO_SHOW')] });
    render(<DoctorMessagesPage />);
    await waitFor(() => screen.getByText('Alice Test'));
    expect(screen.queryByText('Bob Test')).toBeNull();
    expect(screen.queryByText('Cara Test')).toBeNull();
  });

  test('selecting a conversation puts it in the URL', async () => {
    mockGet.mockResolvedValue({ data: [appt('a1', 'Alice')] });
    render(<DoctorMessagesPage />);
    fireEvent.click(await screen.findByText('Alice Test'));
    expect(mockReplace).toHaveBeenCalledWith('/hospital/doctor/messages?appointment=a1', { scroll: false });
  });

  test('opens the thread named by ?appointment=', async () => {
    mockAppointmentParam = 'a1';
    mockGet.mockResolvedValue({ data: [appt('a1', 'Alice')] });
    render(<DoctorMessagesPage />);
    await waitFor(() => expect(screen.getByTestId('thread').textContent).toBe('Alice Test:a1'));
  });

  test('says so when the list cannot load, and offers retry', async () => {
    mockGet.mockRejectedValue(new Error('Network error'));
    render(<DoctorMessagesPage />);
    await waitFor(() => expect(screen.getByText('Retry')).toBeTruthy());
  });
});
