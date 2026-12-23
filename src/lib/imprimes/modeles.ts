/**
 * LES MISES EN PAGE DE SES IMPRIMÉS (23 décembre 2026, engagement 14). Chacune est composée avec sa marque : une couleur qui tient toute la
 * page, son signe agrandi derrière le texte, sa police de titre, sa vraie photo. Une affiche se lit à trois mètres, une carte à trente
 * centimètres. Quand le code à scanner n'est pas prêt, sa place est reprise par la marque : jamais un cadre vide, jamais un faux code.
 */
import type { Font } from "opentype.js";
import { contrast, luminance, mix } from "../color";
import { deplacer, ligneEnTraces, Page, PT, rond, type Boite, type Cmd, type Encre, type Photo } from "./dessin";
import { FORMATS } from "./formats";
import { accentSur, encreSur, poserLogo, poserSigne, type MarqueImprimee } from "./marque";

export type Mots = Record<string, string>;
export type Matiere = {
  m: MarqueImprimee; mots: Mots;
  /** Le code à scanner et l'adresse lue dessous ; null : rien n'est en ligne, rien ne s'imprime. */
  code: { adresse: string; lue: string | null } | null;
  photo: { p: Photo; centre: { x: number; y: number } } | null;
  lignes: { nom: string; prix: string }[];
};
type T2 = readonly [fr: string, en: string];
export type Champ = { cle: string; nom: T2; max: number; /** Plusieurs lignes permises. */ haut?: boolean; aide?: T2; choix?: readonly (readonly [string, ...T2])[] };
export type Modele = { id: string; nom: T2; /** Une photo lui est nécessaire : sans elle, il n'est pas proposé. */ photo?: boolean; /** Il montre une liste de prix. */ lignes?: boolean; /** Les champs qui n'y servent pas. */ sans?: string[]; dessiner: (x: Matiere, t: Taille) => Promise<Page[]> };
/** `fin` : sous ce nombre de points par pouce, une photo se voit floue, à la distance où ce support se lit. */
export type Taille = { id: string; nom: T2; l: number; h: number; fin: number };
export type Support = { id: SupportId; nom: T2; dit: T2; tailles: Taille[]; champs: Champ[]; /** Les champs qui changent avec la mise en page : le titre d'une liste de prix n'est pas celui d'un grand code. */ propres?: string[]; modeles: Modele[] };
export type SupportId = "carte" | "etiquette" | "affiche" | "comptoir" | "vehicule";

const net = (s: string | undefined) => (s ?? "").trim();
const lignesDe = (...l: (string | undefined)[]) => l.map(net).filter(Boolean);
const encre = (f: Font, taille: number, couleur: string, o: Partial<Encre> = {}): Encre => ({ police: f, taille, couleur, ...o });

/** Le code : à même le papier quand il est clair, sur une plaque blanche sinon ; dans l'encre de la marque quand elle est assez foncée. */
function poserCode(p: Page, x: Matiere, bx: number, y: number, cote: number, fond: string, o: { rayon?: number; solidite?: "H" } = {}) {
  if (!x.code) return;
  const clair = luminance(fond) > 0.72, papier = clair ? fond : "#FFFFFF", e = x.m.couleurs.encre;
  p.code(x.code.adresse, bx, y, cote, { plaque: clair ? false : papier, rayon: o.rayon ?? cote * 0.06, encre: contrast(e, papier) >= 11 ? e : "#111111", ...(o.solidite ? { solidite: o.solidite } : {}) });
}
/** Le code et sa légende, au-dessus ou dessous, dans la largeur du code. */
function plaque(p: Page, x: Matiere, b: { x: number; y: number; cote: number }, fond: string, o: { legende?: number; dessous?: boolean; rayon?: number; place?: "gauche" | "milieu" | "droite" } = {}) {
  if (!x.code) return;
  poserCode(p, x, b.x, b.y, b.cote, fond, { rayon: o.rayon });
  if (!o.legende || !net(x.mots.appel)) return;
  // À même le papier, la légende laisse au code sa marge vide.
  const h = o.legende * PT * 2.6, air = Math.max(o.legende * PT * 0.7, luminance(fond) > 0.72 ? p.codes.at(-1)!.pas * 4.2 + (o.dessous ? 0 : o.legende * PT * 0.24) : 0), y = o.dessous ? b.y + b.cote + air : b.y - h - air;
  p.bloc(x.mots.appel, { x: b.x, y, l: b.cote, h }, encre(x.m.gras, o.legende, encreSur(x.m, fond), { interligne: 1.15 }), { mini: o.legende * 0.72, place: o.place ?? "milieu", calage: o.dessous ? "haut" : "bas", lignes: 2 });
}
/** Des lignes de coordonnées, posées du bas vers le haut. */
function coordonnees(p: Page, l: string[], b: Boite, e: Encre, mini: number) {
  p.bloc(l.join("\n"), b, { ...e, interligne: 1.42 }, { mini, calage: "bas" });
}
/** Un texte qui suit un cercle, centré en haut (ou en bas, à l'endroit). */
function enRond(p: Page, s: string, cx: number, cy: number, r: number, e: Encre, bas = false) {
  if (!s) return;
  const lettres = [...s], larg = lettres.map((c) => ligneEnTraces(c, e).l + (e.espace ?? 0.04) * e.taille * PT), total = larg.reduce((a, b) => a + b, 0), max = Math.PI * r * 0.86, k = Math.min(1, max / total);
  let a = -(total * k) / 2 / r;
  lettres.forEach((c, i) => {
    const demi = (larg[i] * k) / 2 / r, t = ligneEnTraces(c, { ...e, taille: e.taille * k }), angle = a + demi, px = cx + r * Math.sin(angle), py = cy + (bas ? r : -r) * Math.cos(angle), q = bas ? -angle : angle;
    const tournees = deplacer(t.c, 1, -t.l / 2, 0).map((x): Cmd => { if (x[0] === "Z") return x; const v = x.slice(1) as number[], o: number[] = []; for (let j = 0; j < v.length; j += 2) o.push(px + v[j] * Math.cos(q) - v[j + 1] * Math.sin(q), py + v[j] * Math.sin(q) + v[j + 1] * Math.cos(q)); return [x[0], ...o] as Cmd; });
    if (tournees.length) p.trace(tournees, e.couleur, { fin: true });
    a += 2 * demi;
  });
  const haut = r + e.taille * k * PT * (bas ? 0.24 : 0.95);
  p.ecrits.push({ mots: s, boite: { x: cx - haut, y: cy - haut, l: 2 * haut, h: 2 * haut }, taille: e.taille * k, rond: true });
}

