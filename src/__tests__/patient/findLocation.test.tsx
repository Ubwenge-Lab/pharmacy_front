import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';

const mockGet = jest.fn();
const mockPatch = jest.fn();
const mockPost = jest.fn();
jest.mock('@/lib/api', () => ({
  __esModule: true,
  default: { get: (...a: unknown[]) => mockGet(...a), patch: (...a: unknown[]) => mockPatch(...a), post: (...a: unknown[]) => mockPost(...a) },
}));
jest.mock('next/navigation', () => ({ useRouter: () => ({ push: jest.fn() }) }));
jest.mock('react-hot-toast', () => ({ __esModule: true, default: { error: jest.fn(), success: jest.fn() } }));
jest.mock('@/lib/availabilityApi', () => ({ fetchDeliveryQuote: jest.fn() }));

import FindMedicinePage from '@/app/patient/find/page';

beforeEach(() => {
  jest.clearAllMocks();
  mockGet.mockResolvedValue({ data: { results: [], nearestOutsideRadius: [] } });
  Object.defineProperty(global.navigator, 'geolocation', {
    configurable: true,
    value: {
      getCurrentPosition: (ok: (p: unknown) => void) => ok({ coords: { latitude: -1.95, longitude: 30.1 } }),
    },
  });
});

describe('Find medicine location handling', () => {
  test('shows the plain not-saved note', () => {
    render(<FindMedicinePage />);
    expect(screen.getByText(/Your location is used for this search only and is not saved\./)).toBeInTheDocument();
  });

  test('"Use my location" never writes coordinates to the server', async () => {
    render(<FindMedicinePage />);
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'amoxicillin' } });
    fireEvent.click(screen.getByRole('button', { name: /use my location/i }));
    await waitFor(() => expect(mockGet).toHaveBeenCalled());
    expect(mockGet.mock.calls[0][0]).toContain('lat=-1.95');
    expect(mockGet.mock.calls[0][0]).toContain('lng=30.1');
    expect(mockPatch).not.toHaveBeenCalled();
    expect(mockPost).not.toHaveBeenCalled();
  });
});
