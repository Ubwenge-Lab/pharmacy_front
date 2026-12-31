import toast from 'react-hot-toast';
import { notifyError, notifySuccess, toasterOptions } from '@/lib/notify';

jest.mock('react-hot-toast', () => ({
  __esModule: true,
  default: { success: jest.fn(), error: jest.fn() },
}));

describe('notify helpers', () => {
  beforeEach(() => jest.clearAllMocks());

  it('shows a success toast', () => {
    notifySuccess('Saved');
    expect(toast.success).toHaveBeenCalledWith('Saved', undefined);
  });

  it('passes an id so repeats replace each other', () => {
    notifySuccess('Saved', 'x');
    expect(toast.success).toHaveBeenCalledWith('Saved', { id: 'x' });
  });

  it('prefers the server message', () => {
    const err = Object.assign(new Error('Request failed'), {
      isAxiosError: true,
      response: { data: { message: 'Stock too low' } },
    });
    notifyError(err, 'Could not update');
    expect(toast.error).toHaveBeenCalledWith('Stock too low', undefined);
  });

  it('uses the fallback when the error carries no message', () => {
    notifyError({}, 'Could not update');
    expect(toast.error).toHaveBeenCalledWith('Could not update', undefined);
  });

  it('keeps plain Error messages', () => {
    notifyError(new Error('boom'), 'Could not update');
    expect(toast.error).toHaveBeenCalledWith('boom', undefined);
  });

  it('toaster tokens use the locked palette, no blue', () => {
    expect(JSON.stringify(toasterOptions).toLowerCase()).not.toMatch(/blue|indigo|#3b82f6|#2563eb/);
    expect(toasterOptions.error.iconTheme.primary).toBe('#B4552D');
  });
});