// ================================================================= la carte de visite, 85 × 55 mm
const CARTE = { fondPerdu: 3, marge: 4 };
/** Le dos d'une carte : qui, quoi, comment joindre. `x` et `l` : la colonne du texte. */
function dosDeCarte(p: Page, x: Matiere, b: { x: number; l: number }, fond: string) {
  const { m, mots } = x, e = encreSur(m, fond), nom = net(mots.personne) || m.nom;
  const haut = p.bloc(nom, { x: b.x, y: 6.5, l: b.l, h: 11 }, encre(m.titre, 13, e, { interligne: 1.08 }), { mini: 8, lignes: 2 });
  if (net(mots.fonction)) p.bloc(mots.fonction, { x: b.x, y: haut.y + haut.h + 2.4, l: b.l, h: 6.4 }, encre(m.texte, 8, mix(e, fond, 0.22), { interligne: 1.2 }), { mini: 6, lignes: 2 });
  coordonnees(p, lignesDe(mots.telephone, mots.email, x.code?.lue ?? "", mots.adresse), { x: b.x, y: 27, l: b.l, h: 21.6 }, encre(m.texte, 8, e), 6);
}
const carte: Support = {
  id: "carte", nom: ["Carte de visite", "Business card"], dit: ["Recto et verso, 85 × 55 mm", "Front and back, 85 × 55 mm"], tailles: [{ id: "85x55", nom: ["85 × 55 mm", "85 × 55 mm"], l: 85, h: 55, fin: 200 }],
  champs: [
    { cle: "personne", nom: ["Prénom et nom", "First and last name"], max: 40, aide: ["Laissez vide pour ne montrer que votre marque.", "Leave empty to show only your brand."] },
    { cle: "fonction", nom: ["Votre métier", "Your trade"], max: 60 }, { cle: "telephone", nom: ["Téléphone", "Phone"], max: 26 }, { cle: "email", nom: ["E-mail", "Email"], max: 60 },
    { cle: "adresse", nom: ["Adresse", "Address"], max: 90 }, { cle: "phrase", nom: ["La phrase du recto", "The line on the front"], max: 70 }, { cle: "appel", nom: ["Près du code", "Next to the code"], max: 40 },
  ],
  modeles: [
    { id: "pleine", nom: ["Pleine couleur", "Full colour"], dessiner: async (x, t) => {
      const { m } = x, { forte, papier } = m.couleurs, r = new Page("recto", t.l, t.h, CARTE), v = new Page("verso", t.l, t.h, CARTE);
      r.fond(forte);
      poserSigne(r, m, { x: 0, y: 0, l: t.l, h: t.h }, { cx: 69, cy: 34, hauteur: 74, fond: forte });
      const phrase = net(x.mots.phrase);
      await poserLogo(r, m, { x: 7, y: phrase ? 8 : 13, l: 50, h: phrase ? 25 : 29 }, forte);
      if (phrase) r.bloc(phrase, { x: 7, y: 37, l: 58, h: 11 }, encre(m.titre, 9.5, encreSur(m, forte), { interligne: 1.22 }), { mini: 6.5, calage: "bas", lignes: 2 });
      v.fond(papier); v.aplat(0, 0, 2.4, t.h, forte);
      if (!x.code) poserSigne(v, m, { x: 48, y: 0, l: 37, h: t.h }, { cx: 74, cy: 38, hauteur: 46, fond: papier, force: 0.07 });
      dosDeCarte(v, x, { x: 7.5, l: x.code ? 48 : 60 }, papier);
      plaque(v, x, { x: 59, y: 29, cote: 22 }, papier, { legende: 6.5, rayon: 0 });
      return [r, v];
    } },
    { id: "claire", nom: ["Claire", "Light"], dessiner: async (x, t) => {
      const { m } = x, { forte, papier } = m.couleurs, r = new Page("recto", t.l, t.h, CARTE), v = new Page("verso", t.l, t.h, CARTE), { accent } = m.couleurs;
      r.fond(papier);
      await poserLogo(r, m, { x: 14, y: 8, l: 57, h: 30 }, papier, { place: "milieu" });
      r.aplat(0, 48, t.l, 7, forte); r.aplat(0, 48, 20, 7, contrast(accent, forte) >= 1.25 && contrast(accent, papier) >= 1.12 ? accent : mix(forte, encreSur(m, forte), 0.3));
      v.fond(papier); v.aplat(0, 0, 31, t.h, forte);
      poserSigne(v, m, { x: 0, y: 0, l: 31, h: t.h }, { cx: x.code ? 4 : 15.5, cy: x.code ? 12 : 27.5, hauteur: x.code ? 40 : 26, fond: forte, force: x.code ? 0.1 : 0.9 });
      plaque(v, x, { x: 4.5, y: 21, cote: 22 }, forte, { legende: 6.5, dessous: true, rayon: 1.6 });
      dosDeCarte(v, x, { x: 37, l: 43.5 }, papier);
      return [r, v];
    } },
    { id: "photo", nom: ["Avec votre photo", "With your photo"], photo: true, dessiner: async (x, t) => {
      const { m } = x, { forte, douce } = m.couleurs, r = new Page("recto", t.l, t.h, CARTE), v = new Page("verso", t.l, t.h, CARTE);
      r.fond(forte); r.photo(x.photo!.p, { x: 0, y: 0, l: 46, h: t.h }, x.photo!.centre);
      await poserLogo(r, m, { x: 51, y: 11, l: 28, h: 33 }, forte, { place: "milieu" });
      v.fond(douce);
      if (!x.code) poserSigne(v, m, { x: 48, y: 0, l: 37, h: t.h }, { cx: 74, cy: 38, hauteur: 46, fond: douce, force: 0.07 });
      dosDeCarte(v, x, { x: 6.5, l: x.code ? 47 : 60 }, douce);
      plaque(v, x, { x: 58, y: 28, cote: 22 }, douce, { legende: 6.5, rayon: 1.6 });
      return [r, v];
    } },
  ],
};

