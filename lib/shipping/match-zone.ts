import type { ShippingZone } from "@/lib/types";

export function matchZone(postalCode: string, zones: ShippingZone[]): ShippingZone | null {
  const exact = zones.find((z) => z.postalCodes.includes(postalCode));
  if (exact) return exact;
  const fallback = zones.find((z) => z.isFallback);
  return fallback ?? null;
}
