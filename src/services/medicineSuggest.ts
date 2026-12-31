// src/services/medicineSuggest.ts
// Public medicine autocomplete: GET /medications/suggest?q=
// Only the typed query text is sent. Nothing else (no ids, location or user data).

import api from '@/lib/api';

export type MedicineSuggestionKind = 'medicine' | 'registry';

export interface MedicineSuggestion {
  text: string;
  kind: MedicineSuggestionKind;
  medicationId?: string;
}

export const SUGGEST_MIN_CHARS = 2;

export async function fetchMedicineSuggestions(
  query: string,
  signal?: AbortSignal,
): Promise<MedicineSuggestion[]> {
  const q = query.trim();
  if (q.length < SUGGEST_MIN_CHARS) return [];
  const res = await api.get('/medications/suggest', { params: { q }, signal });
  const body = res?.data?.data ?? res?.data;
  const list: unknown = body?.suggestions;
  if (!Array.isArray(list)) return [];
  const out: MedicineSuggestion[] = [];
  for (const item of list) {
    if (!item || typeof item.text !== 'string' || !item.text.trim()) continue;
    out.push({
      text: item.text,
      kind: item.kind === 'registry' ? 'registry' : 'medicine',
      ...(typeof item.medicationId === 'string' ? { medicationId: item.medicationId } : {}),
    });
    if (out.length === 8) break;
  }
  return out;
}
