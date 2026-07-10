import { NextRequest, NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabase/server";
import { verifyPassword } from "@/lib/auth/password";
import { getSession } from "@/lib/auth/session";

const MAX_ATTEMPTS = 5;
const LOCK_MINUTES = 15;
const GENERIC_ERROR = "Usuario o contraseña incorrectos.";

export async function POST(request: NextRequest) {
  const { username, password } = await request.json();
  if (!username || !password) {
    return NextResponse.json({ error: GENERIC_ERROR }, { status: 400 });
  }

  const db = supabaseServer();
  const { data: user } = await db
    .from("admin_users")
    .select("id, username, password_hash, failed_attempts, locked_until")
    .eq("username", username)
    .maybeSingle();

  if (!user) {
    return NextResponse.json({ error: GENERIC_ERROR }, { status: 401 });
  }

  if (user.locked_until && new Date(user.locked_until) > new Date()) {
    return NextResponse.json({ error: GENERIC_ERROR }, { status: 401 });
  }

  const valid = await verifyPassword(password, user.password_hash);
  if (!valid) {
    const attempts = user.failed_attempts + 1;
    const lockedUntil =
      attempts >= MAX_ATTEMPTS
        ? new Date(Date.now() + LOCK_MINUTES * 60_000).toISOString()
        : null;
    await db
      .from("admin_users")
      .update({ failed_attempts: attempts, locked_until: lockedUntil })
      .eq("id", user.id);
    return NextResponse.json({ error: GENERIC_ERROR }, { status: 401 });
  }

  await db
    .from("admin_users")
    .update({ failed_attempts: 0, locked_until: null })
    .eq("id", user.id);

  const session = await getSession();
  session.adminUsername = user.username;
  await session.save();

  return NextResponse.json({ ok: true });
}
