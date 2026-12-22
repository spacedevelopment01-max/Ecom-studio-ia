/** Uniquement l'adresse HTTPS du port privé choisie par le lanceur. Aucun en-tête de requête n'est utilisé. */
export function studioCodespaceUrl(): string | null {
  const name = process.env.CODESPACE_NAME;
  const url = process.env.STUDIO_CIEL_CODESPACE;
  if (process.env.CODESPACES !== "true" || !name || !/^[a-z0-9-]+$/.test(name)) return null;
  return url === `https://${name}-3000.app.github.dev` ? url : null;
}
