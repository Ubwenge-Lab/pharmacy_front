import api from '@/lib/api';
import type { components, operations } from '@/types/api.generated';

// Types come from the backend contract (docs/openapi.json -> src/types/api.generated.ts).
// If the backend renames or retypes a field, `tsc` fails here instead of the page failing at runtime.
export type DeliveryQuote = components['schemas']['DeliveryQuoteResponseDto'];
export type DeliveryQuoteParams = NonNullable<
  operations['AvailabilityController_deliveryQuote']['parameters']['query']
>;

/** GET /availability/delivery-quote */
export async function fetchDeliveryQuote(params: DeliveryQuoteParams): Promise<DeliveryQuote> {
  const res = await api.get<DeliveryQuote>('/availability/delivery-quote', { params });
  return res.data;
}
