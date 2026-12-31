import '@testing-library/jest-dom';

// Global t() mock helper — handles both fallback strings and interpolation objects
(globalThis as any).__mockT = (key: string, fallbackOrOptions?: string | Record<string, unknown>) =>
  typeof fallbackOrOptions === 'string' ? fallbackOrOptions : key;

// Silence React act() warnings from async state updates in tests
const originalError = console.error.bind(console.error);
beforeAll(() => {
  console.error = (msg: string, ...args: unknown[]) => {
    if (typeof msg === 'string' && msg.startsWith('Warning: An update to') && msg.includes('not wrapped in act(')) return;
    originalError(msg, ...args);
  };
});
afterAll(() => {
  console.error = originalError;
});

// Default next/navigation mock so App Router hooks work outside a mounted router.
// Individual tests may override with their own jest.mock('next/navigation', ...).
jest.mock('next/navigation', () => ({
  useRouter: () => ({ push: jest.fn(), replace: jest.fn(), back: jest.fn(), refresh: jest.fn(), prefetch: jest.fn() }),
  usePathname: () => '/',
  useSearchParams: () => new URLSearchParams(),
  useParams: () => ({}),
  redirect: jest.fn(),
  notFound: jest.fn(),
}));
