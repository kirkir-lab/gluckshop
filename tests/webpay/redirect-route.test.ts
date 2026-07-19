import { describe, it, expect } from "vitest";
import { isAllowedWebpayOrigin } from "@/app/api/webpay/redirect/route";

describe("isAllowedWebpayOrigin", () => {
  it("accepts Transbank's integration URL", () => {
    expect(isAllowedWebpayOrigin("https://webpay3gint.transbank.cl/webpayserver/initTransaction")).toBe(true);
  });

  it("accepts Transbank's production URL", () => {
    expect(isAllowedWebpayOrigin("https://webpay3g.transbank.cl/webpayserver/initTransaction")).toBe(true);
  });

  it("rejects an unrelated origin", () => {
    expect(isAllowedWebpayOrigin("https://evil.example.com/steal-token")).toBe(false);
  });

  it("rejects a malformed URL", () => {
    expect(isAllowedWebpayOrigin("not-a-url")).toBe(false);
  });
});
