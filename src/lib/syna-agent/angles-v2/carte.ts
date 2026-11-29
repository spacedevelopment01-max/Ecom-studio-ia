/**
 * LA CARTE D'UNE STRATÉGIE, telle que le client la lit (29 novembre 2026, ses mots devant la carte de l'essai : « Ça doit être
 * plus facile à lire et à comprendre et plus jolie dans l'ergonomie »). Ici, sans serveur ni appel : ce que la carte montre.
 *
 *  - Quatre lignes courtes qui se lisent en dix secondes (« Pour qui », « Ce qui les décide », « Ce qu'ils ressentiront »,
 *    « Une idée de campagne »). Elles viennent du résumé écrit par la vérification après coup (un autre modèle que le
 *    créatif), fidèle au texte créé ; la création ne reçoit aucune règle de plus. Chaque phrase du résumé est contrôlée par
 *    le code : une seule phrase, courte, sans marque de mise en forme, sans mot d'initié, sans chiffre absent du texte créé.
 *    Une phrase refusée, ou un résumé absent : la première phrase de la partie du texte créé (solution de secours).
 *  - Trois conditions au plus, sans marque de mise en forme ; une condition sur les chiffres à prouver reste toujours.
 *  - Aucune marque de mise en forme (astérisques, dièses, soulignés) dans tout ce qui est montré.
 */

/** Le résumé pour la carte, écrit par la vérification après coup. */
export type CarteDeLaStrategie = { pourQui: string; ceQuiLesDecide: string; ceQuIlsRessentiront: string; ideeDeCampagne: string };
export const LIGNES_DE_LA_CARTE = ["pourQui", "ceQuiLesDecide", "ceQuIlsRessentiront", "ideeDeCampagne"] as const;
export type LigneDeLaCarte = (typeof LIGNES_DE_LA_CARTE)[number];

/** La partie du texte créé d'où vient chaque ligne, quand le résumé manque. */
export const PARTIE_DE_SECOURS: Record<LigneDeLaCarte, "clientele" | "pourquoi" | "emotion" | "campagne"> = {
  pourQui: "clientele", ceQuiLesDecide: "pourquoi", ceQuIlsRessentiront: "emotion", ideeDeCampagne: "campagne",
};

