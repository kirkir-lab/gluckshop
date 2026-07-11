import { describe, it, expect, afterEach } from "vitest";
import { supabaseServer } from "@/lib/supabase/server";
import { markWebhookProcessed } from "@/lib/mercadopago/idempotency";

describe("webhook idempotency", () => {
  const eventId = "test-event-123";

  afterEach(async () => {
    await supabaseServer().from("webhook_events").delete().eq("id", eventId);
  });

  it("returns true the first time an event is processed", async () => {
    expect(await markWebhookProcessed(eventId)).toBe(true);
  });

  it("returns false on a duplicate event", async () => {
    await markWebhookProcessed(eventId);
    expect(await markWebhookProcessed(eventId)).toBe(false);
  });
});
