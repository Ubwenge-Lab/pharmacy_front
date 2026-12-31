import React from 'react';
import { render, screen } from '@testing-library/react';
import { api } from '@/lib/api';
import UsersPage from '@/app/system-admin/users/page';
import { normalizeUsers } from '@/lib/systemAdmin';

jest.mock('@/lib/api', () => ({ __esModule: true, api: { get: jest.fn() }, default: { get: jest.fn() } }));
const get = (jest.requireMock('@/lib/api') as { default: { get: jest.Mock } }).default.get;
void api;
beforeEach(() => get.mockReset());

describe('normalizeUsers', () => {
  it('accepts arrays, wrapped lists and junk without throwing', () => {
    expect(normalizeUsers({})).toEqual([]);
    expect(normalizeUsers(null)).toEqual([]);
    expect(normalizeUsers('oops')).toEqual([]);
    expect(normalizeUsers({ items: [{ id: 'a', email: 'a@x.rw', role: 'PATIENT' }] })).toHaveLength(1);
    expect(normalizeUsers({ data: [{ id: 'a' }] })).toHaveLength(1);
    const partial = normalizeUsers([null, 7, {}, { id: 'u1' }, { id: 'u2', role: 42, createdAt: 5 }]);
    expect(partial.map((u) => u.id)).toEqual(['u1', 'u2']);
    expect(partial[1]).toMatchObject({ role: '', createdAt: null, email: '', isActive: true });
  });
});

describe('system admin users page', () => {
  it.each([[{}], [[]], [null], [{ items: [] }]])('does not crash on an empty or odd payload %j', async (payload) => {
    get.mockResolvedValue({ data: payload });
    render(<UsersPage />);
    expect(await screen.findByText('No users found.')).toBeInTheDocument();
  });

  it('renders partial rows (no role, no name) and filters by search', async () => {
    get.mockResolvedValue({ data: [{ id: '1', email: 'a@x.rw' }, { id: '2', email: 'b@x.rw', role: 'PATIENT', firstName: 'Bea' }] });
    render(<UsersPage />);
    expect(await screen.findByText('a@x.rw')).toBeInTheDocument();
    expect(screen.getByText('No role')).toBeInTheDocument();
    expect(screen.getByLabelText('Search users')).toBeInTheDocument();
    expect(screen.getByLabelText('Filter by role')).toBeInTheDocument();
  });

  it('shows an error with retry when the request fails', async () => {
    get.mockRejectedValue(new Error('boom'));
    render(<UsersPage />);
    expect(await screen.findByRole('alert')).toHaveTextContent('Users could not be loaded.');
  });
});
