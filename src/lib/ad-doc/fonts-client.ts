/**
 * Polices dans le navigateur (éditeur visuel) : même résolution que le serveur (`media/fonts.ts › font`) — famille
 * inconnue → Inter, italique si chargée, sinon graisse disponible la plus proche — et mêmes alias (« Famille@600 »).
 * La chaîne « font » produite est identique à celle du rendu serveur : aperçu et export emploient la même police.
 */
export type FontCatalog = Record<string, { kind: string; weights: { weight: number; alias: string; file: string }[]; italic: { alias: string; file: string } | null }>;

export function resolveFont(cat: FontCatalog, family: string, weight: number, italic: boolean): { alias: string; file: string } | null {
  const def = cat[family] ?? cat.Inter;
  if (!def) return null;
  if (italic && def.italic) return def.italic;
  const w = plusProche(def.weights, weight);
  return w ? { alias: w.alias, file: w.file } : null;
}

const plusProche = <W extends { weight: number }>(l: W[], weight: number): W | undefined => l.slice().sort((a, b) => Math.abs(a.weight - weight) - Math.abs(b.weight - weight))[0];

/** Graisses à proposer et celle qui est vraiment dessinée : après un changement de police, l'ancienne graisse peut ne pas exister dans la nouvelle. */
export function graisses(cat: FontCatalog, family: string, weight: number): { choix: number[]; dessinee: number } {
  const l = (cat[family] ?? cat.Inter)?.weights ?? [];
  return l.length ? { choix: l.map((w) => w.weight), dessinee: plusProche(l, weight)!.weight } : { choix: [weight], dessinee: weight };
}

export const fontString = (cat: FontCatalog, family: string, weight: number, size: number, italic: boolean) => {
  const r = resolveFont(cat, family, weight, italic);
  return `${size}px "${r?.alias ?? "Inter@400"}"`;
};

/** Polices utilisées par un document (à charger avant le premier rendu). */
export function docFonts(cat: FontCatalog, layers: { kind: string; font?: { family: string; weight: number; italic: boolean } }[]) {
  const out = new Map<string, string>();
  for (const l of layers) {
    if (!l.font) continue;
    const r = resolveFont(cat, l.font.family, l.font.weight, l.font.italic);
    if (r) out.set(r.alias, r.file);
  }
  return out;
}