// ================================================================= l'étiquette
const etiquette: Support = {
  id: "etiquette", nom: ["Étiquette", "Label"], dit: ["Sur un produit, un sachet, une installation", "On a product, a bag, an installation"],
  tailles: [{ id: "ronde", nom: ["Ronde, 60 mm", "Round, 60 mm"], l: 60, h: 60, fin: 200 }, { id: "volante", nom: ["À suspendre, 50 × 90 mm", "Hang tag, 50 × 90 mm"], l: 50, h: 90, fin: 200 }, { id: "large", nom: ["Large, 90 × 45 mm", "Wide, 90 × 45 mm"], l: 90, h: 45, fin: 200 }],
  champs: [
    { cle: "produit", nom: ["Ce que c'est", "What it is"], max: 46 }, { cle: "ligne", nom: ["Une précision", "A detail"], max: 60, aide: ["Une matière, une contenance, une date. Seulement ce qui est vrai.", "A material, a size, a date. Only what is true."] },
    { cle: "prix", nom: ["Prix", "Price"], max: 16 }, { cle: "phrase", nom: ["Autour de l'étiquette ronde", "Around the round label"], max: 54 }, { cle: "appel", nom: ["Près du code", "Next to the code"], max: 40, haut: true },
  ],
  modeles: [
    { id: "pleine", nom: ["Pleine couleur", "Full colour"], dessiner: (x, t) => etiquetteDe(x, t, x.m.couleurs.forte, x.m.couleurs.papier) },
    { id: "claire", nom: ["Claire", "Light"], dessiner: (x, t) => etiquetteDe(x, t, x.m.couleurs.papier, x.m.couleurs.forte) },
  ],
};
async function etiquetteDe(x: Matiere, t: Taille, fond: string, autre: string): Promise<Page[]> {
  const { m, mots } = x, e = encreSur(m, fond), nom = net(mots.produit), ligne = net(mots.ligne), prix = net(mots.prix), voisin = encreSur(m, autre);
  if (t.id === "ronde") {
    const p = new Page("etiquette", 60, 60, { fondPerdu: 3, marge: 3, forme: rond(30, 30, 30) }), centre = !!x.code, trait = accentSur(m, fond, 1.8);
    p.fond(fond);
    p.trace([...rond(30, 30, 22.6), ...rond(30, 30, 22.1)], trait, { pair: true });
    enRond(p, net(mots.phrase) || m.nom, 30, 30, 24.4, encre(m.titre, 7.6, e, { espace: 0.05 }));
    if (x.code?.lue) enRond(p, x.code.lue, 30, 30, 26.3, encre(m.texte, 6.4, e, { espace: 0.05 }), true);
    await poserLogo(p, m, centre ? { x: 17, y: 12.6, l: 26, h: 12.4 } : { x: 11.5, y: 16, l: 37, h: nom ? 19 : 28 }, fond, { place: "milieu" });
    if (centre) poserCode(p, x, 20.5, 27.4, 19, fond, { rayon: 1.2 });
    else if (nom) p.bloc(nom, { x: 13.5, y: 38, l: 33, h: 8 }, encre(m.titre, 9, e, { interligne: 1.1 }), { mini: 6, place: "milieu", lignes: 2 });
    p.ops.push({ k: "decoupe", c: rond(30, 30, 30) });
    return [p];
  }
  if (t.id === "volante") {
    const p = new Page("etiquette", 50, 90, { fondPerdu: 3, marge: 4 });
    p.fond(autre); p.aplat(0, 0, 50, 45, fond);
    poserSigne(p, m, { x: 0, y: 0, l: 50, h: 45 }, { cx: 40, cy: 34, hauteur: 58, fond });
    await poserLogo(p, m, { x: 7, y: 15, l: 36, h: 23 }, fond, { place: "milieu" });
    p.trace([...rond(25, 7.5, 3.4), ...rond(25, 7.5, 3.1)], e, { pair: true });
    p.ops.push({ k: "decoupe", c: rond(25, 7.5, 2.5) });
    const l = p.bloc(nom || m.nom, { x: 5, y: 50.5, l: 40, h: 10.5 }, encre(m.titre, 13, voisin, { interligne: 1.08 }), { mini: 8, lignes: 2 });
    if (ligne) p.bloc(ligne, { x: 5, y: l.y + l.h + 3, l: 40, h: x.code ? 5.5 : 10 }, encre(m.texte, x.code ? 7.5 : 9, mix(voisin, autre, 0.18), { interligne: 1.28 }), { mini: 5.8, lignes: x.code ? 2 : 3 });
    if (x.code) {
      poserCode(p, x, 5, 68, 18, autre, { rayon: 1.2 });
      if (prix) p.bloc(prix, { x: 25.6, y: 69, l: 19.4, h: 6 }, encre(m.gras, 13, voisin), { mini: 7, lignes: 1 });
      p.bloc(net(mots.appel), { x: 25.6, y: prix ? 77 : 69, l: 19.4, h: prix ? 9 : 17 }, encre(m.texte, 7, voisin, { interligne: 1.2 }), { mini: 5.8, calage: "bas" });
    } else if (prix) p.bloc(prix, { x: 5, y: 75, l: 40, h: 10 }, encre(m.gras, 22, voisin), { mini: 9, calage: "bas", lignes: 1 });
    return [p];
  }
  const p = new Page("etiquette", 90, 45, { fondPerdu: 3, marge: 4 });
  p.fond(autre); p.aplat(0, 0, 33, 45, fond);
  await poserLogo(p, m, { x: 4.5, y: 9, l: 24, h: 27 }, fond, { place: "milieu" });
  const l = x.code ? 26 : 49, h = p.bloc(nom || m.nom, { x: 37.5, y: 6, l, h: 17 }, encre(m.titre, 14, voisin, { interligne: 1.08 }), { mini: 7.5, lignes: 3 });
  if (ligne) p.bloc(ligne, { x: 37.5, y: h.y + h.h + 3, l, h: 8.6 }, encre(m.texte, 7.5, mix(voisin, autre, 0.18), { interligne: 1.25 }), { mini: 5.8, lignes: 3 });
  if (prix) p.bloc(prix, { x: 37.5, y: 34, l, h: 7 }, encre(m.gras, 14, voisin), { mini: 8, calage: "bas", lignes: 1 });
  if (x.code) { poserCode(p, x, 66.5, 6, 19.5, autre, { rayon: 1.2 }); p.bloc(net(mots.appel), { x: 66.5, y: 28, l: 19.5, h: 13 }, encre(m.texte, 6.8, voisin, { interligne: 1.2 }), { mini: 5.8, place: "milieu" }); }
  return [p];
}

