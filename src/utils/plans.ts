import type { Establishment } from '../types/domain';

export function hasBusinessPlan(item?: Establishment, at = Date.now()) {
  return Date.parse(item?.businessUntil ?? '') > at;
}

// The LIVE database also checks the plan before returning or accepting these fields.
export function withoutExpiredBenefits(item: Establishment): Establishment {
  if (hasBusinessPlan(item)) return item;
  return { ...item, images: [], hours: [], promotions: [], phone: '', whatsapp: '', instagram: '', website: '' };
}
