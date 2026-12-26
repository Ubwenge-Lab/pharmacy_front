import { redirect } from 'next/navigation';

/**
 * The standalone hospital form duplicated the facility path on /signup and
 * pinned a location the new flow does not require. Old links and bookmarks land
 * on the single registration flow instead.
 */
export default function HospitalRegisterRedirect(): never {
  redirect('/signup?type=hospital');
}
