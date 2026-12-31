import toast from 'react-hot-toast';
import { getErrorMessage } from '@/lib/errorHandler';

/**
 * Shared success/error toasts for mutating actions.
 *
 * `notifyError` always shows the server's message (via getErrorMessage) and
 * falls back to the given copy only when the error carries nothing useful.
 * Passing an `id` makes repeated calls replace one toast instead of stacking.
 */
export function notifySuccess(message: string, id?: string) {
  return toast.success(message, id ? { id } : undefined);
}

export function notifyError(error: unknown, fallback?: string, id?: string) {
  const message = getErrorMessage(error);
  const generic = message === 'An error occurred' || message === 'An unexpected error occurred';
  return toast.error(generic && fallback ? fallback : message, id ? { id } : undefined);
}

/** Design-system tokens for the global <Toaster /> (locked palette, no legacy defaults). */
export const toasterOptions = {
  duration: 4000,
  style: {
    background: 'var(--color-tile)',
    color: 'var(--color-ink)',
    border: '1px solid var(--color-rule)',
    borderLeft: '3px solid #B08A3E',
    borderRadius: '10px',
    boxShadow: '0 6px 18px rgba(27, 33, 28, 0.08)',
    fontSize: '14px',
    lineHeight: 1.5,
    padding: '12px 16px',
    maxWidth: '380px',
  },
  success: {
    iconTheme: { primary: '#1F5D4C', secondary: '#FFFDF9' },
  },
  error: {
    duration: 5000,
    iconTheme: { primary: '#B4552D', secondary: '#FFFDF9' },
  },
} as const;
