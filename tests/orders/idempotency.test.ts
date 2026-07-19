import { describe, it, expect, afterEach } from "vitest";
import { supabaseServer } from "@/lib/supabase/server";
import { markPaymentEventProcessed } from "@/lib/payments/idempotency";

describe("webhook idempotency", () => {
  const eventId = "test-event-123";

  afterEach(async () => {
    await supabaseServer().from("webhook_events").delete().eq("id", eventId);
  });

  it("returns true the first time an event is processed", async () => {
    expect(await markPaymentEventProcessed(eventId)).toBe(true);
  });

  it("returns false on a duplicate event", async () => {
    await markPaymentEventProcessed(eventId);
    expect(await markPaymentEventProcessed(eventId)).toBe(false);
  });
});
