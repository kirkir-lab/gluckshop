import { describe, it, expect } from "vitest";
import { createTransaction } from "@/lib/webpay/client";

describe("createTransaction (integration)", () => {
  it("creates a real transaction against Transbank's integration sandbox", async () => {
    const result = await createTransaction({
      orderId: "11111111-2222-3333-4444-555555555555",
      amount: 15000,
    });

    expect(result.token).toBeTruthy();
    expect(result.url).toContain("webpay3gint.transbank.cl");
  }, 20000);
});
