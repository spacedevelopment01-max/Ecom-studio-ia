/**
 * LES REPRISES DE QUALITÉ AU COMPTE DU CLIENT (30 novembre 2026).
 *
 * Décision du propriétaire, relayée : à la question « Tu veux que toutes les reprises, partout dans le Studio, soient
 * payées par le client ? », sa réponse : « Oui ». Il avait écrit avant : « J'ai dit que j'allais le studio prenais en
 * charge les erreurs, c'est sur le compte des clients ».
 *
 *  - Une REPRISE DE QUALITÉ (un relecteur refuse, un contrôle gratuit fait réécrire, une esquisse écartée est remplacée,
 *    une réponse de SINA est réécrite après le contrôle ou la relectrice) est comptée sur le budget d'IA du client, comme
 *    le premier essai, toujours en pourcentage, jamais en euros.
 *  - Le PRIX ANNONCÉ (le coût probable de la carte, le seul chiffre qu'il voit) compte la part PROBABLE des reprises, au
 *    taux mesuré dans les essais réels (`TAUX_DES_REPRISES`, avec la source de chaque taux). Le PLAFOND de la tâche (en
 *    coulisses) les compte TOUTES. Avant l'appel qui ferait dépasser le double de l'annonce, ou quand son budget du mois
 *    ne suffit plus, la tâche s'arrête proprement, garde ce qui est fait, et SINA lui demande s'il veut continuer
 *    (`depense-annoncee.ts`, une seule façon de faire).
 *  - Une PANNE TECHNIQUE n'est pas une reprise de qualité et ne change pas : un appel au résultat incertain n'est jamais
 *    relancé tout seul ; une réponse coupée ou mal formée redemandée (`callTry > 0`), un dépôt différé abandonné, un essai
 *    raté par l'outil restent à la charge du Studio, dans la borne du Studio de la tâche (`borne-du-studio.ts`), qui ne
 *    bouge pas.
 *
 * Un taux non mesuré le dit (`mesure: false`) : c'est une hypothèse, à remplacer par la mesure du prochain essai réel.
 */

export type TauxDeReprise = { taux: number; mesure: boolean; source: string };

/** La part hypothétique d'une reprise quand rien n'est mesuré : une sur quatre (celle des images de l'atelier, `REPRISE_PROBABLE.image`). */
export const TAUX_NON_MESURE = 0.25;

