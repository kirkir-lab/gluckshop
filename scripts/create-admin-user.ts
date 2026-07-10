import dotenv from "dotenv";
import path from "path";
dotenv.config({ path: path.join(process.cwd(), ".env.local") });

import { createClient } from "@supabase/supabase-js";
import { hashPassword } from "@/lib/auth/password";

async function main() {
  const [, , username, password] = process.argv;
  if (!username || !password) {
    console.error("Usage: tsx scripts/create-admin-user.ts <username> <password>");
    process.exit(1);
  }
  const passwordHash = await hashPassword(password);
  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { persistSession: false } }
  );
  const { error } = await supabase
    .from("admin_users")
    .insert({ username, password_hash: passwordHash });
  if (error) {
    console.error(error.message);
    process.exit(1);
  }
  console.log(`Admin user "${username}" created.`);
}

main();
