'use client';

import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { KIGALI_LABEL, formatKigaliDate, formatKigaliDateTime, formatKigaliPart, formatKigaliTime, timeLang, type TimeInput } from '@/lib/time';

/** The shared Kigali formatters bound to the language the person is using. */
export function useKigaliTime() {
  const { i18n } = useTranslation();
  const lang = timeLang(i18n?.language);
  return useMemo(
    () => ({
      lang,
      label: KIGALI_LABEL[lang],
      dateTime: (v: TimeInput, o?: Parameters<typeof formatKigaliDateTime>[2]) => formatKigaliDateTime(v, lang, o),
      date: (v: TimeInput, o?: Parameters<typeof formatKigaliDate>[2]) => formatKigaliDate(v, lang, o),
      part: (v: TimeInput, part: Parameters<typeof formatKigaliPart>[2]) => formatKigaliPart(v, lang, part),
      time: (v: TimeInput, o?: Parameters<typeof formatKigaliTime>[2]) => formatKigaliTime(v, lang, o),
    }),
    [lang],
  );
}
