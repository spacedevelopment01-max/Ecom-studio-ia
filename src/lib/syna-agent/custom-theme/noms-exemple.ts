/**
 * LES PHOTOS D'EXEMPLE N'ONT PLUS DE NOM QUI PARLE (22 décembre 2026). Les fichiers de la bibliothèque portent le nom de ce qu'ils montraient dans
 * d'anciens essais, et celui qui écrit le site d'un client n'a rien à y lire. Il voit un repère neutre, toujours le même pour une même photo ; sa
 * réponse retrouve le vrai nom. Les cartes de lieu gardent le leur : ce ne sont pas des photos à créer.
 */
import crypto from "node:crypto";

const EXEMPLE = /photos\/(?!(?:carte|map|plan)-|photo-[0-9a-f]{8}\.)([\w-]+)\.(webp|png|jpe?g)/g;
export function sansNomDExemple(texte: string): { texte: string; rendre: <T>(reponse: T) => T } {
  const vrais = new Map<string, string>();
  const neutre = texte.replace(EXEMPLE, (vrai, nom: string, ext: string) => {
    const repere = `photos/photo-${crypto.createHash("sha1").update(`${nom}.${ext}`).digest("hex").slice(0, 8)}.${ext}`;
    vrais.set(repere, vrai);
    return repere;
  });
  // Le repère se rend avec ou sans son dossier : SINA ne recopie parfois que le nom du fichier.
  const rendre = <T,>(reponse: T): T => {
    if (!vrais.size || reponse == null) return reponse;
    return JSON.parse(JSON.stringify(reponse).replace(/(photos\/)?(photo-[0-9a-f]{8}\.(?:webp|png|jpe?g))/g, (m, dossier: string | undefined, f: string) => { const v = vrais.get(`photos/${f}`); return !v ? m : dossier ? v : v.slice("photos/".length); })) as T;
  };
  return { texte: neutre, rendre };
}
