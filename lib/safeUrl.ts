// Lien externe saisi par un utilisateur ou trouvé par l'IA : on ne garde que http(s).
// Bloque les `javascript:` / `data:` qui s'exécuteraient dans l'admin au clic.
export function safeHttpUrl(value: unknown): string | undefined {
  if (typeof value !== "string" || !value.trim()) return undefined;
  try {
    const url = new URL(value.trim());
    return url.protocol === "http:" || url.protocol === "https:" ? url.toString() : undefined;
  } catch {
    return undefined;
  }
}
