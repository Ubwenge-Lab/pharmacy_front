import { execFileSync } from 'node:child_process';
import path from 'node:path';

// Key parity (en vs fr and rw), matching {{placeholders}}, and no em/en dashes.
// "Identical to English" is only reported by the script, never a failure here.
test('i18n key parity and placeholders hold across en, fr and rw', () => {
  const script = path.join(process.cwd(), 'scripts', 'i18n-check.mjs');
  let out = '';
  try {
    out = execFileSync(process.execPath, [script], { encoding: 'utf8' });
  } catch (e) {
    const err = e as { stdout?: string; stderr?: string };
    throw new Error(`${err.stdout ?? ''}\n${err.stderr ?? ''}`);
  }
  expect(out).toContain('i18n check passed');
}, 60000);