// ================================================================= l'affiche, A4 et A3 : le même dessin, agrandi
/** Une page dont les cotes sont écrites pour une largeur de base : l'A3 est l'A4 agrandi, marges et lettres comprises. */
const agrandie = (t: Taille, base: number) => { const k = t.l / base; return { k, p: new Page(t.id, t.l, t.h, { fondPerdu: 3, marge: 8 * Math.min(k, 1.4) }), b: (x: number, y: number, l: number, h: number): Boite => ({ x: x * k, y: y * k, l: l * k, h: h * k }) }; };
/** Jusqu'où descend la photo : une photo large garde sa largeur (la place prend sa forme, de 1,15 à 3 sur 2), et le titre grandit de ce qu'elle laisse. */
const jusquOu = (photo: Photo, large: number, plus: number, moins: number) => Math.min(plus, Math.max(moins, (large * photo.h) / photo.l));
/** La date, dans un cartouche qui prend juste sa place. */
function cartouche(p: Page, m: MarqueImprimee, s: string, x: number, y: number, h: number, fond: string, l: number): number {
  if (!s) return 0;
  const couleur = accentSur(m, fond, 1.7), sur = encreSur(m, couleur), e = encre(m.gras, (h * 0.44) / PT, sur), large = Math.min(l, ligneEnTraces(s, e).l + h * 1.1);
  p.rect(x, y, large, h, couleur, h / 2);
  p.bloc(s, { x: x + h * 0.55, y, l: large - h * 1.1 + 0.2, h }, e, { mini: e.taille * 0.5, calage: "milieu", lignes: 1 });
  return large;
}
const affiche: Support = {
  id: "affiche", nom: ["Affiche", "Poster"], dit: ["Vitrine, étal, salle d'attente", "Window, stall, waiting room"], tailles: [{ id: "A4", nom: ["A4, 21 × 29,7 cm", "A4, 21 × 29.7 cm"], l: 210, h: 297, fin: FORMATS.affiche.fin }, { id: "A3", nom: ["A3, 29,7 × 42 cm", "A3, 29.7 × 42 cm"], l: 297, h: 420, fin: FORMATS.grande.fin }],
  champs: [
    { cle: "titre", nom: ["Le titre", "The headline"], max: 60 }, { cle: "phrase", nom: ["Une phrase", "One line"], max: 150, haut: true }, { cle: "date", nom: ["Une date", "A date"], max: 40, aide: ["Seulement s'il y en a une : « Samedi 6 juin, de 9 h à 18 h ».", "Only if there is one: \"Saturday 6 June, 9am to 6pm\"."] },
    { cle: "infos", nom: ["En bas", "At the bottom"], max: 150, haut: true }, { cle: "appel", nom: ["Près du code", "Next to the code"], max: 40 },
  ],
  modeles: [
    { id: "photo", nom: ["Grande photo", "Large photo"], photo: true, dessiner: async (x, t) => {
      const { k, p, b } = agrandie(t, 210), { m, mots } = x, { forte } = m.couleurs, e = encreSur(m, forte), code = !!x.code, l = code ? 128 : 182, date = net(mots.date);
      const bas = jusquOu(x.photo!.p, 210, 183, 140), gagne = 183 - bas, y0 = bas + (date ? 16 : 12), haut = 40 + gagne * 0.75;
      p.fond(forte); p.photo(x.photo!.p, b(0, 0, 210, bas), x.photo!.centre);
      poserSigne(p, m, b(0, bas, 210, 297 - bas), { cx: 176 * k, cy: 262 * k, hauteur: 130 * k, fond: forte, force: 0.06 });
      cartouche(p, m, date, 14 * k, (bas - 8) * k, 16 * k, forte, 150 * k);
      // Au-dessus du code, le titre prend toute la largeur ; à côté de lui, il s'arrête avant.
      const h = p.bloc(mots.titre, b(14, y0, y0 + haut <= 228.5 ? 182 : l, haut), encre(m.titre, (54 + gagne * 0.45) * k, e, { interligne: 1.05 }), { mini: 17 * k, lignes: 3, phrases: true });
      p.bloc(mots.phrase, { x: 14 * k, y: h.y + h.h + 8.5 * k, l: l * k, h: 257 * k - (h.y + h.h + 8.5 * k) }, encre(m.texte, 20 * k, e, { interligne: 1.3 }), { mini: 9 * k });
      const logo = await poserLogo(p, m, b(14, 264, 46, 20), forte, { calage: "bas" });
      p.bloc(mots.infos, { x: logo.x + logo.l + 9 * k, y: 264 * k, l: (code ? 142 : 196) * k - (logo.x + logo.l + 9 * k), h: 20 * k }, encre(m.texte, 14 * k, e, { interligne: 1.35 }), { mini: 7 * k, calage: "bas" });
      plaque(p, x, { x: 156 * k, y: 230 * k, cote: 40 * k }, forte, { legende: 10 * k, dessous: true });
      return [p];
    } },
    { id: "pleine", nom: ["Pleine couleur", "Full colour"], dessiner: async (x, t) => {
      const { k, p, b } = agrandie(t, 210), { m, mots } = x, { forte, papier } = m.couleurs, e = encreSur(m, forte), f = encreSur(m, papier), date = net(mots.date);
      // Rien à dire en bas : la couleur descend jusqu'au bord, jamais une bande vide.
      const bande = !!x.code || !!net(mots.infos), pied = bande ? 226 : 278;
      p.fond(forte);
      poserSigne(p, m, b(0, 0, 210, bande ? 236 : 297), { cx: 158 * k, cy: (bande ? 150 : 190) * k, hauteur: 250 * k, fond: forte, force: 0.08 });
      await poserLogo(p, m, b(16, 16, 78, 28), forte, { calage: "haut" });
      const titre = p.bloc(mots.titre, b(16, 60, 178, pied - (date ? 58 : 44) - 60), encre(m.titre, 104 * k, e, { interligne: 1.02 }), { mini: 30 * k, lignes: 5, phrases: true });
      let y = titre.y + titre.h + 13 * k;
      if (date) { cartouche(p, m, date, 16 * k, y, 15 * k, forte, 178 * k); y += 22 * k; }
      p.bloc(mots.phrase, { x: 16 * k, y, l: 150 * k, h: Math.max(8 * k, pied * k - y) }, encre(m.texte, 24 * k, e, { interligne: 1.3 }), { mini: 11 * k });
      if (!bande) return [p];
      p.aplat(0, 236 * k, t.l, 61 * k, papier);
      p.bloc(mots.infos, b(16, 246, x.code ? 88 : 178, 38), encre(m.texte, 14 * k, f, { interligne: 1.42 }), { mini: 8.5 * k, calage: "milieu" });
      if (x.code) { poserCode(p, x, 154 * k, 246 * k, 40 * k, papier); p.bloc(net(mots.appel), b(108, 246, 40, 38), encre(m.gras, 11.5 * k, f, { interligne: 1.2 }), { mini: 8 * k, calage: "milieu", place: "droite" }); }
      return [p];
    } },
    { id: "cadre", nom: ["Dans un cadre", "Framed"], photo: true, dessiner: async (x, t) => {
      const { k, p, b } = agrandie(t, 210), { m, mots } = x, { papier } = m.couleurs, e = encreSur(m, papier), a = accentSur(m, papier, 1.5), date = net(mots.date);
      const haut = jusquOu(x.photo!.p, 182, 146, 121), gagne = 146 - haut;
      p.fond(papier); p.photo(x.photo!.p, b(14, 14, 182, haut), x.photo!.centre);
      if (date) cartouche(p, m, date, 24 * k, (haut + 6) * k, 15 * k, papier, 160 * k);
      const h = p.bloc(mots.titre, b(20, haut + (date ? 30 : 25), 170, 40 + gagne * 0.7), encre(m.titre, (50 + gagne * 0.5) * k, e, { interligne: 1.05 }), { mini: 17 * k, lignes: 3, place: "milieu", phrases: true }), y = h.y + h.h + 8.5 * k;
      p.bloc(mots.phrase, { x: 26 * k, y, l: 158 * k, h: Math.max(6 * k, 240 * k - y) }, encre(m.texte, 19 * k, e, { interligne: 1.32 }), { mini: 9 * k, place: "milieu" });
      p.rect(14 * k, 246 * k, 182 * k, 0.6 * k, a);
      const logo = await poserLogo(p, m, b(14, 254, 52, 29), papier);
      p.bloc(mots.infos, { x: logo.x + logo.l + 9 * k, y: 254 * k, l: (x.code ? 126 : 196) * k - (logo.x + logo.l + 9 * k), h: 29 * k }, encre(m.texte, 14 * k, e, { interligne: 1.38 }), { mini: 7 * k, calage: "milieu" });
      if (x.code) { poserCode(p, x, 165 * k, 252 * k, 31 * k, papier); p.bloc(net(mots.appel), b(128, 254, 33, 29), encre(m.gras, 10.5 * k, e, { interligne: 1.2 }), { mini: 7.5 * k, calage: "milieu", place: "droite" }); }
      return [p];
    } },
  ],
};

