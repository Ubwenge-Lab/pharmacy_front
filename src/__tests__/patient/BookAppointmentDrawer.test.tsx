import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { bookingStep, bookedWhen } from '@/lib/patientAppointments';

const mockGet = jest.fn();
const mockPost = jest.fn();
jest.mock('@/lib/api', () => ({
  __esModule: true,
  default: { get: (...a: unknown[]) => mockGet(...a), post: (...a: unknown[]) => mockPost(...a) },
}));
jest.mock('@/lib/notify', () => ({ notifySuccess: jest.fn(), notifyError: jest.fn() }));
jest.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (k: string, o?: any) => (typeof o === 'string' ? o : (o?.defaultValue ?? k).replace(/\{\{(\w+)\}\}/g, (_: string, n: string) => String(o?.[n] ?? ''))),
  }),
}));

import BookAppointmentDrawer from '@/components/patient/BookAppointmentDrawer';

describe('bookingStep', () => {
  it('advances hospital, doctor, time, reason, then ready', () => {
    const v = { hospitalId: '', doctorId: '', slot: '', reason: '' };
    expect(bookingStep(v)).toBe(1);
    expect(bookingStep({ ...v, hospitalId: 'h' })).toBe(2);
    expect(bookingStep({ ...v, hospitalId: 'h', doctorId: 'd' })).toBe(3);
    expect(bookingStep({ ...v, hospitalId: 'h', doctorId: 'd', slot: '09:00' })).toBe(4);
    expect(bookingStep({ hospitalId: 'h', doctorId: 'd', slot: '09:00', reason: '  ' })).toBe(4);
    expect(bookingStep({ hospitalId: 'h', doctorId: 'd', slot: '09:00', reason: 'BP' })).toBe(5);
  });
  it('formats the booked time with the slot', () => {
    expect(bookedWhen('2030-01-14', '09:30')).toMatch(/14 Jan, 09:30$/);
    expect(bookedWhen('nope', '09:30')).toBe('nope 09:30');
  });
});

describe('BookAppointmentDrawer success moment', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockGet.mockImplementation((url: string) => {
      if (url === '/hospitals') return Promise.resolve({ data: [{ id: 'h1', name: 'CHUK' }] });
      if (url === '/hospitals/h1/doctors') return Promise.resolve({ data: [{ id: 'd1', firstName: 'Jane', lastName: 'Doe', specialization: 'GP' }] });
      if (url === '/hospitals/h1/consultation-fee') return Promise.resolve({ data: { consultationFee: 5000 } });
      if (url === '/doctors/d1/slots') return Promise.resolve({ data: { slots: ['23:30'] } });
      return Promise.resolve({ data: [] });
    });
    mockPost.mockResolvedValue({ data: {} });
  });

  it('shows the confirmation, refreshes the list at once and closes only on Done', async () => {
    const onBooked = jest.fn();
    const onClose = jest.fn();
    render(<BookAppointmentDrawer open onClose={onClose} onBooked={onBooked} />);
    expect(screen.getByText('Step 1 of 4: Hospital')).toBeTruthy();
    await waitFor(() => expect(screen.getByRole('option', { name: 'CHUK' })).toBeTruthy());
    fireEvent.change(screen.getByLabelText('Hospital'), { target: { value: 'h1' } });
    await waitFor(() => expect(screen.getByRole('option', { name: /Dr\. Jane Doe/ })).toBeTruthy());
    fireEvent.change(screen.getByLabelText('Doctor'), { target: { value: 'd1' } });
    // slots for today may be in the past depending on the clock; pick a future day
    fireEvent.click(screen.getAllByRole('button', { pressed: false }).find((b) => /\d/.test(b.textContent ?? '') && b.getAttribute('aria-pressed') !== null && !/:/.test(b.textContent ?? ''))!);
    const slot = await screen.findByRole('button', { name: '23:30' });
    fireEvent.click(slot);
    fireEvent.change(screen.getByLabelText('Reason for the visit'), { target: { value: 'Follow-up' } });
    expect(screen.getByText('Ready to book')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Book appointment' }));
    await screen.findByText('You are booked in');
    expect(mockPost).toHaveBeenCalledWith('/appointments/book', expect.any(Object));
    expect(onBooked).toHaveBeenCalledTimes(1);
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByText(/paid in cash at the hospital/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Done' }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
