import { patientFeaturesFlagValue } from '@/lib/patientFlag';
import { isPatientEnabled } from '@/lib/features';

describe('patient features flag', () => {
  test.each([[undefined, true], [null, true], ['', true], ['true', true], ['yes', true], ['false', false], ['FALSE', false], [' False ', false]])(
    'value %p -> %p',
    (v, want) => expect(patientFeaturesFlagValue(v as string | undefined)).toBe(want),
  );

  test('isPatientEnabled follows the env flag (default on, false = off)', () => {
    const o = process.env.NEXT_PUBLIC_ENABLE_PATIENT_FEATURES;
    delete process.env.NEXT_PUBLIC_ENABLE_PATIENT_FEATURES;
    expect(isPatientEnabled()).toBe(true);
    process.env.NEXT_PUBLIC_ENABLE_PATIENT_FEATURES = 'false';
    expect(isPatientEnabled()).toBe(false);
    if (o === undefined) delete process.env.NEXT_PUBLIC_ENABLE_PATIENT_FEATURES; else process.env.NEXT_PUBLIC_ENABLE_PATIENT_FEATURES = o;
  });
});