// ================================================================= l'affichette de comptoir ou d'étal, A5
const comptoir: Support = {
  id: "comptoir", nom: ["Comptoir et étal", "Counter and stall"], dit: ["Une affichette posée devant vos clients", "A small sign in front of your customers"], tailles: [{ id: "A5", nom: ["A5, 14,8 × 21 cm", "A5, 14.8 × 21 cm"], l: 148, h: 210, fin: FORMATS.etal.fin }],
  champs: [{ cle: "titre", nom: ["Le titre", "The headline"], max: 48 }, { cle: "phrase", nom: ["Une phrase", "One line"], max: 110, haut: true }, { cle: "prix", nom: ["Prix", "Price"], max: 16 }, { cle: "appel", nom: ["Près du code", "Next to the code"], max: 40 }],
  propres: ["titre", "phrase", "prix"],
  modeles: [
    { id: "code", nom: ["Grand code", "Large code"], sans: ["prix"], dessiner: async (x, t) => {
      const { p, b } = agrandie(t, 148), { m, mots } = x, { forte } = m.couleurs, e = encreSur(m, forte);
      p.fond(forte); poserSigne(p, m, b(0, 0, 148, 210), { cx: 122, cy: 178, hauteur: 190, fond: forte, force: 0.07 });
      const h = p.bloc(mots.titre, b(13, 15, 122, 34), encre(m.titre, 42, e, { interligne: 1.05 }), { mini: 17, lignes: 3, place: "milieu" });
      p.bloc(mots.phrase, { x: 18, y: h.y + h.h + 6.5, l: 112, h: 62.5 - (h.y + h.h + 6.5) }, encre(m.texte, 16, e, { interligne: 1.3 }), { mini: 8, place: "milieu" });
      if (x.code) {
        poserCode(p, x, 33, 67, 82, forte, { rayon: 4 });
        p.bloc(x.code.lue ?? net(mots.appel), b(14, 154, 120, 10), encre(m.gras, 20, e), { mini: 9, place: "milieu", calage: "milieu", lignes: 1 });
      }
      await poserLogo(p, m, x.code ? b(39, 171, 70, 25) : b(24, 78, 100, 70), forte, { place: "milieu" });
      return [p];
    } },
    { id: "prix", nom: ["Vos prix", "Your prices"], lignes: true, sans: ["prix"], dessiner: async (x, t) => {
      const { p, b } = agrandie(t, 148), { m, mots } = x, { forte, papier } = m.couleurs, e = encreSur(m, papier), s = encreSur(m, forte), bas = x.code ? 160 : 196, n = Math.max(1, x.lignes.length), pas = Math.min(24, (bas - 60) / n), taille = Math.min(21, (pas / PT) * 0.4);
      p.fond(papier); p.aplat(0, 0, 148, 46, forte); poserSigne(p, m, b(0, 0, 148, 46), { cx: 126, cy: 26, hauteur: 78, fond: forte });
      await poserLogo(p, m, b(11, 11, 44, 24), forte);
      p.bloc(mots.titre, b(62, 10, 75, 26), encre(m.titre, 30, s, { interligne: 1.05 }), { mini: 12, place: "droite", calage: "milieu", lignes: 2 });
      x.lignes.forEach((l, i) => {
        const y = 56 + pas * i, prix = p.bloc(l.prix, b(107, y, 30, pas), encre(m.gras, taille, e), { mini: 7, place: "droite", calage: "milieu", lignes: 1 }), nom = p.bloc(l.nom, { x: 11, y, l: prix.x - 16, h: pas }, encre(m.texte, taille, e, { interligne: 1.12 }), { mini: 6.5, calage: "milieu", lignes: 2 });
        for (let q = nom.x + nom.l + 2.5; q < prix.x - 1.8; q += 2) p.trace(rond(q, y + pas / 2 + taille * PT * 0.3, 0.2), mix(e, papier, 0.35));
      });
      if (x.code) { p.rect(11, 166, 126, 0.4, accentSur(m, papier, 1.5)); poserCode(p, x, 109, 171, 28, papier); const h = p.bloc(net(mots.appel), b(11, 172, 90, 13), encre(m.titre, 17, e, { interligne: 1.1 }), { mini: 9, lignes: 2 }); p.bloc([net(mots.phrase), x.code.lue ?? ""].filter(Boolean).join("\n"), { x: 11, y: h.y + h.h + 3.4, l: 90, h: Math.max(6, 199 - (h.y + h.h + 3.4)) }, encre(m.texte, 10, e, { interligne: 1.32 }), { mini: 7 }); }
      return [p];
    } },
    { id: "produit", nom: ["Un produit, son prix", "One product, its price"], photo: true, dessiner: async (x, t) => {
      const { p, b } = agrandie(t, 148), { m, mots } = x, { forte } = m.couleurs, e = encreSur(m, forte), prix = net(mots.prix), a = accentSur(m, forte, 1.6), l = x.code ? 84 : 122;
      p.fond(forte); p.photo(x.photo!.p, b(0, 0, 148, 124), x.photo!.centre);
      if (prix) { p.trace(rond(118, 124, 20), a); p.bloc(prix, { x: 101.5, y: 104, l: 33, h: 40 }, encre(m.titre, 26, encreSur(m, a)), { mini: 9, place: "milieu", calage: "milieu", lignes: 1 }); }
      const h = p.bloc(mots.titre, b(13, 136, prix ? 80 : l, 26), encre(m.titre, 32, e, { interligne: 1.06 }), { mini: 13, lignes: 3 });
      p.bloc(mots.phrase, { x: 13, y: h.y + h.h + 6, l, h: Math.max(6, 178 - (h.y + h.h + 6)) }, encre(m.texte, 12, e, { interligne: 1.3 }), { mini: 7.5 });
      await poserLogo(p, m, b(13, 181, 50, 17), forte, { calage: "bas" });
      plaque(p, x, { x: 104, y: 153, cote: 31 }, forte, { legende: 9, dessous: true });
      return [p];
    } },
  ],
};

