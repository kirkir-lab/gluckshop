import { describe, it, expect, vi, beforeEach } from "vitest";

const updateMock = vi.fn();
const selectSingleMock = vi.fn();
const commitTransactionMock = vi.fn();
const markPaymentEventProcessedMock = vi.fn();

vi.mock("@/lib/supabase/server", () => ({
  supabaseServer: () => ({
    from: () => ({
      update: (values: Record<string, unknown>) => ({
        eq: (_column: string, value: string) => {
          updateMock(values, value);
          return Promise.resolve({ error: null });
        },
      }),
      select: () => ({
        eq: () => ({
          single: () => selectSingleMock(),
        }),
      }),
    }),
  }),
}));

vi.mock("@/lib/webpay/client", () => ({
  commitTransaction: (token: string) => commitTransactionMock(token),
}));

vi.mock("@/lib/payments/idempotency", () => ({
  markPaymentEventProcessed: (id: string) => markPaymentEventProcessedMock(id),
}));

import { NextRequest } from "next/server";
import { POST } from "@/app/api/webpay/return/route";

function buildRequest(fields: Record<string, string>) {
  const form = new FormData();
  for (const [key, value] of Object.entries(fields)) form.set(key, value);
  return new NextRequest("http://localhost:3000/api/webpay/return", { method: "POST", body: form });
}

beforeEach(() => {
  updateMock.mockClear();
  selectSingleMock.mockReset();
  commitTransactionMock.mockReset();
  markPaymentEventProcessedMock.mockReset();
  markPaymentEventProcessedMock.mockResolvedValue(true);
});

describe("POST /api/webpay/return", () => {
  it("marks the order pagado and redirects to success when Transbank approves the payment", async () => {
    commitTransactionMock.mockResolvedValue({ approved: true, raw: {} });
    selectSingleMock.mockResolvedValue({ data: { status: "pagado" } });

    const response = await POST(buildRequest({ token_ws: "tok-1" }));

    expect(commitTransactionMock).toHaveBeenCalledWith("tok-1");
    expect(updateMock).toHaveBeenCalledWith(expect.objectContaining({ status: "pagado" }), "tok-1");
    expect(response.headers.get("location")).toContain("/checkout/success");
  });

  it("marks the order cancelado and redirects to failure when Transbank rejects the payment", async () => {
    commitTransactionMock.mockResolvedValue({ approved: false, raw: {} });
    selectSingleMock.mockResolvedValue({ data: { status: "cancelado" } });

    const response = await POST(buildRequest({ token_ws: "tok-2" }));

    expect(updateMock).toHaveBeenCalledWith(expect.objectContaining({ status: "cancelado" }), "tok-2");
    expect(response.headers.get("location")).toContain("/checkout/failure");
  });

  it("does not call commit when the user aborted on Transbank's page (TBK_TOKEN)", async () => {
    selectSingleMock.mockResolvedValue({ data: { status: "cancelado" } });

    const response = await POST(buildRequest({ TBK_TOKEN: "tok-3", TBK_ORDEN_COMPRA: "x", TBK_ID_SESION: "y" }));

    expect(commitTransactionMock).not.toHaveBeenCalled();
    expect(updateMock).toHaveBeenCalledWith(expect.objectContaining({ status: "cancelado" }), "tok-3");
    expect(response.headers.get("location")).toContain("/checkout/failure");
  });

  it("redirects to failure without touching the database when neither token is present", async () => {
    const response = await POST(buildRequest({}));

    expect(markPaymentEventProcessedMock).not.toHaveBeenCalled();
    expect(updateMock).not.toHaveBeenCalled();
    expect(response.headers.get("location")).toContain("/checkout/failure");
  });
});
