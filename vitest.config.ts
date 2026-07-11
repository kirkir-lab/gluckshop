import { defineConfig } from "vitest/config";
import path from "path";
import dotenv from "dotenv";

// Integration tests (e.g. tests/orders/create-order.test.ts) call
// supabaseServer(), which reads NEXT_PUBLIC_SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY
// from process.env. Vitest doesn't auto-load .env.local the way `next dev`
// does, so load it here the same way scripts/create-admin-user.ts does.
dotenv.config({ path: path.resolve(__dirname, ".env.local") });

export default defineConfig({
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "."),
      // The "server-only" marker package throws when resolved without the
      // "react-server" export condition (which vitest's node environment
      // doesn't set). Alias it to its own no-op empty.js so server-only
      // modules like lib/supabase/server.ts can be imported from tests.
      "server-only": path.resolve(__dirname, "node_modules/server-only/empty.js"),
    },
  },
  test: {
    environment: "node",
  },
});
