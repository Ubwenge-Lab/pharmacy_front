/**
 * Patient web features are ON by default. `NEXT_PUBLIC_ENABLE_PATIENT_FEATURES` is a kill
 * switch: only an explicit "false" (any case, surrounding spaces ignored) turns them off.
 * Unset, empty, "true" or any other value leaves them on.
 */
export const patientFeaturesFlagValue = (raw: string | undefined | null): boolean =>
  (raw ?? '').trim().toLowerCase() !== 'false';
