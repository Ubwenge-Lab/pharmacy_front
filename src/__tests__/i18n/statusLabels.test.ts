import { en } from '@/lib/i18n/en';
import { fr } from '@/lib/i18n/fr';
import { rw } from '@/lib/i18n/rw';
import { STATUS_LABEL_KEYS, statusLabel, statusLabelKey, humanizeStatus } from '@/lib/statusLabels';
import { translate } from '../helpers/i18nMock';

const pick = (d: Record<string, unknown>, key: string) => key.split('.').reduce<unknown>((a, p) => (a as Record<string, unknown>)?.[p], d);

describe('status label map', () => {
  test.each(Object.entries(STATUS_LABEL_KEYS))('%s -> %s exists in en, fr and rw', (_raw, key) => {
    for (const d of [en, fr, rw]) expect(typeof pick(d as never, key)).toBe('string');
  });

  test('every status the badge styles are known has a label', () => {
    for (const raw of ['PENDING', 'ACCEPTED', 'PREPARING', 'OUT_FOR_DELIVERY', 'READY_FOR_PICKUP', 'DELIVERED', 'COMPLETED', 'CANCELLED', 'APPROVED', 'REJECTED', 'CLOCKED_OUT', 'ACTIVE', 'INACTIVE', 'IN_STOCK', 'LOW_STOCK', 'OUT_OF_STOCK', 'OPEN', 'CLOSED', 'PAID', 'UNPAID', 'INSURANCE_PENDING']) {
      expect(statusLabelKey(raw)).toBeDefined();
    }
  });

  test('raw values are never rewritten: lookup is case and separator tolerant, the raw value stays the caller\'s', () => {
    const raw = 'READY_FOR_PICKUP';
    expect(statusLabelKey(raw)).toBe('status.readyForPickup');
    expect(statusLabelKey('ready for pickup')).toBe('status.readyForPickup');
    expect(raw).toBe('READY_FOR_PICKUP');
  });

  test('English labels read as plain sentences', () => {
    expect(statusLabel(translate, 'READY_FOR_PICKUP')).toBe('Ready for pickup');
    expect(statusLabel(translate, 'OUT_FOR_DELIVERY')).toBe('Out for delivery');
    expect(statusLabel(translate, 'PENDING')).toBe('Pending');
  });

  test('unknown values fall back to readable English, empty stays empty', () => {
    expect(statusLabel(translate, 'SOMETHING_NEW')).toBe('Something new');
    expect(humanizeStatus('A_B')).toBe('A b');
    expect(statusLabel(translate, undefined)).toBe('');
    expect(statusLabel(translate, null, 'None')).toBe('None');
  });

  test('French and Kinyarwanda differ from English for the order statuses', () => {
    for (const key of ['pending', 'accepted', 'preparing', 'readyForPickup', 'completed', 'cancelled']) {
      expect((fr.status as Record<string, string>)[key]).not.toBe((en.status as Record<string, string>)[key]);
      expect((rw.status as Record<string, string>)[key]).not.toBe((en.status as Record<string, string>)[key]);
    }
  });
});
