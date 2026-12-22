/**
 * Les 14 allergènes que la loi demande d'annoncer (annexe II du règlement européen 1169/2011), à cocher plat par plat.
 * Le Studio n'en déduit jamais un : il range ce que le restaurateur a coché ou écrit. Fichier partagé écran et serveur.
 */
export const ALLERGENES = [
  { cle: "gluten", fr: "Gluten", en: "Gluten", mots: /gluten|\bble\b|froment|seigle|\borge\b|avoine|epeautre/ },
  { cle: "crustaces", fr: "Crustacés", en: "Crustaceans", mots: /crustace|crevette|homard|crabe|langoust/ },
  { cle: "oeufs", fr: "Œufs", en: "Eggs", mots: /\boeufs?\b|\beggs?\b/ },
  { cle: "poissons", fr: "Poissons", en: "Fish", mots: /poisson|\bfish\b/ },
  { cle: "arachides", fr: "Arachides", en: "Peanuts", mots: /arachide|cacahuete|peanut/ },
  { cle: "soja", fr: "Soja", en: "Soya", mots: /\bsoja\b|\bsoya?\b/ },
  { cle: "lait", fr: "Lait", en: "Milk", mots: /\blait\b|lactose|\bmilk\b/ },
  { cle: "fruits-a-coque", fr: "Fruits à coque", en: "Nuts", mots: /fruits? a coques?|\bamandes?\b|noisette|\bnoix\b|cajou|pecan|pistache|macadamia|\bnuts?\b/ },
  { cle: "celeri", fr: "Céleri", en: "Celery", mots: /celeri|celery/ },
  { cle: "moutarde", fr: "Moutarde", en: "Mustard", mots: /moutarde|mustard/ },
  { cle: "sesame", fr: "Sésame", en: "Sesame", mots: /sesame/ },
  { cle: "sulfites", fr: "Sulfites", en: "Sulphites", mots: /sulfite|sulphite|anhydride sulfureux/ },
  { cle: "lupin", fr: "Lupin", en: "Lupin", mots: /\blupin/ },
  { cle: "mollusques", fr: "Mollusques", en: "Molluscs", mots: /mollusque|mollusc|\bmoules?\b|huitre|calamar|poulpe|saint[- ]jacques/ },
] as const;
export type Allergene = (typeof ALLERGENES)[number]["cle"];
export const AUCUN_ALLERGENE = "Aucun des 14";
/** Ce que le site écrit tant que le restaurateur n'a rien dit : jamais un silence qui passerait pour « sans allergène ». */
export const ALLERGENES_A_DEMANDER = "demandez-nous avant de commander";

const plat = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/œ/g, "oe").replace(/[’']/g, " ");
const AUCUN = /^aucun(?:e)?(?: des 14| allergene)?s?\b|^none\b|^sans allergene/;

/** Ce que dit le texte d'un plat : les allergènes reconnus, « aucun », et la précision libre écrite après un point-virgule. */
export function lireAllergenes(texte: string): { coches: Allergene[]; aucun: boolean; precision: string } {
  const [liste, ...reste] = texte.split(";"), t = plat(liste.trim());
  const coches = ALLERGENES.filter((a) => a.mots.test(t)).map((a) => a.cle);
  const aucun = !coches.length && AUCUN.test(t);
  // Un ancien texte libre : les morceaux non reconnus sont gardés dans la précision, jamais perdus.
  const inconnus = aucun ? [] : liste.split(/,|\bet\b/).map((x) => x.trim()).filter((x) => x && !ALLERGENES.some((a) => a.mots.test(plat(x))));
  return { coches, aucun, precision: [...inconnus, ...reste.map((x) => x.trim())].filter(Boolean).join(", ") };
}
export function ecrireAllergenes(o: { coches: readonly Allergene[]; aucun: boolean; precision?: string }): string {
  const base = o.coches.length ? ALLERGENES.filter((a) => o.coches.includes(a.cle)).map((a) => a.fr).join(", ") : o.aucun ? AUCUN_ALLERGENE : "";
  return [base, o.precision?.trim()].filter(Boolean).join(" ; ").slice(0, 200);
}
/** Le restaurateur a-t-il répondu pour ce plat (au moins un des 14, ou « Aucun des 14 ») ? */
export const allergenesRemplis = (texte: string): boolean => { const l = lireAllergenes(texte); return l.aucun || l.coches.length > 0; };
/** La ligne du site : toujours là, plat par plat. */
export const ligneAllergenes = (texte: string): string => `Allergènes : ${allergenesRemplis(texte) ? texte.trim().replace(/^Aucun des 14/, "aucun des 14 à déclarer") : ALLERGENES_A_DEMANDER}`;
