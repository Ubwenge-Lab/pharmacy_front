/**
 * Vital readings, whatever shape they arrive in.
 *
 * The inpatient vitals contract is a list of `{ name, value, unit? }`, but
 * records written by older seeds and integrations carry a flat object such as
 * `{ bloodPressure: '130/85', heartRate: 88 }`. The patient record page called
 * `.forEach` on whatever it got and crashed the whole page for a patient with
 * an object-shaped record. Everything is normalised to a list here so a
 * malformed record shows blank vitals instead of an error page.
 */

export interface VitalReading {
  name: string;
  value: string;
}

export interface ParsedVitals {
  bp?: string;
  hr?: string;
  temp?: string;
  o2?: string;
}

const humanise = (key: string) =>
  key
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/[_-]+/g, ' ')
    .trim()
    .replace(/^\w/, (c) => c.toUpperCase());

const present = (value: unknown): value is string | number | boolean =>
  value !== null && value !== undefined && typeof value !== 'object' && String(value).trim() !== '';

export function normalizeReadings(readings: unknown): VitalReading[] {
  if (Array.isArray(readings)) {
    return readings
      .filter((entry): entry is { name?: unknown; value?: unknown } => !!entry && typeof entry === 'object')
      .filter((entry) => present(entry.name) && present(entry.value))
      .map((entry) => ({ name: String(entry.name), value: String(entry.value) }));
  }
  if (readings && typeof readings === 'object') {
    return Object.entries(readings as Record<string, unknown>)
      .filter(([, value]) => present(value))
      .map(([key, value]) => ({ name: humanise(key), value: String(value) }));
  }
  return [];
}

export function parseVitals(readings: unknown): ParsedVitals {
  const values: ParsedVitals = {};
  normalizeReadings(readings).forEach((reading) => {
    const name = reading.name.toLowerCase();
    if (name.includes('blood') || name.includes('pressure') || name.includes('bp')) values.bp = reading.value;
    else if (name.includes('heart') || name.includes('pulse')) values.hr = reading.value;
    else if (name.includes('temp')) values.temp = reading.value;
    else if (name.includes('oxygen') || name.includes('spo') || name.includes('o2')) values.o2 = reading.value;
  });
  return values;
}
