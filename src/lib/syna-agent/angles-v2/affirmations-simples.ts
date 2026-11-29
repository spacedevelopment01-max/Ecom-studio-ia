/**
 * LES AFFIRMATIONS SIMPLES DE L'ÉTUDE (décision du chef d'orchestre après l'essai réel du 28 novembre 2026 : « on découpe en
 * affirmations simples, comme ma référence. Une affirmation = un chiffre, un prix ou un fait, avec sa page à elle. Chaque
 * chiffre d'un paragraphe et chaque étude citée deviennent une affirmation à part. […] Le texte de l'étude montré au
 * client ne change pas. »).
 *
 * À l'essai, une affirmation était un paragraphe entier : plusieurs chiffres, parfois plusieurs études, rattachés à une
 * seule page ; le vérificateur ne pouvait dire que « partiel ». Le code découpe maintenant, sans IA :
 *
 *  - chaque chiffre ou prix d'une phrase devient une affirmation, avec le morceau de phrase qui le porte et la phrase
 *    entière ; les chiffres qui vont ensemble restent ensemble (un intervalle « 13 à 22 € », « 85 % … sous 250 € », une
 *    dimension « 38 × 30 cm ») ; l'année ou la date d'une donnée reste dans sa phrase, jamais une affirmation à elle seule
 *    quand la phrase porte un autre chiffre ;
 *  - une phrase sans chiffre qui rapporte ce que dit ou fait une source nommée (une étude, une enquête, une marque, un
 *    atelier) devient un fait ;
 *  - SA page : la source nommée dans la phrase quand l'étude cite sa page, sinon la citation la plus proche dans son
 *    paragraphe (ou sa cellule de tableau), celle qui la suit d'abord. Un chiffre sans page à lui reste « non vérifiable » ;
 *  - ni les phrases de conseil (« vous », « je ») ni celles qui parlent de la marque du client : ce sont les faits du client,
 *    pas ceux de l'étude ; un chiffre du client (son prix) n'est pas une affirmation de l'étude, sauf quand la phrase le
 *    prête à quelqu'un d'autre ;
 *  - les chiffres de mise en scène (règle de `sansMiseEnScene`) ne sont jamais des chiffres à vérifier.
 */
import { sansMiseEnSceneMemeLongueur } from "./verification-strategies";
import type { Affirmation } from "./dossier";

export type CitationDuTexte = { url: string; titre: string; debut: number; fin: number };
export type GenreDAffirmation = "chiffre" | "prix" | "fait";
/** Une affirmation simple : un chiffre, un prix ou un fait ; `url` vide quand elle n'a pas de page à elle. */
export type AffirmationSimple = Affirmation & { genre: GenreDAffirmation; chiffres: string[]; phrase: string };

/** Les affirmations gardées au plus (l'étude en porte une soixantaine à l'essai). */
export const AFFIRMATIONS_MAX = 120;

/** Les citations écrites dans le texte (« ([site.fr](https://…)) »), là où l'outil de recherche pose ses annotations. */
export function citationsDuTexte(texte: string): CitationDuTexte[] {
  const out: CitationDuTexte[] = [];
  for (const m of texte.matchAll(/\(\[([^\]\n]*)\]\((https?:\/\/[^)\s]+)\)\)|\[([^\]\n]*)\]\((https?:\/\/[^)\s]+)\)/g)) {
    out.push({ url: m[2] ?? m[4], titre: m[1] ?? m[3] ?? "", debut: m.index ?? 0, fin: (m.index ?? 0) + m[0].length });
  }
  return out;
}

