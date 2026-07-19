import { describe, it, expect } from "vitest";
import { buildBuyOrder, isApprovedResponse } from "@/lib/webpay/client";

describe("buildBuyOrder", () => {
  it("strips dashes from the order UUID and truncates to 26 characters", () => {
    const orderId = "5f2e1a3b-4c5d-6e7f-8a9b-0c1d2e3f4a5b";
    const buyOrder = buildBuyOrder(orderId);

    expect(buyOrder).toBe(orderId.replace(/-/g, "").slice(0, 26));
    expect(buyOrder.length).toBeLessThanOrEqual(26);
    expect(buyOrder).not.toContain("-");
  });
});

describe("isApprovedResponse", () => {
  it("returns true when response_code is 0 and status is AUTHORIZED", () => {
    expect(isApprovedResponse({ response_code: 0, status: "AUTHORIZED" })).toBe(true);
  });

  it("returns false when response_code is non-zero", () => {
    expect(isApprovedResponse({ response_code: -1, status: "AUTHORIZED" })).toBe(false);
  });

  it("returns false when status is not AUTHORIZED", () => {
    expect(isApprovedResponse({ response_code: 0, status: "FAILED" })).toBe(false);
  });
});
