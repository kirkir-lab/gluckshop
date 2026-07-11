import { describe, it, expect } from "vitest";
import { matchZone } from "@/lib/shipping/match-zone";
import type { ShippingZone } from "@/lib/types";

const zones: ShippingZone[] = [
  { id: "1", name: "CABA", postalCodes: ["1000", "1001"], isFallback: false, cost: 2000 },
  { id: "2", name: "Interior", postalCodes: [], isFallback: true, cost: 4000 },
];

describe("matchZone", () => {
  it("matches an exact postal code", () => {
    expect(matchZone("1000", zones)?.name).toBe("CABA");
  });

  it("falls back to the fallback zone when no postal code matches", () => {
    expect(matchZone("9999", zones)?.name).toBe("Interior");
  });

  it("returns null when there is no match and no fallback zone", () => {
    const noFallback = zones.filter((z) => !z.isFallback);
    expect(matchZone("9999", noFallback)).toBeNull();
  });
});