// ================================================================= le véhicule : un dessin en contours, à la vraie taille
const vehicule: Support = {
  id: "vehicule", nom: ["Véhicule", "Vehicle"], dit: ["Portière, flanc ou hayon, en dessin vectoriel", "Door, side or tailgate, as a vector drawing"],
  tailles: [{ id: "flanc", nom: ["Flanc, 120 × 60 cm", "Side, 120 × 60 cm"], l: 1200, h: 600, fin: 60 }, { id: "portiere", nom: ["Portière, 60 × 40 cm", "Door, 60 × 40 cm"], l: 600, h: 400, fin: 60 }],
  champs: [{ cle: "metier", nom: ["Votre métier", "Your trade"], max: 44 }, { cle: "telephone", nom: ["Téléphone", "Phone"], max: 26 }, { cle: "phrase", nom: ["Une phrase", "One line"], max: 70 }, { cle: "couleur", nom: ["Couleur du véhicule", "Vehicle colour"], max: 8, choix: [["clair", "Claire", "Light"], ["fonce", "Foncée", "Dark"]] }],
  modeles: [
    { id: "panneau", nom: ["Panneau plein", "Full panel"], sans: ["couleur"], dessiner: (x, t) => vehiculeDe(x, t, x.m.couleurs.forte, true) },
    { id: "lettres", nom: ["Lettres découpées", "Cut lettering"], dessiner: (x, t) => vehiculeDe(x, t, x.mots.couleur === "fonce" ? "#1C1D20" : "#FFFFFF", false) },
  ],
};
async function vehiculeDe(x: Matiere, t: Taille, fond: string, plein: boolean): Promise<Page[]> {
  const { m, mots } = x, k = t.l / 1200, haut = t.h / k, p = new Page(t.id, t.l, t.h, { fondPerdu: 10, marge: 30 * k, ...(plein ? {} : { dessous: fond }) }), e = encreSur(m, fond), pt = (u: number) => (u / PT) * k, b = (a: number, c: number, l: number, h: number): Boite => ({ x: a * k, y: c * k, l: l * k, h: h * k });
  if (plein) { p.fond(fond); poserSigne(p, m, b(0, 0, 1200, haut), { cx: 1010 * k, cy: haut * 0.62 * k, hauteur: haut * 1.05 * k, fond, force: 0.07 }); }
  const code = !!x.code, tel = net(mots.telephone), metier = net(mots.metier), phrase = net(mots.phrase), lue = x.code?.lue ?? "", dessus = metier || phrase, dit = metier ? phrase : "";
  // Des lettres seules : le code garde sa plaque blanche, sans laquelle aucun téléphone ne le lit sur une carrosserie.
  const sous = plein ? fond : "#1C1D20";
  if (haut > 700) {
    // La portière : le logo en haut, le téléphone en grand dessous.
    const seul = !tel && !lue;
    await poserLogo(p, m, b(60, 55, code ? 760 : 1080, seul ? 440 : 280), fond);
    poserCode(p, x, 890 * k, 55 * k, 250 * k, sous, { rayon: 14 * k, solidite: "H" });
    const h = p.bloc(dessus, b(60, seul ? 560 : 390, 1080, seul ? 180 : 96), encre(m.titre, pt(seul ? 110 : 82), e, { interligne: 1.05 }), { mini: pt(30), lignes: 2 });
    p.bloc(tel, { x: 60 * k, y: h.y + h.h + 46 * k, l: 1080 * k, h: 146 * k }, encre(m.gras, pt(190), e), { mini: pt(44), lignes: 1 });
    p.bloc(lue, b(60, haut - 112, 1080, 66), encre(m.texte, pt(76), e), { mini: pt(26), calage: "bas", lignes: 1 });
    return [p];
  }
  if (!tel && !lue) {
    await poserLogo(p, m, b(60, 60, 1080, 300), fond);
    p.bloc(lignesDe(dessus, dit).join("\n"), b(60, 400, 1080, 145), encre(m.titre, pt(76), e, { interligne: 1.2 }), { mini: pt(26), lignes: 3, calage: "milieu" });
    return [p];
  }
  await poserLogo(p, m, b(60, 55, 470, 300), fond);
  poserCode(p, x, 920 * k, 55 * k, 220 * k, sous, { rayon: 12 * k, solidite: "H" });
  const l = code ? 290 : 540, h = p.bloc(dessus, b(588, 62, l, dit ? 170 : 290), encre(m.titre, pt(code ? 62 : 88), e, { interligne: 1.06 }), { mini: pt(26), lignes: 5 });
  p.bloc(dit, { x: 588 * k, y: h.y + h.h + 34 * k, l: l * k, h: 350 * k - (h.y + h.h + 34 * k) }, encre(m.texte, pt(38), e, { interligne: 1.25 }), { mini: pt(20), lignes: 4 });
  p.bloc(tel, b(60, 392, lue ? 700 : 1080, 150), encre(m.gras, pt(132), e), { mini: pt(40), lignes: 1, calage: "milieu" });
  p.bloc(lue, b(790, 392, 350, 150), encre(m.texte, pt(64), e), { mini: pt(22), calage: "milieu", place: "droite", lignes: 1 });
  return [p];
}

export const SUPPORTS: Record<SupportId, Support> = { carte, etiquette, affiche, comptoir, vehicule };
export const SUPPORT_IDS = Object.keys(SUPPORTS) as [SupportId, ...SupportId[]];
