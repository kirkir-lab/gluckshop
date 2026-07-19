import { supabaseServer } from "@/lib/supabase/server";

export async function markPaymentEventProcessed(eventId: string): Promise<boolean> {
  const { data, error } = await supabaseServer()
    .from("webhook_events")
    .insert({ id: eventId })
    .select("id");

  if (error) {
    if (error.code === "23505") return false; // unique_violation = already processed
    throw error;
  }
  return (data?.length ?? 0) > 0;
}
