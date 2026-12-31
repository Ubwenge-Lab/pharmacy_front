'use client';

import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import toast from 'react-hot-toast';
import { parsePosError, SELF_RX_ROLES, type GatePurpose, type PosRuleError } from '@/lib/posRules';

export interface SaleExtra {
  approval?: { email: string; password: string };
  pharmacistConfirmed?: true;
}

interface Gate {
  purpose: GatePurpose;
  mode: 'confirm' | 'signin';
  capPercent?: number;
  requestedPercent?: number;
  items?: string[];
}

/**
 * Handles the two refusals the POS can answer with: a discount above the cap (needs a manager sign-in)
 * and prescription-only items without a prescription (needs a pharmacist). `send` posts the sale with the
 * extra fields and throws on failure; the page owns what happens on success.
 */
export function usePosGate(opts: { role?: string; send: (extra: SaleExtra) => Promise<void>; rxPending: boolean }) {
  const { t } = useTranslation();
  const { role, send, rxPending } = opts;
  const [gate, setGate] = useState<Gate | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const friendly = useCallback(
    (p: PosRuleError): string => {
      switch (p.code) {
        case 'DISCOUNT_REASON_REQUIRED':
          return t('posRules.errReason', 'Add a reason for the discount (at least 3 letters).');
        case 'APPROVAL_INVALID':
          return t('posRules.errApproval', 'That approval did not work. Check the email and password, and that this person is a manager or pharmacist of this branch.');
        case 'APPROVAL_LOCKED':
          return t('posRules.errLocked', 'Too many failed approvals. Wait a few minutes and try again.');
        case 'RX_REQUIRED':
          return t('posRules.errRx', 'Prescription-only items need a prescription or a pharmacist confirmation.');
        default:
          return p.message || t('posRules.errGeneric', 'The sale could not be completed. Try again.');
      }
    },
    [t],
  );

  const handle = useCallback(
    (err: unknown, fromDialog: boolean) => {
      const p = parsePosError(err);
      if (p.code === 'DISCOUNT_APPROVAL_REQUIRED') {
        setError(null);
        setGate({ purpose: 'DISCOUNT', mode: 'signin', capPercent: p.capPercent, requestedPercent: p.requestedPercent });
        return;
      }
      if (p.code === 'RX_REQUIRED' && (!fromDialog || rxPending)) {
        setError(null);
        setGate({ purpose: 'RX', mode: role && SELF_RX_ROLES.includes(role) ? 'confirm' : 'signin', items: p.items });
        return;
      }
      if (fromDialog && (p.code === 'APPROVAL_INVALID' || p.code === 'APPROVAL_LOCKED')) {
        setError(friendly(p));
        return;
      }
      // Anything else: close the prompt and show the reason where the seller is looking.
      setGate(null);
      setError(null);
      toast.error(friendly(p));
    },
    [friendly, role, rxPending],
  );

  /** First attempt, from the Complete sale button. */
  const run = useCallback(async () => {
    try {
      await send({});
    } catch (err) {
      handle(err, false);
    }
  }, [send, handle]);

  /** Second attempt, from the prompt. */
  const submit = useCallback(
    async (approval: { email: string; password: string } | null) => {
      if (!gate) return;
      setBusy(true);
      setError(null);
      const extra: SaleExtra = {};
      if (approval) extra.approval = approval;
      // Signing in as the approver also confirms prescription-only items when the sale still has them unreferenced.
      if (gate.purpose === 'RX' || rxPending) extra.pharmacistConfirmed = true;
      try {
        await send(extra);
        setGate(null);
      } catch (err) {
        handle(err, true);
      } finally {
        setBusy(false);
      }
    },
    [gate, rxPending, send, handle],
  );

  const cancel = useCallback(() => {
    setGate(null);
    setError(null);
  }, []);

  return { gate, error, busy, run, submit, cancel };
}
