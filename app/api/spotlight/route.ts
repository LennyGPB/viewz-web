import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { NEST_API_URL } from "@/lib/api";
import { getSessionToken } from "@/lib/session";

// Publication dans la Scène (Scène ViewZ / NewZ) : NestJS revérifie le rôle
// ADMIN, le média uploadé (type, taille, encodage vidéo) et la modération.
// L'API télécharge et analyse la vidéo (jusqu'à 500 Mo) avant de répondre.
export const maxDuration = 300;

export async function POST(request: NextRequest) {
  const token = await getSessionToken();
  if (!token) {
    return NextResponse.json({ message: "Authentification requise." }, { status: 401 });
  }

  const nestResponse = await fetch(`${NEST_API_URL}/spotlight`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: await request.text(),
    cache: "no-store",
  });

  const text = await nestResponse.text();
  return new NextResponse(text, {
    status: nestResponse.status,
    headers: { "Content-Type": nestResponse.headers.get("Content-Type") ?? "application/json" },
  });
}
