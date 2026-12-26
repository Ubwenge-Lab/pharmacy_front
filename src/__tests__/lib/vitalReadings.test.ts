import { normalizeReadings, parseVitals } from '@/lib/vitalReadings';

describe('vital readings', () => {
  it('parses the documented list shape', () => {
    const values = parseVitals([
      { name: 'Blood Pressure', value: '132/86' },
      { name: 'Heart Rate', value: '92' },
      { name: 'Temperature', value: '37.4' },
      { name: 'Oxygen Saturation', value: '96' },
    ]);
    expect(values).toEqual({ bp: '132/86', hr: '92', temp: '37.4', o2: '96' });
  });

  it('does not crash on an object-shaped readings payload (active admission, a.forEach is not a function)', () => {
    const payload = {
      bloodPressure: '130/85',
      temperature: 37.2,
      heartRate: 88,
      oxygenSaturation: 97,
      respiratoryRate: 18,
      weight: 68,
    };
    expect(() => normalizeReadings(payload)).not.toThrow();
    expect(normalizeReadings(payload)).toContainEqual({ name: 'Blood Pressure', value: '130/85' });
    expect(parseVitals(payload)).toEqual({ bp: '130/85', hr: '88', temp: '37.2', o2: '97' });
  });

  it.each([null, undefined, 'text', 42, [], {}, [null, 1, { name: 'x' }]])('tolerates %p', (input) => {
    expect(() => parseVitals(input)).not.toThrow();
    expect(parseVitals(input)).toEqual({});
  });
});
