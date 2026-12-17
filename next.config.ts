import type { NextConfig } from "next";

// En-têtes de sécurité sur tout le site. Pas de CSP complète pour ne pas casser les scripts :
// seule frame-ancestors, qui interdit d'afficher le site (et l'admin) dans une iframe.
const securityHeaders = [
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
  images: {
    // 75 = défaut de Next ; 95 réservé aux grands visuels plein écran (hero),
    // dont les dégradés sombres se dégradent trop à 75.
    qualities: [75, 95],
  },
};

export default nextConfig;
