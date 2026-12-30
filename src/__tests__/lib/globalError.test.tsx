import { render, screen, fireEvent } from '@testing-library/react';
const mockCapture = jest.fn();
jest.mock('@sentry/nextjs', () => ({ captureException: (...a: unknown[]) => mockCapture(...a) }));
import GlobalError from '@/app/global-error';

test('reports the render error once and offers a retry', () => {
  const reset = jest.fn();
  const err = new Error('boom');
  jest.spyOn(console, 'error').mockImplementation(() => {});
  render(<GlobalError error={err} reset={reset} />);
  expect(mockCapture).toHaveBeenCalledTimes(1);
  expect(mockCapture.mock.calls[0][0]).toBe(err);
  fireEvent.click(screen.getByRole('button', { name: /try again/i }));
  expect(reset).toHaveBeenCalled();
});

test('never throws if the SDK does', () => {
  mockCapture.mockImplementationOnce(() => { throw new Error('sdk'); });
  jest.spyOn(console, 'error').mockImplementation(() => {});
  expect(() => render(<GlobalError error={new Error('x')} reset={() => {}} />)).not.toThrow();
});
