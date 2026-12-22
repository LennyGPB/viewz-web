// Lien externe saisi par un utilisateur ou trouvé par l'IA : on ne garde que http(s).
// Bloque les `javascript:` / `data:` qui s'exécuteraient dans l'admin au clic.
// Un lien sans protocole (« instagram.com/monorga ») est ouvert en https.
export function safeHttpUrl(value: unknown): string | undefined {
  if (typeof value !== "string" || !value.trim()) return undefined;
  const raw = value.trim();
  const withScheme = /^[a-z][a-z0-9+.-]*:/i.test(raw) ? raw : `https://${raw}`;
  try {
    const url = new URL(withScheme);
    return url.protocol === "http:" || url.protocol === "https:" ? url.toString() : undefined;
  } catch {
    return undefined;
  }
}
