'use client';

import { useEffect, useState } from 'react';
import api from '@/lib/api';
import { DEFAULT_DISCOUNT_CAP_PERCENT } from '@/lib/posRules';

/** The pharmacy's POS settings. Falls back to the default cap when the call fails; the server still enforces the real one. */
export function usePosSettings() {
  const [capPercent, setCapPercent] = useState(DEFAULT_DISCOUNT_CAP_PERCENT);
  const [canEdit, setCanEdit] = useState(false);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let live = true;
    api
      .get('/pos/settings')
      .then((res) => {
        if (!live) return;
        const cap = Number(res.data?.discountCapPercent);
        if (Number.isFinite(cap)) setCapPercent(cap);
        setCanEdit(res.data?.canEdit === true);
      })
      .catch(() => undefined)
      .finally(() => live && setLoaded(true));
    return () => {
      live = false;
    };
  }, []);

  return { capPercent, setCapPercent, canEdit, loaded };
}