/** Une phrase du résumé : 160 signes et 26 mots au plus. */
export const PHRASE_COURTE = { signes: 160, mots: 26 } as const;
/** Les mots d'initié qui ne vont jamais sur la carte (le client n'est pas du métier). */
const MOTS_D_INITIE = /(?<![\p{L}])(positionnements?|psychologies?|personas?|cibles?|ciblages?|insights?|storytelling|branding|marketing|funnel|tunnel de conversion|leviers?|segments?|USP|KPI|awareness)(?![\p{L}])/iu;
/** Une marque de mise en forme, où qu'elle soit. */
const MISE_EN_FORME = /\*|`|(^|\s)#{1,6}\s|(^|\n)\s*[-•>]\s|__|(?<![\p{L}\p{N}])_(?=\S)|\[[^\]]*\]\(/u;

/** Le texte sans aucune marque de mise en forme (aucun mot changé). */
export function sansMarques(t: string): string {
  return t
    .replace(/^[ \t]{0,3}#{1,6}[ \t]+/gm, "")
    .replace(/^[ \t]*(?:[-*+•▪◦])[ \t]+/gm, "")
    .replace(/^[ \t]*>[ \t]?/gm, "")
    .replace(/```[\w-]*|`/g, "")
    .replace(/\*\*|__/g, "")
    .replace(/(^|[^\p{L}\p{N}])_(?=\S)([^_\n]*?\S)_(?![\p{L}\p{N}])/gu, "$1$2")
    .replace(/\*/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Les phrases d'un texte, sans couper à l'intérieur des guillemets « … » ni après une abréviation d'une lettre (« M. »).
 */
export function phrasesDe(texte: string): string[] {
  const t = sansMarques(texte), out: string[] = [];
  let debut = 0, guillemets = 0;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (c === "«") guillemets++;
    else if (c === "»") {
      guillemets = Math.max(0, guillemets - 1);
      // Une citation qui finit la phrase (« … ici. » Un trait…) : la phrase s'arrête après le guillemet.
      if (guillemets === 0 && /[.!?…]\s*$/.test(t.slice(debut, i)) && /^\s+[\p{Lu}«]/u.test(t.slice(i + 1))) {
        out.push(t.slice(debut, i + 1).trim());
        debut = i + 1;
      }
    }
    else if (guillemets === 0 && /[.!?…]/.test(c)) {
      let fin = i + 1;
      while (fin < t.length && /[.!?…»”"]/.test(t[fin])) fin++;
      const apres = t.slice(fin);
      const motAvant = /(?:^|\s)(\p{L})$/u.test(t.slice(debut, i));
      if ((apres === "" || /^\s+[\p{Lu}«“"0-9]/u.test(apres)) && !motAvant) {
        out.push(t.slice(debut, fin).trim());
        debut = fin;
        i = fin - 1;
      }
    }
  }
  const reste = t.slice(debut).trim();
  if (reste) out.push(reste);
  return out.filter(Boolean);
}

/** La première phrase d'une partie ; si elle n'est qu'un titre (moins de cinq mots), la suivante la complète. */
export function premierePhrase(texte: string): string {
  const p = phrasesDe(texte);
  if (!p.length) return "";
  // Un titre seul (moins de cinq mots, ou un nom entre guillemets comme « Même robe, autre soir ») : la phrase suivante le complète.
  const titreSeul = (p[0].match(/[\p{L}\p{N}]+/gu) ?? []).length < 5 || /^«[^«»]+»[.!?…]?$/u.test(p[0]);
  if (p.length > 1 && titreSeul) return `${p[0]} ${p[1]}`;
  return p[0];
}

const chiffresDe = (t: string): string[] => t.match(/\d+(?:[.,]\d+)?/g) ?? [];

/**
 * Une phrase du résumé est-elle montrable ? Une seule phrase, courte, sans marque de mise en forme, sans mot d'initié, et
 * chaque chiffre se lit dans le texte créé (rien d'inventé). La raison du refus, ou null.
 */
export function refusDeLaPhrase(phrase: string, texteCree: string): string | null {
  const p = phrase.trim();
  if (!p) return "vide";
  if (MISE_EN_FORME.test(p)) return "marque de mise en forme";
  if (p.length > PHRASE_COURTE.signes || p.split(/\s+/).length > PHRASE_COURTE.mots) return "trop longue";
  if (phrasesDe(p).length > 1) return "plus d'une phrase";
  if (MOTS_D_INITIE.test(p)) return "mot d'initié";
  const source = chiffresDe(texteCree);
  if (chiffresDe(p).some((n) => !source.includes(n))) return "chiffre absent du texte créé";
  return null;
}

type PartiesDuTexte = Record<"clientele" | "pourquoi" | "emotion" | "campagne", string> & Partial<Record<"titre" | "psychologie" | "positionnement" | "signature" | "accroche", string>>;

/**
 * Les quatre lignes de la carte : le résumé quand chaque phrase passe le contrôle du code, sinon (phrase par phrase) la
 * première phrase de la partie du texte créé. `deSecours` : les lignes qui viennent du texte créé.
 */
export function lignesDeLaCarte(s: PartiesDuTexte & { carte?: Partial<CarteDeLaStrategie> | null }): { lignes: Record<LigneDeLaCarte, string>; deSecours: LigneDeLaCarte[] } {
  const texteCree = [s.titre, s.clientele, s.psychologie, s.pourquoi, s.emotion, s.positionnement, s.signature, s.accroche, s.campagne].filter(Boolean).join(" ");
  const deSecours: LigneDeLaCarte[] = [];
  const lignes = Object.fromEntries(LIGNES_DE_LA_CARTE.map((l) => {
    const r = String(s.carte?.[l] ?? "").replace(/\s+/g, " ").trim();
    if (r && !refusDeLaPhrase(r, texteCree)) return [l, r];
    deSecours.push(l);
    return [l, premierePhrase(s[PARTIE_DE_SECOURS[l]])];
  })) as Record<LigneDeLaCarte, string>;
  return { lignes, deSecours };
}

/** Le résumé gardé : seules les phrases qui passent le contrôle du code ; null si aucune. */
export function carteControlee(carte: Partial<CarteDeLaStrategie> | null | undefined, texteCree: string): Partial<CarteDeLaStrategie> | null {
  if (!carte) return null;
  const gardees = LIGNES_DE_LA_CARTE.flatMap((l) => {
    const r = String(carte[l] ?? "").replace(/\s+/g, " ").trim();
    return r && !refusDeLaPhrase(r, texteCree) ? [[l, r] as const] : [];
  });
  return gardees.length ? Object.fromEntries(gardees) : null;
}

/** Trois conditions au plus, sans marque de mise en forme ; celle des chiffres à prouver (le code a le dernier mot) reste. */
export const CONDITIONS_DE_LA_CARTE = 3;
export function conditionsDeLaCarte(conditions: readonly string[]): string[] {
  const propres = [...new Set(conditions.map(sansMarques).filter(Boolean))];
  const garde = propres.slice(0, CONDITIONS_DE_LA_CARTE);
  const chiffres = propres.find((c) => /^(Ces chiffres ne seront écrits qu'une fois prouvés|Ce qui suit doit être prouvé)/.test(c));
  if (chiffres && !garde.includes(chiffres)) garde[garde.length - 1] = chiffres;
  return garde;
}

/**
 * Pour l'affichage : les espaces de la typographie française deviennent insécables (après « et avant », :, ;, ?, !), pour
 * qu'un guillemet ou un deux-points ne reste jamais seul en début de ligne. Aucun mot n'est changé.
 */
export function insecables(t: string): string {
  return t.replace(/«\s+/g, "« ").replace(/\s+([»:;?!])/g, " $1");
}