const blancs = (m: string) => " ".repeat(m.length);
/** Le texte sans liens, citations ni marques de mise en forme, À LA MÊME LONGUEUR (les positions des citations tiennent). */
function texteNettoye(texte: string, citations: CitationDuTexte[]): string {
  let t = texte;
  for (const c of citations) if (c.fin > c.debut && c.debut >= 0 && c.fin <= t.length) t = t.slice(0, c.debut) + blancs(t.slice(c.debut, c.fin)) + t.slice(c.fin);
  t = t.replace(/\(\[[^\]\n]*\]\([^)\s]*\)\)|\]\([^)\s]*\)/g, blancs).replace(/\*\*|__|`|\*/g, blancs).replace(/\[(?=[^\]\n]*\])/g, " ");
  return sansMiseEnSceneMemeLongueur(t);
}

type Bloc = { debut: number; fin: number };
/** Les paragraphes, les lignes de liste et les cellules de tableau, sans les titres ni les lignes de séparation. */
function blocsDuTexte(t: string): Bloc[] {
  const out: Bloc[] = [];
  let i = 0;
  for (const ligne of t.split("\n")) {
    const d = i;
    i += ligne.length + 1;
    // Ni les titres, ni les lignes de séparation, ni les textes proposés au client (citations en retrait « > »).
    if (!ligne.trim() || /^\s{0,3}[#>]/.test(ligne) || /^\s*\|?\s*:?-{3,}/.test(ligne)) continue;
    if (/^\s*\|/.test(ligne)) {
      let k = d;
      for (const cellule of ligne.split("|")) { if (cellule.trim()) out.push({ debut: k, fin: k + cellule.length }); k += cellule.length + 1; }
    } else out.push({ debut: d, fin: d + ligne.length });
  }
  return out;
}

/** Les phrases d'un bloc (positions dans le texte). */
function phrasesDuBloc(t: string, b: Bloc): Bloc[] {
  const s = t.slice(b.debut, b.fin), out: Bloc[] = [];
  let d = 0;
  for (const m of s.matchAll(/[.!?…](?=\s+[«"“(\p{Lu}\d]|\s*$)/gu)) {
    const f = (m.index ?? 0) + 1;
    if (f - d > 1) out.push({ debut: b.debut + d, fin: b.debut + f });
    d = f;
  }
  if (s.slice(d).trim()) out.push({ debut: b.debut + d, fin: b.fin });
  return out;
}

const MOIS = "janvier|février|fevrier|mars|avril|mai|juin|juillet|août|aout|septembre|octobre|novembre|décembre|decembre";
const UNITE_PRIX = /^\s?(?:€|euros?\b|M€|k€|EUR\b)/u;
/** Les nombres d'une phrase, avec leur rôle : date (contexte de la donnée), insignifiant, ou chiffre à vérifier. */
type Nombre = { debut: number; fin: number; prix: boolean };
function nombresDe(t: string, p: Bloc): Nombre[] {
  const s = t.slice(p.debut, p.fin), out: Nombre[] = [];
  for (const m of s.matchAll(/(?<![\p{L}\d.,/])\d{1,3}(?:[ \u00a0\u202f.]\d{3})+(?:,\d+)?(?![\d])|(?<![\p{L}\d.,/])\d+(?:,\d+)?(?![\d/])/gu)) {
    const brut = m[0], i = m.index ?? 0, apres = s.slice(i + brut.length, i + brut.length + 14), avant = s.slice(Math.max(0, i - 3), i);
    // La taille de l'échantillon d'une enquête (« mené auprès de 2 000 personnes ») est la portée de la donnée, pas une affirmation.
    if (/(?:auprès\s+d(?:e\s|['’])|échantillon\s+de\s|panel\s+de\s)\s*$/iu.test(s.slice(Math.max(0, i - 25), i))) continue;
    const prix = UNITE_PRIX.test(apres);
    const pourcent = /^\s?%/.test(apres);
    // Une date : un jour suivi de son mois, une année seule (« en 2023 », « mars 2025 »), une date écrite « 27/08/2026 ».
    if (new RegExp(`^\\s(?:${MOIS})(?![\\p{L}])`, "iu").test(apres)) continue;
    if (/^(?:19|20)\d{2}$/.test(brut) && !prix && !pourcent) continue;
    if (/\/\s*$/.test(avant)) continue;
    // Un seul chiffre ne compte que s'il est un prix, un pourcentage ou un supplément (« 1 Français sur 2 », une liste numérotée).
    if (brut.replace(/\D/g, "").length < 2 && !prix && !pourcent && !/\+\s?$/.test(avant)) continue;
    out.push({ debut: p.debut + i, fin: p.debut + i + brut.length, prix });
  }
  return out;
}

/** Ce qui sépare deux chiffres qui ne vont pas ensemble (« 327 734 habitants et 175 195 ménages », « 13 € […] ; 18 € »). */
const SEPARATEUR = /,\s|;\s|\s:\s|\s[–—·]\s|\s\/\s|\s(?:et|dont|contre|puis|mais|ou|tandis que|alors que)\s/giu;
function dernierSeparateur(t: string, d: number, f: number): { debut: number; fin: number } | null {
  let r: { debut: number; fin: number } | null = null;
  for (const m of t.slice(d, f).matchAll(SEPARATEUR)) r = { debut: d + (m.index ?? 0), fin: d + (m.index ?? 0) + m[0].length };
  return r;
}

const souple = (x: string) => x.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");
const propre = (x: string) => x.replace(/\s+/g, " ").replace(/\s+([.,)])/g, "$1").replace(/(\p{L}['’])\s+/gu, "$1").replace(/^[\s,;:–—\-.>]+/, "").replace(/[\s,;:–—\-]+$/, "").trim();
const SANS_CITATIONS = /«[^»]*»|“[^”]*”/g;
/** Conseil au client ou raisonnement de l'auteur : jamais une affirmation de l'étude. */
const PERSONNE = /(?<![\p{L}-])(?:(?:je|vous|vos|votre|nous|notre|nos|testerais|choisirais|distinguerais|il faut|mieux vaut|dites|faites|(?!(?:chez|assez)(?![\p{L}]))\p{L}{2,}ez)(?![\p{L}-])|j['’])/iu;
/** Une phrase de conseil qui commence par un ordre ou un infinitif (« Dites … », « Expliquer … », « Ne pas annoncer … »). */
const CONSEIL = /^(?:ne\s+pas\s|n['’]\p{L}+|(?!(?:entre|outre|contre|autre|libre|cadre|centre|titre|ordre|genre|offre|chiffre|lettre|membre|nombre|livre|hier|cher|fier|premier|dernier|métier|quartier|atelier|soir|loisir|plaisir|désir|avenir)(?![\p{L}]))\p{L}+(?:ez|er|ir|re)(?![\p{L}]))/iu;
/** Une observation tirée des avis, des forums ou des discussions (un fait, même sans nom propre). */
const OBSERVATION = /^(?:gros\s+|principal\s+)?(?:freins?|objections?)(?:\s+\p{L}+)?\s*:|(?<![\p{L}])(?:rapporte|relate|raconte|racontent|disent|déclarent|citent|confient|témoign\p{L}*|un avis|un fil|une discussion)(?![\p{L}])/iu;
/** Une phrase sur la recherche elle-même (« Prix affichés sur les pages consultées le … ») : aucun fait du marché. */
const SUR_LA_RECHERCHE = /(?:pages?|sites?|fiches?)\s+consulté|lors de (?:la|ma|cette) recherche/iu;
const DATE = new RegExp(`(?<![\\d])(?:(?:19|20)\\d{2}|\\d{1,2}\\s(?:${MOIS}))(?![\\d])`, "iu");
const RAPPORTE = /(?<![\p{L}])(?:étude|enquête|baromètre|sondage|selon|d['’]après|rapport|indiqu|publi|affich|annonc|propos|présent|mesur|rapport|relat|expliqu|explicit|organis|en avant|commercialis|accept|confi|inscrit|associ|renvoi|exig|valoris|vend|recens|compt|classe|décri|détaill|signe|date)/iu;
const VERBES_DE_SOURCE = "(?:affich|propos|annonc|indiqu|mesur|présent|vend|organis|explicit|renvoi|publi|recens|compt|rapport|relat|décri|met)";
/** Les mots qui commencent une phrase sans être un nom. */
const MOTS_OUTILS = new Set("ma mon mes le la les l un une des du de d au aux a en dans ce cet cette ces c il elle ils elles on pour par sur sous avec sans selon apres et mais ou donc or enfin aussi plus moins son sa ses leur leurs chaque tous toutes tout toute deux trois quatre cinq certains certaines plusieurs autre autres meme rubrique son si ni lorsque quand comme ainsi pas prix freins frein objection objections".split(" "));
/** Un nom propre dans le texte (« Tilli », « Insee », « Ifop »), autre que la marque du client, les mois et les mots outils. */
function nommeUnTiers(phrase: string, marque: string): boolean {
  const m = souple(marque);
  const sans = phrase.replace(SANS_CITATIONS, " ").trim();
  // Le premier mot n'est un nom que s'il en a la forme (« PagesJaunes », « PME ») ou qu'il rapporte quelque chose (« Tilli affiche … »).
  const premierEstUnNom = /^(?:\p{Lu}{2,}|\p{Lu}\p{Ll}+\p{Lu})/u.test(sans) || new RegExp(`^\\S+(?:\\s+\\p{Lu}\\p{L}+)?\\s+${VERBES_DE_SOURCE}`, "iu").test(sans);
  const mots = sans.split(/\s+/).filter((w, i) => i > 0 || (premierEstUnNom && !MOTS_OUTILS.has(souple(w.split(/['’]/)[0]))));
  return mots.some((w) => /^[«"“(]?(?:\p{Lu}\p{Ll}+|\p{Lu}{2,})/u.test(w) && !(m && m.includes(souple(w)) && souple(w).length >= 3) && !new RegExp(`^(?:${MOIS})$`, "iu").test(souple(w)));
}

/** Où la phrase nomme la marque du client (-1 : nulle part). */
function positionDeLaMarque(s: string, marque: string): number {
  const motif = marque.normalize("NFC").trim().split(/[\s'’]+/).filter(Boolean).map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("[\\s'’]*");
  return motif ? s.search(new RegExp(`(?<![\\p{L}])${motif}(?![\\p{L}])`, "iu")) : -1;
}

/** Le nom de la page tel qu'une phrase le nommerait (« alliancefrancecuir », « rapidcouture », « insee »). */
function nomDeLaPage(url: string): string {
  try {
    const parties = new URL(url).hostname.toLowerCase().replace(/^www\./, "").split(".").slice(0, -1).filter((x) => !/^(?:www|m|fr|en|pro|blog|wixsite|blogspot|wordpress|shop|store|site|com|org|co)$/.test(x));
    return parties.sort((a, b) => b.length - a.length).map((x) => x.replace(/[^a-z0-9]/g, ""))[0] ?? "";
  } catch { return ""; }
}

/**
 * L'étude découpée en affirmations simples. `citations` : les annotations de la réponse (à défaut, les citations écrites
 * dans le texte). `marque` : le nom du client ; `faits` : ses faits donnés (ses prix ne sont pas des affirmations de l'étude).
 */
export function affirmationsSimples(texte: string, citations: CitationDuTexte[] = citationsDuTexte(texte), o: { marque?: string; faits?: string } = {}): AffirmationSimple[] {
  const t = texteNettoye(texte, citations), blocs = blocsDuTexte(t);
  const cites = [...citations].sort((a, b) => a.debut - b.debut);
  const marque = souple(o.marque ?? "");
  const chiffresDuClient = new Set(o.faits ? chiffresAvecUnite(o.faits) : []);
  // Un nom de page que l'étude répète dans beaucoup de paragraphes est un lieu ou un sujet (« nantes »), pas une source nommée.
  const nomsCommuns = new Set<string>();
  for (const n of new Set(cites.map((c) => nomDeLaPage(c.url)))) if (n.length < 5 || blocs.filter((b) => souple(t.slice(b.debut, b.fin)).includes(n)).length > 4) nomsCommuns.add(n);
  const out: AffirmationSimple[] = [], vues = new Set<string>();
  const ajoute = (a: Omit<AffirmationSimple, "id">) => {
    const cle = `${a.genre}\u0000${a.chiffres.join(",")}\u0000${a.texte}\u0000${a.url}`;
    if (vues.has(cle) || out.length >= AFFIRMATIONS_MAX) return;
    vues.add(cle);
    out.push({ id: `a${out.length + 1}`, ...a });
  };
  for (const b of blocs) {
    const duBloc = cites.filter((c) => c.debut >= b.debut && c.debut < b.fin);
    const page = (p: Bloc): CitationDuTexte | null => {
      const s = souple(t.slice(p.debut, p.fin));
      const nommee = (c: CitationDuTexte) => { const n = nomDeLaPage(c.url); return !!n && !nomsCommuns.has(n) && s.includes(n); };
      const ici = duBloc.find(nommee);
      if (ici) return ici;
      const ailleurs = cites.filter(nommee).sort((x, y) => Math.abs(x.debut - p.debut) - Math.abs(y.debut - p.debut))[0];
      if (ailleurs) return ailleurs;
      return duBloc.find((c) => c.debut >= p.debut) ?? duBloc.filter((c) => c.debut < p.debut).pop() ?? null;
    };
    const avant = out.length;
    const phrases = phrasesDuBloc(t, b);
    /**
     * La partie de la phrase qui rapporte l'étude : sans le conseil au client ni la phrase sur sa marque. Une phrase qui
     * commence par l'étude et finit par un conseil (« … un Français sur trois a déjà acheté d'occasion : à 180 €, le
     * client peut comparer votre sac … ») garde sa première partie.
     */
    const admise = (p: Bloc): Bloc | null => {
      const s = t.slice(p.debut, p.fin), sansCit = s.replace(SANS_CITATIONS, (m) => " ".repeat(m.length));
      if (CONSEIL.test(propre(s))) return null;
      const k = [sansCit.search(PERSONNE), marque.length >= 3 ? positionDeLaMarque(sansCit, o.marque ?? "") : -1].filter((x) => x >= 0).sort((a, b) => a - b)[0];
      let fin = p.fin;
      if (k !== undefined) {
        const coupe = [...s.slice(0, k).matchAll(/[;:]\s/g)].pop();
        if (!coupe) return null;
        fin = p.debut + (coupe.index ?? 0);
      }
      return propre(t.slice(p.debut, fin)).length >= (fin < p.fin ? 25 : 15) ? { debut: p.debut, fin } : null;
    };
    for (const p0 of phrases) {
      const p = admise(p0);
      if (!p) continue;
      const phrase = propre(t.slice(p.debut, p.fin));
      // Un point-virgule ou un point médian sépare deux constats (« … à 189 € ; l'Atelier LeÖri décrit … ») : chacun le sien.
      const parties: Bloc[] = [];
      let d0 = p.debut;
      for (const m of t.slice(p.debut, p.fin).matchAll(/;\s|\s·\s/g)) { parties.push({ debut: d0, fin: p.debut + (m.index ?? 0) }); d0 = p.debut + (m.index ?? 0) + m[0].length; }
      parties.push({ debut: d0, fin: p.fin });
      for (const q of parties) {
        const partie = propre(t.slice(q.debut, q.fin));
        if (partie.length < 10) continue;
        const c = page(q), source = { url: c?.url ?? "", titre: c?.titre ?? "", phrase };
        // Les chiffres qui vont ensemble : aucun séparateur entre eux.
        const groupes: Nombre[][] = [];
        for (const n of nombresDe(t, q)) {
          const g = groupes[groupes.length - 1];
          if (g && !dernierSeparateur(t, g[g.length - 1].fin, n.debut)) g.push(n); else groupes.push([n]);
        }
        const avecChiffres = groupes.map((g) => ({ g, chiffres: [...new Set(g.flatMap((n) => chiffresDuTexte(t.slice(n.debut, n.fin + 3))))] })).filter((x) => x.chiffres.length);
        const morceaux = avecChiffres.map((x, i) => {
          const prec = avecChiffres[i - 1], suiv = avecChiffres[i + 1], premier = x.g[0], dernier = x.g[x.g.length - 1];
          const d = prec ? (dernierSeparateur(t, prec.g[prec.g.length - 1].fin, premier.debut)?.fin ?? premier.debut) : q.debut;
          const f = suiv ? (dernierSeparateur(t, dernier.fin, suiv.g[0].debut)?.debut ?? suiv.g[0].debut) : q.fin;
          return { ...x, texte: propre(t.slice(d, f)) || partie };
        });
        // Un chiffre du client (son prix, sa taille) n'est pas une affirmation de l'étude, sauf prêté à quelqu'un d'autre (« Tilli affiche l'ourlet à 12 € »).
        const gardes = morceaux.filter((x) => !chiffresAvecUnite(t.slice(x.g[0].debut, x.g[x.g.length - 1].fin + 12)).every((n) => chiffresDuClient.has(n)) || nommeUnTiers(x.texte, o.marque ?? ""));
        for (const x of gardes) ajoute({ ...source, texte: x.texte, genre: x.g.some((n) => n.prix) ? "prix" : "chiffre", chiffres: x.chiffres });
        if (avecChiffres.length) continue;
        // Une partie sans chiffre qui rapporte ce que dit ou fait une source nommée, ou datée : un fait.
        if ((nommeUnTiers(partie, o.marque ?? "") || DATE.test(partie)) && RAPPORTE.test(partie) && !SUR_LA_RECHERCHE.test(partie)) ajoute({ ...source, texte: partie, genre: "fait", chiffres: [] });
      }
    }
    // Un paragraphe cité dont aucune phrase n'a donné d'affirmation : le fait que porte sa citation (la phrase qui la précède).
    if (out.length === avant && duBloc.length) {
      const candidates = phrases.filter((x) => x.debut < duBloc[0].debut).map(admise).filter((x): x is Bloc => !!x && !nombresDe(t, x).length);
      const p = candidates.filter((x) => nommeUnTiers(propre(t.slice(x.debut, x.fin)), o.marque ?? "")).pop() ?? candidates.filter((x) => OBSERVATION.test(propre(t.slice(x.debut, x.fin)))).pop();
      if (p) ajoute({ url: duBloc[0].url, titre: duBloc[0].titre, phrase: propre(t.slice(p.debut, p.fin)), texte: propre(t.slice(p.debut, p.fin)), genre: "fait", chiffres: [] });
    }
  }
  return out;
}

/** Les chiffres d'un texte, écrits sans espace ni séparateur (la même lecture que la vérification, `chiffresDe`). */
export function chiffresDuTexte(texte: string): string[] {
  const out = new Set<string>();
  for (const m of texte.matchAll(/(?<![\d.,])(?:\d{1,3}(?:[\s.]\d{3})+|\d+)(?:,\d+)?(?![\d])/g)) {
    const n = m[0].replace(/\s/g, "").replace(/\.(?=\d{3}(?!\d))/g, "").replace(",", ".").replace(/^(\d+)\.(\d*?)0+$/, (_x, e: string, d: string) => (d ? `${e}.${d}` : e));
    const apres = texte.slice((m.index ?? 0) + m[0].length, (m.index ?? 0) + m[0].length + 3);
    if (n.replace(".", "").length >= 2 || /%|€/.test(apres)) out.add(n);
  }
  return [...out];
}

/**
 * Les chiffres d'un texte avec leur unité (« 85|% », « 85|cm », « 12|€ ») : le prix ou la taille donnés par le client ne se
 * confondent pas avec un pourcentage de l'étude (« 85 % des consommateurs » n'est pas la ceinture « de 85 à 115 cm »).
 */
export function chiffresAvecUnite(texte: string): string[] {
  const out = new Set<string>();
  for (const m of texte.matchAll(/(?<![\d.,])(?:\d{1,3}(?:[\s.]\d{3})+|\d+)(?:,\d+)?(?![\d])/g)) {
    const [n] = chiffresDuTexte(`${m[0]} €`);
    if (!n) continue;
    const u = texte.slice((m.index ?? 0) + m[0].length).match(/^(?:\s*(?:à|–|-|×|x)\s*[\d\s.,]*\d)*\s*(€|euros?|%|cm|mm|kg|g|m|ans?|h)(?![\p{L}])/iu);
    out.add(`${n}|${(u?.[1] ?? "").toLowerCase().replace(/^euros?$/, "€")}`);
  }
  return [...out];
}

/** La répartition des affirmations (pour les comptes rendus et les tests). */
export function repartition(a: AffirmationSimple[]): { total: number; chiffres: number; prix: number; faits: number; sansPage: number } {
  return { total: a.length, chiffres: a.filter((x) => x.genre === "chiffre").length, prix: a.filter((x) => x.genre === "prix").length, faits: a.filter((x) => x.genre === "fait").length, sansPage: a.filter((x) => !x.url).length };
}
