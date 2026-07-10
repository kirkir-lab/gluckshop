// Only import server-only in Next.js contexts to allow scripts to use this module
if (typeof window === "undefined" && process.env.NEXT_RUNTIME) {
  require("server-only");
}

import { createClient } from "@supabase/supabase-js";

export function supabaseServer() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { persistSession: false } }
  );
}