export const TAUX_DES_REPRISES = {
  /** Un tour de remplacement des esquisses écartées (une planche de six et une relecture) par recherche. */
  esquisses: { taux: 1, mesure: true, source: "essai réel de la maroquinerie (27 novembre 2026) : 11 esquisses correctes sur 12 dès les deux planches, 1 remplacée en 1 tour (tests/fixtures/maroquinerie-esquisses/esquisses.json, champ compte) ; Écume, premier passage du 25 novembre : 8 gardées sur 12 (docs/studio/ESSAI-ECUME.md). Un tour à chaque essai réel." },
  /** La réécriture du métier quand son contrôle gratuit le refuse. */
  metier: { taux: TAUX_NON_MESURE, mesure: false, source: "non mesuré : aucun compte rendu ne relève de réécriture ; hypothèse d'une sur quatre" },
  /** Un logo fini refait (le logo et sa relecture), par logo. */
  logoFini: { taux: 0.5, mesure: false, source: "estimé : Racine, 25 novembre 2026, 4 logos finis refusés sur 4 avec les règles d'avant, puis 0 sur 4 rejugés par le code avec les règles d'aujourd'hui (docs/studio/LOGO-METHODE-DES-GRAPHISTES.md) ; la moitié, en attendant la mesure d'un essai complet" },
  /** Le texte de finalisation réécrit quand son contrôle gratuit le refuse. */
  texteDuLogo: { taux: TAUX_NON_MESURE, mesure: false, source: "non mesuré ; hypothèse d'une sur quatre" },
  /** Une planche de marque refaite (l'image et sa relecture), par planche. */
  planche: { taux: 0.8, mesure: true, source: "4 premières planches refusées sur 5 dans les essais réels : Écume A-1 et B-1, Havane A-1, Mouture B-1 refusées, Mouture A-1 gardée (tests/fixtures/ecume-planches, ecume-planches-2, havane-planches, torrefacteur-planches)" },
  /** Les valeurs du métier de la planche réécrites quand leur contrôle gratuit les refuse. */
  valeurs: { taux: TAUX_NON_MESURE, mesure: false, source: "non mesuré ; hypothèse d'une sur quatre" },
  /** Une image de la planche en vrai refaite, par image (et la relecture de son groupe). */
  enVrai: { taux: 9 / 17, mesure: true, source: "essai réel de Mouture (26 novembre 2026) : 9 images à refaire sur 17, rejugées par le code corrigé sur les vrais fichiers (docs/studio/ESSAI-TORREFACTEUR.md) ; Écume : 13 gardées sur 17 après sa reprise (docs/studio/ESSAI-ECUME.md)" },
  /** Un produit de la planche en vrai refait avec la photo du client, par produit. */
  produitEnVrai: { taux: 1, mesure: true, source: "essai réel de Mouture (26 novembre 2026) : les 3 produits à refaire sur 3 (produit-1, produit-2, produit-3, docs/studio/ESSAI-TORREFACTEUR.md)" },
  /** Une petite version du logo en haute définition refaite, par version. */
  logoEnHd: { taux: 1 / 3, mesure: true, source: "essai réel de Havane : le badge refusé, l'icône et le favicon gardés, 1 sur 3 (tests/fixtures/havane-planche-en-vrai/relecture-logos-hd-verdict.json)" },
  /** Une image de la marque finie ou d'une ancienne planche refaite, par image. */
  imageDeLaMarque: { taux: TAUX_NON_MESURE, mesure: false, source: "non mesuré pour la marque finie ; hypothèse d'une sur quatre (src/lib/atelier/prix.ts, REPRISE_PROBABLE.image)" },
  /** Un visuel de publication refait après un refus, par publication. */
  publication: { taux: TAUX_NON_MESURE, mesure: false, source: "non mesuré ; hypothèse d'une sur quatre (src/lib/atelier/prix.ts, REPRISE_PROBABLE.image)" },
  /** Une image d'essai d'un produit sans photo refaite (l'image et sa relecture), par produit ; studio d'essai seulement. */
  imageDEssai: { taux: TAUX_NON_MESURE, mesure: false, source: "non mesuré : aucune image d'essai de produit n'a encore été faite pour de vrai (30 novembre 2026) ; hypothèse d'une sur quatre" },
  /** La réponse à un avis Google réécrite après la relecture du code. */
  avisGoogle: { taux: TAUX_NON_MESURE, mesure: false, source: "non mesuré ; hypothèse d'une sur quatre" },
} as const satisfies Record<string, TauxDeReprise>;

/**
 * Le prix d'une création, reprises comprises : le probable y ajoute la part mesurée des reprises (`taux` × le coût
 * probable d'une reprise), le plafond toutes les reprises possibles (`reprises` × le coût maximal d'une reprise).
 */
export function avecLesReprises(q: { maxMicro: number; probableMicro: number }, reprise: { max: number; probable: number }, o: { reprises: number; taux: number }): { maxMicro: number; probableMicro: number } {
  const n = Number.isFinite(o.reprises) && o.reprises > 0 ? o.reprises : 0, t = n > 0 && Number.isFinite(o.taux) && o.taux > 0 ? o.taux : 0;
  return { maxMicro: Math.ceil(q.maxMicro + n * Math.max(0, reprise.max)), probableMicro: Math.ceil(q.probableMicro + t * Math.max(0, reprise.probable)) };
}
