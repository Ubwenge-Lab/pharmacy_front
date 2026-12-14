import { AxiosError, type InternalAxiosRequestConfig } from 'axios';
import Cookies from 'js-cookie';
import { api, isAuthFormRequest } from '@/lib/api';

jest.mock('react-hot-toast', () => ({ __esModule: true, default: { error: jest.fn() } }));

function respondWith401(message: string) {
  api.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
    throw new AxiosError('Request failed with status code 401', 'ERR_BAD_REQUEST', config, null, {
      status: 401,
      statusText: 'Unauthorized',
      headers: {},
      config,
      data: { statusCode: 401, message },
    });
  };
}

// jsdom cannot redefine window.location, so the expired-session path is observed
// through its other effect: it clears the auth cookies before redirecting.
describe('api 401 interceptor', () => {
  let errorSpy: jest.SpyInstance;

  beforeEach(() => {
    errorSpy = jest.spyOn(console, 'error').mockImplementation(() => undefined); // jsdom "navigation not implemented"
    Cookies.set('accessToken', 'stale');
    Cookies.remove('refreshToken');
  });

  afterEach(() => {
    errorSpy.mockRestore();
    Cookies.remove('accessToken');
  });

  it('flags auth-form endpoints only', () => {
    expect(isAuthFormRequest('/auth/login')).toBe(true);
    expect(isAuthFormRequest('/auth/forgot-password')).toBe(true);
    expect(isAuthFormRequest('/patients/profile')).toBe(false);
    expect(isAuthFormRequest('/auth/change-password')).toBe(false);
    expect(isAuthFormRequest(undefined)).toBe(false);
  });

  it('passes a failed login through untouched and keeps the server message', async () => {
    respondWith401('Invalid credentials');

    await expect(api.post('/auth/login', { email: 'a@b.c', password: 'bad' })).rejects.toMatchObject({
      response: { status: 401, data: { message: 'Invalid credentials' } },
    });
    expect(Cookies.get('accessToken')).toBe('stale'); // no session teardown, no redirect
  });

  it('still tears the session down for a normal page request on an expired session', async () => {
    respondWith401('Unauthorized');

    await expect(api.get('/patients/profile')).rejects.toBeTruthy();
    expect(Cookies.get('accessToken')).toBeUndefined();
  });
});
