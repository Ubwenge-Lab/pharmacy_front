import Cookies from 'js-cookie';
import { cookieOptions } from '@/lib/cookieOptions';
import { patientFeaturesFlagValue } from '@/lib/patientFlag';

/**
 * Utility to check if patient-related features should be visible.
 * Enabled by default. NEXT_PUBLIC_ENABLE_PATIENT_FEATURES=false is the kill switch
 * (the dev_mode cookie can still override it outside production builds).
 */
export const isPatientEnabled = (): boolean => {
  // Check environment variable
  const envEnabled = patientFeaturesFlagValue(process.env.NEXT_PUBLIC_ENABLE_PATIENT_FEATURES);
  if (envEnabled) return true;


  // The dev_mode cookie is a development convenience only: never honoured in production builds.
  if (process.env.NODE_ENV === 'production') return false;

  // Check for dev_mode cookie
  const devMode = Cookies.get('dev_mode') === 'true';
  return devMode;
};

/**
 * Helper to check and set dev mode from URL parameters
 */
export const checkAndSetDevMode = () => {
  if (typeof window === 'undefined') return;
  if (process.env.NODE_ENV === 'production') return;

  const params = new URLSearchParams(window.location.search);
  if (params.get('dev_mode') === 'true') {
    Cookies.set('dev_mode', 'true', cookieOptions(7)); // Set for 7 days
    // Refresh to apply changes if needed, or just let the app react
    window.location.reload();
  } else if (params.get('dev_mode') === 'false') {
    Cookies.remove('dev_mode');
    window.location.reload();
  }
};
