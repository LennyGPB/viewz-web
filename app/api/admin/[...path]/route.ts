import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { NEST_API_URL } from "@/lib/api";
import { getSessionToken } from "@/lib/session";

// Relaie vers /admin/* côté NestJS en ajoutant le token depuis le cookie
// httpOnly (jamais exposé au navigateur). NestJS reste la seule autorité :
// AdminGuard y revérifie le rôle ADMIN sur chaque route, quoi qu'il arrive ici.
const SAFE_SEGMENT = /^[A-Za-z0-9_.-]+$/;

async function proxyToAdminApi(request: NextRequest, path: string[]) {
  const token = await getSessionToken();
  if (!token) {
    return NextResponse.json({ message: "Authentification requise." }, { status: 401 });
  }

  // Uniquement des segments simples (ids, noms de routes) : « .. » ou un « / » encodé
  // permettraient de sortir de /admin/* et d'appeler une autre route de l'API avec le token admin.
  if (!path.every((segment) => SAFE_SEGMENT.test(segment) && segment !== "." && segment !== "..")) {
    return NextResponse.json({ message: "Chemin invalide." }, { status: 400 });
  }
  const target = new URL(`${NEST_API_URL}/admin/${path.join("/")}${request.nextUrl.search}`);
  if (!target.pathname.startsWith("/admin/")) {
    return NextResponse.json({ message: "Chemin invalide." }, { status: 400 });
  }

  const hasBody = request.method !== "GET" && request.method !== "DELETE";
  const nestResponse = await fetch(target, {
    method: request.method,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(hasBody ? { "Content-Type": "application/json" } : {}),
    },
    body: hasBody ? await request.text() : undefined,
    cache: "no-store",
  });

  const text = await nestResponse.text();
  return new NextResponse(text, {
    status: nestResponse.status,
    headers: { "Content-Type": nestResponse.headers.get("Content-Type") ?? "application/json" },
  });
}

export async function GET(request: NextRequest, ctx: { params: Promise<{ path: string[] }> }) {
  const { path } = await ctx.params;
  return proxyToAdminApi(request, path);
}

export async function DELETE(request: NextRequest, ctx: { params: Promise<{ path: string[] }> }) {
  const { path } = await ctx.params;
  return proxyToAdminApi(request, path);
}

export async function POST(request: NextRequest, ctx: { params: Promise<{ path: string[] }> }) {
  const { path } = await ctx.params;
  return proxyToAdminApi(request, path);
}

export async function PATCH(request: NextRequest, ctx: { params: Promise<{ path: string[] }> }) {
  const { path } = await ctx.params;
  return proxyToAdminApi(request, path);
}
