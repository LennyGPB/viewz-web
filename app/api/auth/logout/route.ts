import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { NEST_API_URL } from "@/lib/api";
import { SESSION_COOKIE } from "@/lib/session";

export async function POST() {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  // Révoque la session côté API : le jeton ne fonctionne plus, même s'il avait été copié.
  if (token) {
    await fetch(`${NEST_API_URL}/auth/logout`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
      signal: AbortSignal.timeout(5_000),
    }).catch(() => undefined);
  }
  cookieStore.delete(SESSION_COOKIE);
  return NextResponse.json({ ok: true });
}
