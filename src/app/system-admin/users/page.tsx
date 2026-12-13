'use client';

import { useEffect, useState } from 'react';
import api from '@/lib/api';
import toast from 'react-hot-toast';

interface User {
  id: string;
  email: string;
  role: string;
  isActive: boolean;
  isVerified: boolean;
  createdAt: string;
  firstName?: string;
  lastName?: string;
}

export default function UserManagementPage() {
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
  const fetchUsers = async () => {
  try {
  const { data } = await api.get('/system-admin/users');
  setUsers(data);
  } catch (error) {
  toast.error('Failed to load users');
  } finally {
  setLoading(false);
  }
  };
  fetchUsers();
  }, []);

  return (
  <div className="space-y-6">
  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
  <div>
  <h1 className="font-display text-[19px] tracking-[-0.01em] text-ink">User Management</h1>
  <p className="text-sm text-muted mt-1">Manage platform users, roles, and administrative access.</p>
  </div>
  </div>

  <div className="bg-tile rounded-tile shadow-sm border border-rule overflow-hidden">
  {loading ? (
  <div className="p-8 text-center text-muted">Loading users...</div>
  ) : (
  <div className="overflow-x-auto">
  <table className="w-full text-left border-collapse">
  <thead>
  <tr className="bg-canvas border-b border-rule">
  <th className="p-4 text-sm font-semibold text-muted">Name</th>
  <th className="p-4 text-sm font-semibold text-muted">Email</th>
  <th className="p-4 text-sm font-semibold text-muted">Role</th>
  <th className="p-4 text-sm font-semibold text-muted">Status</th>
  <th className="p-4 text-sm font-semibold text-muted">Joined</th>
  </tr>
  </thead>
  <tbody className="divide-y divide-rule">
  {users.map((u) => (
  <tr key={u.id} className="hover:bg-canvas transition-colors">
  <td className="p-4 text-sm text-ink font-medium">
  {u.firstName || u.lastName ? `${u.firstName || ''} ${u.lastName || ''}` : '-'}
  </td>
  <td className="p-4 text-sm text-muted">{u.email}</td>
  <td className="p-4 text-sm">
  <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-wash text-action">
  {u.role.replace('_', ' ')}
  </span>
  </td>
  <td className="p-4 text-sm">
  {u.isActive ? (
  <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-wash text-action">Active</span>
  ) : (
  <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-accent-wash text-accent">Inactive</span>
  )}
  </td>
  <td className="p-4 text-sm text-muted">
  {new Date(u.createdAt).toLocaleDateString()}
  </td>
  </tr>
  ))}
  {users.length === 0 && (
  <tr>
  <td colSpan={5} className="p-8 text-center text-muted">
  No users found.
  </td>
  </tr>
  )}
  </tbody>
  </table>
  </div>
  )}
  </div>
  </div>
  );
}
