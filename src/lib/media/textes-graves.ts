/**
 * CE QUI SE LIT DANS UNE IMAGE CRÉÉE PAR L'IA (22 décembre 2026). Ses publications et ses publicités sont des images entières : leur titre,
 * leurs points et leurs prix sont dessinés dedans. Le Studio garde ces textes avec le fichier (`meta.aiPost.texts`). Avant, seuls le titre et
 * le bouton étaient relus : un prix écrit dans un point de l'image passait inaperçu quand il changeait.
 */
import { json } from "../db";
import { assetMeta, getAsset } from "../library";

/** Ces champs décrivent la photo ou la mise en page : personne ne les lit dans l'image. */
const PAS_ECRITS = new Set(["scene", "concept", "kind", "visual", "look", "photo", "layout", "style"]);

export function textesGraves(textes: unknown): string[] {
  if (typeof textes === "string") return textes.trim() ? [textes] : [];
  if (Array.isArray(textes)) return textes.flatMap(textesGraves);
  if (!textes || typeof textes !== "object") return [];
  return Object.entries(textes).flatMap(([k, v]) => (PAS_ECRITS.has(k) ? [] : textesGraves(v)));
}
export const textesDeLImage = (meta: unknown): string[] => textesGraves((meta as { aiPost?: { texts?: unknown } } | null)?.aiPost?.texts);
/** Tout ce qui se lit dans les images d'une publication (`posts.media`). */
export const textesDesMedias = (media: string | null | undefined): string[] =>
  json<string[]>(media ?? "[]", []).flatMap((aid) => { const a = getAsset(aid); return a && !a.deleted_at ? textesDeLImage(assetMeta(a)) : []; });

export type Correction = { avant: string; apres: string };
const echappe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const motif = (c: Correction) => new RegExp(echappe(c.avant.trim()).replace(/(?:\\?[\s\u00a0\u202f])+/g, "[\\s\\u00a0\\u202f]+").replace(/['’]/g, "['’]"), "g");
/** Le même objet (textes, blocs, contrat de création), avec les corrections portées partout où le texte apparaît. */
export function corrigerTextes<T>(x: T, corrections: readonly Correction[]): T {
  if (typeof x === "string") return corrections.reduce<string>((t, c) => t.replace(motif(c), () => c.apres.trim()), x) as T;
  if (Array.isArray(x)) return x.map((v) => corrigerTextes(v, corrections)) as T;
  if (!x || typeof x !== "object") return x;
  return Object.fromEntries(Object.entries(x).map(([k, v]) => [k, corrigerTextes(v, corrections)])) as T;
}
export const estEcrit = (textes: readonly string[], avant: string): boolean => { const m = motif({ avant, apres: "" }); return textes.some((t) => { m.lastIndex = 0; return m.test(t); }); };
