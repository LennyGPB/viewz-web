import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { SESSION_COOKIE } from "./lib/session";

// Contrôle "optimiste" : on ne vérifie que la présence du cookie de session
// pour éviter un aller-retour vers l'API sur chaque requête (voir doc Next).
// L'autorité réelle (rôle ADMIN valide) est revérifiée auprès de l'API dans
// app/admin/layout.tsx, et de toute façon systématiquement re-vérifiée par
// l'API NestJS elle-même (AdminGuard) sur chaque route /admin/*.
const MUTATING_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);

// Requête envoyée par une page d'un autre site (ou d'un sous-domaine) : refusée. Le cookie
// d'admin est en SameSite=Strict, ceci est une seconde barrière contre les requêtes forgées.
// Sans en-tête Origin ni Sec-Fetch-Site (outil en ligne de commande), aucun cookie
// n'est envoyé automatiquement : pas de risque, la requête passe.
function isCrossSiteRequest(request: NextRequest) {
  const origin = request.headers.get("origin");
  if (origin) {
    const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
    try {
      return new URL(origin).host !== host;
    } catch {
      return true;
    }
  }
  const fetchSite = request.headers.get("sec-fetch-site");
  return fetchSite !== null && fetchSite !== "same-origin" && fetchSite !== "none";
}

export function proxy(request: NextRequest) {
  if (request.nextUrl.pathname.startsWith("/api/") && MUTATING_METHODS.has(request.method) && isCrossSiteRequest(request)) {
    return NextResponse.json({ message: "Requête refusée." }, { status: 403 });
  }

  const hasSession = request.cookies.has(SESSION_COOKIE);

  if (request.nextUrl.pathname.startsWith("/admin") && !hasSession) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("from", request.nextUrl.pathname);
    return NextResponse.redirect(loginUrl);
  }

  if (request.nextUrl.pathname === "/login" && hasSession) {
    return NextResponse.redirect(new URL("/admin", request.url));
  }

  // Pages admin et connexion : vraie CSP avec un nonce par requête (Next l'applique à ses
  // propres scripts). Un `javascript:` ou un script injecté ne peut pas s'exécuter.
  if (request.nextUrl.pathname.startsWith("/admin") || request.nextUrl.pathname === "/login") {
    const nonce = btoa(crypto.randomUUID());
    const csp = adminCsp(nonce);
    const requestHeaders = new Headers(request.headers);
    requestHeaders.set("x-nonce", nonce);
    requestHeaders.set("Content-Security-Policy", csp);
    const response = NextResponse.next({ request: { headers: requestHeaders } });
    response.headers.set("Content-Security-Policy", csp);
    return response;
  }

  return NextResponse.next();
}

function adminCsp(nonce: string) {
  const dev = process.env.NODE_ENV === "development";
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${dev ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' https://fonts.gstatic.com data:",
    // Photos, affiches et vidéos viennent du stockage R2 ou de sites d'événements.
    "img-src 'self' https: data: blob:",
    "media-src 'self' https: blob:",
    // Envoi direct des fichiers vers R2 (URL signée).
    "connect-src 'self' https:",
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join("; ");
}

export const config = {
  matcher: ["/admin/:path*", "/login", "/api/:path*"],
};
