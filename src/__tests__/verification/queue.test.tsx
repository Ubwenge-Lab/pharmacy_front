import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import api from '@/lib/api';
import VerificationQueue from '@/components/verification/VerificationQueue';
import { initI18n } from './testkit';
import type { ReviewDocument } from '@/lib/verification';

jest.mock('@/lib/api', () => ({ __esModule: true, default: { get: jest.fn(), post: jest.fn() } }));

beforeAll(initI18n);
beforeEach(() => jest.clearAllMocks());

const row = (n: number, over: Partial<ReviewDocument> = {}): ReviewDocument => ({
  id: `d${n}`,
  docType: 'SECTOR_LICENCE',
  status: 'PENDING_REVIEW',
  contentType: 'application/pdf',
  sizeBytes: 2048,
  issuer: null,
  referenceNumber: null,
  expiresAt: null,
  rejectionReason: null,
  reviewedAt: null,
  createdAt: '2026-12-01T10:00:00.000Z',
  subjectType: 'PHARMACY',
  subjectId: `p${n}`,
  subjectName: `Pharmacy ${n}`,
  ...over,
});
const ok = (items: ReviewDocument[], total: number, next?: string) => ({
  data: items,
  headers: { 'x-total-count': String(total), ...(next ? { 'x-next-cursor': next } : {}) },
});

describe('verification queue', () => {
  it('starts on PENDING_REVIEW, shows the true total and links each row to its subject', async () => {
    (api.get as jest.Mock).mockResolvedValue(ok([row(1), row(2)], 130, 'c1'));
    render(<VerificationQueue />);
    expect(await screen.findByText('Pharmacy 1')).toBeInTheDocument();
    expect(api.get).toHaveBeenCalledWith('/super-admin/verification/documents', {
      params: { status: 'PENDING_REVIEW', limit: 50 },
    });
    expect(screen.getByTestId('queue-count')).toHaveTextContent('Showing 2 of 130');
    expect(screen.getByRole('link', { name: /Pharmacy 1/ })).toHaveAttribute('href', '/super-admin/verification/PHARMACY/p1');
  });

  it('loads the next page with X-Next-Cursor and hides the button on the last page', async () => {
    (api.get as jest.Mock)
      .mockResolvedValueOnce(ok([row(1)], 2, 'c1'))
      .mockResolvedValueOnce(ok([row(2)], 2));
    render(<VerificationQueue />);
    fireEvent.click(await screen.findByRole('button', { name: 'Load more' }));
    expect(await screen.findByText('Pharmacy 2')).toBeInTheDocument();
    expect((api.get as jest.Mock).mock.calls[1][1].params).toMatchObject({ cursor: 'c1', status: 'PENDING_REVIEW' });
    expect(screen.getByText('Pharmacy 1')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Load more' })).toBeNull();
    expect(screen.getByTestId('queue-count')).toHaveTextContent('Showing 2 of 2');
  });

  it('keeps the loaded rows and says so when a later page fails', async () => {
    (api.get as jest.Mock).mockResolvedValueOnce(ok([row(1)], 2, 'c1')).mockRejectedValueOnce(new Error('x'));
    render(<VerificationQueue />);
    fireEvent.click(await screen.findByRole('button', { name: 'Load more' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not load more');
    expect(screen.getByText('Pharmacy 1')).toBeInTheDocument();
  });

  it('refetches from the first page when the filters change', async () => {
    (api.get as jest.Mock).mockResolvedValue(ok([row(1)], 1));
    render(<VerificationQueue />);
    await screen.findByText('Pharmacy 1');
    fireEvent.change(screen.getByLabelText('Status'), { target: { value: 'REJECTED' } });
    await waitFor(() =>
      expect(api.get).toHaveBeenLastCalledWith('/super-admin/verification/documents', { params: { status: 'REJECTED', limit: 50 } }),
    );
    fireEvent.change(screen.getByLabelText('Applies to'), { target: { value: 'BRANCH' } });
    await waitFor(() =>
      expect(api.get).toHaveBeenLastCalledWith('/super-admin/verification/documents', {
        params: { status: 'REJECTED', subjectType: 'BRANCH', limit: 50 },
      }),
    );
  });

  it('shows an empty state and an error state with retry', async () => {
    (api.get as jest.Mock).mockResolvedValueOnce(ok([], 0)).mockRejectedValueOnce(new Error('x')).mockResolvedValueOnce(ok([row(1)], 1));
    render(<VerificationQueue />);
    expect(await screen.findByText('No documents match these filters.')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Status'), { target: { value: 'EXPIRED' } });
    fireEvent.click(await screen.findByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('Pharmacy 1')).toBeInTheDocument();
  });
});
