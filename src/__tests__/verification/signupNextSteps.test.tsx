/**
 * Sign-up forms under the document-slot contract: no documents are sent, the "What happens next" panel
 * is built from response.verification (default list when absent), server errors are surfaced.
 */
import React from 'react';
import { render, screen, waitFor, fireEvent, within } from '@testing-library/react';

jest.mock('next/navigation', () => ({
  useRouter: () => ({ push: jest.fn(), replace: jest.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));
jest.mock('@/lib/api', () => ({ __esModule: true, default: { post: jest.fn(), put: jest.fn(), get: jest.fn() } }));
jest.mock('next/link', () => ({ __esModule: true, default: ({ children, href, ...rest }: any) => <a href={href} {...rest}>{children}</a> }));
jest.mock('react-hot-toast', () => {
  const fn = Object.assign(jest.fn(), { success: jest.fn(), error: jest.fn() });
  return { __esModule: true, default: fn, toast: fn };
});
jest.mock('@/components/shared/LanguageSwitcher', () => ({ __esModule: true, default: () => null }));
jest.mock('@/lib/features', () => ({ isPatientEnabled: () => true, checkAndSetDevMode: jest.fn() }));
jest.mock('@/context/AuthContext', () => ({
  useAuth: () => ({ user: { role: 'BRANCH_MANAGER', branchStatus: 'INVITED' }, logout: jest.fn() }),
}));

import toast from 'react-hot-toast';
import { initI18n } from './testkit';
import api from '@/lib/api';
import SignupPage from '@/app/signup/page';
import BranchPendingApprovalPage from '@/app/branch/pending-approval/page';

const post = api.post as jest.Mock;
const put = api.put as jest.Mock;
beforeAll(initI18n);
const get = api.get as jest.Mock;
const type = (label: string | RegExp, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });

function fill(kind: 'pharmacy' | 'hospital') {
  const N = kind === 'pharmacy' ? 'Pharmacy' : 'Hospital';
  type(`${N} name`, `Test ${N}`);
  type('Representative', 'Owner');
  type('Email', 'o@test.com');
  type('Phone', '0788000001');
  type('Address', 'KG 2 Ave');
  type('Date incorporated', '2020-01-15');
  type('Password', 'SecurePass1!');
  type('Confirm password', 'SecurePass1!');
}

beforeEach(() => {
  jest.clearAllMocks();
  get.mockRejectedValue(new Error('no'));
});

describe.each([['pharmacy'], ['hospital']] as const)('%s sign-up', (kind) => {
  beforeEach(() => window.history.pushState({}, '', `/signup?type=${kind}`));
  const labelName = kind === 'pharmacy' ? 'Pharmacy name' : 'Hospital name';

  test('has no file inputs and submits without documents', async () => {
    post.mockResolvedValue({ data: {} });
    render(<SignupPage />);
    await screen.findByLabelText(labelName);
    expect(document.querySelectorAll('input[type="file"]')).toHaveLength(0);
    fill(kind);
    fireEvent.click(screen.getByRole('button', { name: 'Submit for review' }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    const [url, body] = post.mock.calls[0];
    expect(url).toBe(`/auth/register/${kind}`);
    for (const k of ['rdbCertificate', 'pharmacyLicense', 'hospitalLicense', 'businessRegistration']) expect(body).not.toHaveProperty(k);
    expect(JSON.stringify(body)).not.toMatch(/base64/);
  });

  test('renders the next-step panel from response.verification', async () => {
    post.mockResolvedValue({
      data: {
        verification: { required: ['SECTOR_LICENCE'], optional: ['OTHER'], uploadPath: '/x', checklistPath: '/verification/me' },
      },
    });
    render(<SignupPage />);
    await screen.findByLabelText(labelName);
    fill(kind);
    fireEvent.click(screen.getByRole('button', { name: 'Submit for review' }));
    const panel = await screen.findByTestId('next-steps');
    expect(within(panel).getByText('What happens next')).toBeInTheDocument();
    const steps = within(panel).getAllByRole('listitem').filter((li) => li.closest('ol'));
    expect(steps.map((li) => li.textContent)).toEqual([
      expect.stringContaining('Verify your email'),
      expect.stringContaining('Sign in'),
      expect.stringContaining('Upload your documents'),
      expect.stringContaining('We review by hand'),
    ]);
    const slots = within(screen.getByTestId('next-steps-docs')).getAllByRole('listitem');
    expect(slots.map((li) => li.getAttribute('data-slot'))).toEqual(['SECTOR_LICENCE', 'OTHER']);
    expect(within(slots[0]).getByText('Required')).toBeInTheDocument();
    expect(within(slots[1]).getByText('Optional')).toBeInTheDocument();
    // Not signed in yet: the page is only reachable after sign-in, so the button starts at the sign-in page.
    expect(screen.getByRole('link', { name: /sign in to upload my documents/i })).toHaveAttribute('href', '/login');
    expect(screen.getByRole('link', { name: 'Enter verification code' })).toBeInTheDocument();
  });

  test('falls back to the contract default list when the field is missing', async () => {
    post.mockResolvedValue({ data: { message: 'ok' } });
    render(<SignupPage />);
    await screen.findByLabelText(labelName);
    fill(kind);
    fireEvent.click(screen.getByRole('button', { name: 'Submit for review' }));
    await screen.findByTestId('next-steps');
    const slots = within(screen.getByTestId('next-steps-docs')).getAllByRole('listitem').map((li) => li.getAttribute('data-slot'));
    expect(slots).toEqual(['RDB_FULL_REGISTRATION', 'SECTOR_LICENCE', 'OWNER_ID_OR_PASSPORT', 'NCSA_DATA_PROTECTION_CERT', 'RDB_CERTIFICATE']);
  });

  test('surfaces the server message when sign-up is refused', async () => {
    const err: any = new Error('x');
    err.isAxiosError = true;
    err.response = { status: 400, data: { message: ['pharmacyLicense must be a string'] } };
    post.mockRejectedValue(err);
    render(<SignupPage />);
    await screen.findByLabelText(labelName);
    fill(kind);
    fireEvent.click(screen.getByRole('button', { name: 'Submit for review' }));
    expect(await screen.findByRole('alert', { name: '' })).toHaveTextContent('pharmacyLicense must be a string');
    expect(toast.error).not.toHaveBeenCalled();
    expect(screen.queryByTestId('next-steps')).toBeNull();
  });
});

describe('branch manager licence step', () => {
  test('sends no document, then shows the next-step panel with a link to /branch/verification', async () => {
    put.mockResolvedValue({ data: { verification: { required: ['SECTOR_LICENCE'], optional: [] } } });
    render(<BranchPendingApprovalPage />);
    expect(document.querySelectorAll('input[type="file"]')).toHaveLength(0);
    fireEvent.click(screen.getByRole('button', { name: /send my branch for review/i }));
    await waitFor(() => expect(put).toHaveBeenCalledWith('/auth/branch/upload-license', {}));
    const panel = await screen.findByTestId('next-steps');
    expect(within(panel).queryByText('Verify your email')).toBeNull();
    expect(within(panel).getByRole('link', { name: 'Upload your documents' })).toHaveAttribute('href', '/branch/verification');
    expect(within(screen.getByTestId('next-steps-docs')).getAllByRole('listitem')).toHaveLength(1);
  });

  test('surfaces a server refusal', async () => {
    const err: any = new Error('x');
    err.isAxiosError = true;
    err.response = { status: 400, data: { message: 'pharmacyLicense should not be empty' } };
    put.mockRejectedValue(err);
    render(<BranchPendingApprovalPage />);
    fireEvent.click(screen.getByRole('button', { name: /send my branch for review/i }));
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('pharmacyLicense should not be empty'));
  });
});
