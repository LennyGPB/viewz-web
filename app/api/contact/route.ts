import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { CONTACT_LIMITS, CONTACT_SUBJECTS } from "@/lib/contact";
import { NEST_API_URL } from "@/lib/api";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Petite limite par instance (premier filtre). La vraie limite est appliquée par l'API
// (POST /contact), partagée entre toutes les instances Vercel : une Map en mémoire seule
// repart de zéro à chaque démarrage et ne protège pas Telegram contre un robot.
const RATE_LIMIT = { max: 3, windowMs: 10 * 60_000 };
const recentByIp = new Map<string, number[]>();

function isRateLimited(ip: string) {
  const now = Date.now();
  const recent = (recentByIp.get(ip) ?? []).filter((time) => now - time < RATE_LIMIT.windowMs);
  if (recent.length >= RATE_LIMIT.max) return true;
  recentByIp.set(ip, [...recent, now]);
  return false;
}

const UNAVAILABLE = "L’envoi est temporairement indisponible. Écris-nous à viewz-app@pm.me.";

const badRequest = (message: string) => NextResponse.json({ message }, { status: 400 });

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object") return badRequest("Requête invalide.");

  const name = String(body.name ?? "").trim();
  const email = String(body.email ?? "").trim();
  const subject = String(body.subject ?? "");
  const message = String(body.message ?? "").trim();

  // Champ caché que seuls les robots remplissent : on fait semblant d'avoir envoyé.
  if (String(body.website ?? "") !== "") return NextResponse.json({ sent: true });

  if (!name || name.length > CONTACT_LIMITS.name) return badRequest("Indique ton nom.");
  if (!EMAIL_PATTERN.test(email) || email.length > CONTACT_LIMITS.email) return badRequest("Adresse email invalide.");
  if (!CONTACT_SUBJECTS.includes(subject as (typeof CONTACT_SUBJECTS)[number])) return badRequest("Choisis un sujet.");
  if (message.length < CONTACT_LIMITS.minMessage || message.length > CONTACT_LIMITS.message) {
    return badRequest(`Ton message doit faire entre ${CONTACT_LIMITS.minMessage} et ${CONTACT_LIMITS.message} caractères.`);
  }

  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "inconnue";
  if (isRateLimited(ip)) {
    return NextResponse.json({ message: "Trop de messages envoyés. Réessaie dans quelques minutes." }, { status: 429 });
  }

  try {
    const response = await fetch(`${NEST_API_URL}/contact`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, email, subject, message }),
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });
    if (response.status === 429) {
      return NextResponse.json({ message: "Beaucoup de messages en ce moment. Réessaie dans quelques minutes." }, { status: 429 });
    }
    if (!response.ok) {
      console.error("Formulaire de contact : API", response.status, (await response.text()).slice(0, 300));
      return NextResponse.json({ message: UNAVAILABLE }, { status: 503 });
    }
  } catch (error) {
    console.error("Formulaire de contact : API injoignable", error);
    return NextResponse.json({ message: UNAVAILABLE }, { status: 503 });
  }

  return NextResponse.json({ sent: true });
}
