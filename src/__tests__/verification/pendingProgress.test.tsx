import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';

jest.mock('@/lib/api', () => ({ __esModule: true, default: { get: jest.fn() } }));
jest.mock('next/link', () => ({ __esModule: true, default: ({ children, href, ...rest }: any) => <a href={href} {...rest}>{children}</a> }));

import { initI18n } from './testkit';
import api from '@/lib/api';
import UploadDocumentsCta from '@/components/verification/UploadDocumentsCta';
import DocumentCompleteness from '@/components/super-admin/DocumentCompleteness';

beforeAll(initI18n);
const get = api.get as jest.Mock;
const slot = (docType: string, required: boolean, status?: string) => ({ docType, required, document: status ? { status } : null });

describe('pending page progress', () => {
  test('counts required slots with a document waiting or accepted', async () => {
    get.mockResolvedValue({
      data: [{ slots: [slot('RDB_FULL_REGISTRATION', true, 'PENDING_REVIEW'), slot('SECTOR_LICENCE', true, 'REJECTED'), slot('OWNER_ID_OR_PASSPORT', true), slot('RDB_CERTIFICATE', false, 'ACCEPTED')] }],
    });
    render(<UploadDocumentsCta href="/pharmacy/verification" />);
    expect(await screen.findByText('1 of 3 required documents uploaded')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Upload your documents' })).toHaveAttribute('href', '/pharmacy/verification');
  });
  test('stays quiet when the checklist cannot be read', async () => {
    get.mockRejectedValue(new Error('offline'));
    render(<UploadDocumentsCta href="/x" />);
    await waitFor(() => expect(get).toHaveBeenCalled());
    expect(screen.queryByTestId('uploaded-progress')).toBeNull();
    expect(screen.getByRole('link', { name: 'Upload your documents' })).toBeInTheDocument();
  });
});

describe('super-admin completeness chip', () => {
  test('shows the chip, plain-text sentence and review link', () => {
    render(
      <DocumentCompleteness
        subjectType="PHARMACY"
        subjectId="p1"
        value={{ requiredTotal: 3, requiredAccepted: 2, missing: [], pendingReview: ['SECTOR_LICENCE'], rejectedOrExpired: [], complete: false }}
      />,
    );
    expect(screen.getByText('2/3 documents')).toBeInTheDocument();
    expect(screen.getByText('2 of 3 required documents accepted; 1 waiting for review')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Review documents' })).toHaveAttribute('href', '/super-admin/verification/PHARMACY/p1');
  });
  test('renders nothing when the field is absent', () => {
    const { container } = render(<DocumentCompleteness subjectType="PHARMACY" subjectId="p1" value={undefined} />);
    expect(container).toBeEmptyDOMElement();
  });
});
