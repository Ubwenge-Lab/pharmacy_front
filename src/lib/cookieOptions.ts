import type Cookies from 'js-cookie';

type CookieAttributes = NonNullable<Parameters<typeof Cookies.set>[2]>;

/**
 * Shared attributes for every client-set cookie (auth tokens, cached user, role).
 *
 * - `SameSite=Lax`: not sent on cross-site subrequests.
 * - `Secure` on https only, so local http development (localhost) keeps working.
 * - `path=/`: explicit; removal must use the same path for the cookie to be cleared.
 *
 * The tokens are still readable by JS because the app sends them as a bearer header.
 * Moving the refresh token to an httpOnly cookie is a separate, later change.
 */
export const cookieOptions = (expires: number): CookieAttributes => ({
  expires,
  path: '/',
  sameSite: 'lax',
  secure: typeof window !== 'undefined' && window.location.protocol === 'https:',
});
