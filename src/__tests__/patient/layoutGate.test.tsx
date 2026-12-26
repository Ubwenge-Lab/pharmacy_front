import React from 'react';
import { render } from '@testing-library/react';

const mockReplace = jest.fn();
const mockPush = jest.fn();
let mockUser: any = null;
let mockLoading = false;
jest.mock('next/navigation', () => ({ useRouter: () => ({ replace: mockReplace, push: mockPush }), usePathname: () => '/patient/orders' }));
jest.mock('@/context/AuthContext', () => ({ useAuth: () => ({ user: mockUser, loading: mockLoading }) }));
jest.mock('@/components/shell/AppShell', () => ({ __esModule: true, default: ({ children }: any) => <div data-testid="shell">{children}</div> }));
jest.mock('@/components/shell/portalNav', () => ({ usePatientNav: () => [] }));
jest.mock('@/components/patient/ConsentCodeListener', () => ({ __esModule: true, default: () => null }));
jest.mock('@/components/patient/PatientTopbar', () => ({ __esModule: true, default: () => null }));

import PatientLayout from '@/app/patient/layout';

beforeEach(() => { mockReplace.mockClear(); mockPush.mockClear(); mockUser = null; mockLoading = false; window.history.pushState({}, '', '/patient/orders?tab=open'); });

describe('patient layout gate', () => {
  test('a signed-out visitor is sent to /login and returns to the same page afterwards', () => {
    const { queryByTestId } = render(<PatientLayout><p>secret</p></PatientLayout>);
    expect(mockReplace).toHaveBeenCalledWith('/login?next=' + encodeURIComponent('/patient/orders?tab=open'));
    expect(queryByTestId('shell')).toBeNull();
  });
  test('nothing redirects while the session is still loading', () => {
    mockLoading = true;
    render(<PatientLayout><p>secret</p></PatientLayout>);
    expect(mockReplace).not.toHaveBeenCalled();
    expect(mockPush).not.toHaveBeenCalled();
  });
  test('another role goes to plain /login', () => {
    mockUser = { id: 'u', role: 'PHARMACIST' };
    render(<PatientLayout><p>secret</p></PatientLayout>);
    expect(mockPush).toHaveBeenCalledWith('/login');
  });
  test('a patient sees the page', () => {
    mockUser = { id: 'u', role: 'PATIENT' };
    const { getByTestId } = render(<PatientLayout><p>hello</p></PatientLayout>);
    expect(getByTestId('shell')).toHaveTextContent('hello');
  });
});
