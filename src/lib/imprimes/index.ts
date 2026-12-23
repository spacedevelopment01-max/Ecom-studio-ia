/**
 * SES IMPRIMÉS (23 décembre 2026, engagement 14) : une carte, une étiquette, une affiche, un comptoir, un véhicule, composés par le code avec sa
 * marque, ses mots et sa photo. Gratuit : aucune IA. Ce module choisit (mise en page, taille, photo), garde ce qu'il a changé, dit ce qui
 * empêche d'imprimer, et fabrique les fichiers. Il ne garde que SES changements : son numéro change dans sa fiche, l'imprimé suit.
 *
 * Rien de faux ne sort d'ici : sans site en ligne, pas de code ni d'adresse ; une photo trop petite ou un texte trop long bloque le fichier
 * de l'imprimeur, avec ce qu'il faut faire.
 */
import sharp from "sharp";
import { z } from "zod";
import { deCote } from "../atelier/verification-photos";
import { HttpError } from "../auth";
import { all, json, now, one, run } from "../db";
import { L, uiLang } from "../i18n-server";
import { assetData, assetUrl, DERNIERE_VERSION, getAsset, type Asset } from "../library";
import { loadProject } from "../projects";
import { insecables } from "../typographie";
import { adresseDuCode, adresseLue, etatDuCode, type EtatDuCode, type SupportDuCode } from "./code";
import { contrast } from "../color";
import { enImage, enSvg, finesse, Page, partQuiRemplit, type Op, type Photo } from "./dessin";
import { marqueImprimee } from "./marque";
import { SUPPORTS, SUPPORT_IDS, type Champ, type Modele, type Mots, type Support, type SupportId, type Taille } from "./modeles";
import { enPdf } from "./pdf";
import { lignesDePrix, motsDeDepart, produitAMontrer } from "./textes";

const T = (t: readonly [string, string]) => t[uiLang() === "en" ? 1 : 0];
const part = z.number().min(0).max(1);
export const demandeSchema = z.object({
  support: z.enum(SUPPORT_IDS), modele: z.string().max(20).optional(), taille: z.string().max(20).optional(),
  mots: z.record(z.string().max(30), z.string().max(400)).optional(), photo: z.string().max(64).nullable().optional(), centre: z.object({ x: part, y: part }).optional(),
  lignes: z.array(z.object({ nom: z.string().max(60), prix: z.string().max(20) })).max(10).nullable().optional(),
});
export type Demande = z.infer<typeof demandeSchema>;
type Choix = Omit<Demande, "support" | "mots"> & { mots: Mots };
export type Souci = { texte: string; /** Le fichier de l'imprimeur attend que ce soit réglé. */ bloque: boolean };
export type Composition = { support: Support; modele: Modele; taille: Taille; mots: Mots; lignes: { nom: string; prix: string }[]; photo: { asset: Asset; centre: { x: number; y: number }; finesse: number } | null; pages: Page[]; soucis: Souci[]; code: EtatDuCode };

const choixDe = (projectId: string, s: SupportId): Choix => ({ mots: {}, ...json<Partial<Choix>>(one<{ c: string }>("SELECT choix_json c FROM imprimes WHERE project_id=? AND support=?", projectId, s)?.c, {}) });
/** Là où un mot changé se range : pour toutes les mises en page, ou pour celle-là seulement (`propres`). */
const cleDe = (s: Support, modele: string, champ: string) => (s.propres?.includes(champ) ? `${modele}.${champ}` : champ);
export const champsDe = (s: Support, m: Modele): Champ[] => s.champs.filter((c) => !m.sans?.includes(c.cle));
/** Un texte saisi, à la longueur de son champ ; les lignes ne restent que là où elles sont permises. */
const saisi = (c: Champ, t: string) => (c.haut ? t.replace(/[^\S\n]+/g, " ").replace(/\n{2,}/g, "\n") : t.replace(/\s+/g, " ")).slice(0, c.max);

// ---------------------------------------------------------------- ses photos
/** Les photos qui font une affiche, dans l'ordre : ses grandes scènes, puis ses ambiances, puis ses produits. Jamais une image qui porte déjà un texte. */
const ROLES = ["hero", "scene", "lifestyle", "ambiance", "banner", "creation", "site", "image-web", "original", "product", "packshot", "catalog-original", "variant-original", "detail"];
export function photosPossibles(projectId: string): Asset[] {
  return all<Asset>(`SELECT * FROM assets WHERE project_id=? AND kind='image' AND deleted_at IS NULL AND status!='rejected' AND role IN (${ROLES.map(() => "?").join(",")}) AND MIN(COALESCE(width,0),COALESCE(height,0))>=500 AND ${DERNIERE_VERSION} ORDER BY starred DESC, created_at DESC LIMIT 200`, projectId, ...ROLES)
    .filter((a) => { const m = json<Record<string, unknown>>(a.meta, {}); return !deCote(m) && !m.userRejected; }).sort((a, b) => ROLES.indexOf(a.role ?? "") - ROLES.indexOf(b.role ?? ""));
}
/** Celle qu'il a choisie, si elle est toujours à lui ; une photo à lui peut servir quel que soit son rôle. */
function saPhoto(projectId: string, id: string | null | undefined): Asset | null {
  const a = id ? getAsset(id) : undefined;
  return a && a.project_id === projectId && !a.deleted_at && a.kind === "image" && a.status !== "rejected" && !deCote(json(a.meta, {})) ? a : null;
}
async function lirePhoto(a: Asset): Promise<Photo> {
  const octets = assetData(a), m = await sharp(octets, { failOn: "none" }).metadata(), tourne = (m.orientation ?? 1) >= 5;
  return { octets, l: (tourne ? m.height : m.width) ?? 1, h: (tourne ? m.width : m.height) ?? 1 };
}
/** Le milieu de la partie qui attire l'œil (contraste, couleurs vives), pour un cadre de cette forme : calculé sur place, à petite taille. */
async function ouRegarder(p: Photo, boite: { l: number; h: number }): Promise<{ x: number; y: number }> {
  const l = 240, h = Math.max(1, Math.round((l * boite.h) / boite.l)), k = Math.max(l / p.l, h / p.h);
  try { const { info } = await sharp(p.octets, { failOn: "none" }).rotate().resize({ width: l, height: h, fit: "cover", position: "attention" }).toBuffer({ resolveWithObject: true }); return { x: (l / 2 - (info.cropOffsetLeft ?? 0)) / (p.l * k), y: (h / 2 - (info.cropOffsetTop ?? 0)) / (p.h * k) }; }
  catch { return { x: 0.5, y: 0.5 }; }
}
/** Son produit sort de la partie de la photo que le cadre garde. */
const depasse = (s: { x: number; y: number; w: number; h: number }, q: { x: number; y: number; l: number; h: number }) => s.x < q.x - 0.01 || s.y < q.y - 0.01 || s.x + s.w > q.x + q.l + 0.01 || s.y + s.h > q.y + q.h + 0.01;
const grandePhoto = (pages: Page[]) => pages.flatMap((p) => p.ops).find((o): o is Extract<Op, { k: "photo" }> => o.k === "photo" && !o.sur);

// ---------------------------------------------------------------- la composition
/** `oublier` : sans tenir compte de ce qu'il a gardé pour ses supports de tous les jours (une affiche d'un moment a ses propres mots). */
export async function composer(projectId: string, d: Demande, o: { oublier?: boolean } = {}): Promise<Composition> {
  const p = loadProject(projectId), support = SUPPORTS[d.support], garde: Choix = o.oublier ? { mots: {} } : choixDe(projectId, d.support), code = etatDuCode(projectId), m = await marqueImprimee(p);
  const choisie = saPhoto(projectId, d.photo === undefined ? garde.photo : d.photo), toutes = choisie ? [choisie] : photosPossibles(projectId);
  // Un prix ne se pose que sur la photo de ce qu'il vend : celle de ce produit-là, ou celle qu'il choisit lui-même.
  const pour = (x: Modele) => (x.id !== "produit" || choisie ? toutes : (produitAMontrer(p)?.photos ?? []).flatMap((id) => saPhoto(projectId, id) ?? []));
  const voulu = support.modeles.find((x) => x.id === (d.modele ?? garde.modele)), possible = (x: Modele) => (!x.photo || pour(x).length > 0) && (!x.lignes || lignesDePrix(p).length > 1);
  // Une carte ouvre sur sa couleur ; une affiche, sur sa photo quand il en a une ; un comptoir, sur le code quand il mène quelque part.
  const modele = voulu && (!voulu.photo || pour(voulu).length) ? voulu : support.modeles.find((x) => possible(x) && (d.support !== "comptoir" || x.id !== "code" || code.pret)) ?? support.modeles.find((x) => !x.photo)!;
  const taille = support.tailles.find((x) => x.id === (d.taille ?? garde.taille)) ?? support.tailles[0];
  const depart = motsDeDepart(p, d.support, modele.id, code, choisie?.id), mots: Mots = {};
  for (const c of support.champs) { const cle = cleDe(support, modele.id, c.cle), t = d.mots?.[c.cle] ?? garde.mots[cle] ?? depart[c.cle] ?? ""; mots[c.cle] = modele.sans?.includes(c.cle) ? "" : saisi(c, t); }
  const lignes = modele.lignes ? (d.lignes === undefined ? garde.lignes : d.lignes)?.filter((x) => x.nom.trim() && x.prix.trim()) ?? lignesDePrix(p) : [];
  const matiere = { m, mots, code: code.pret ? { adresse: adresseDuCode(projectId, d.support), lue: code.lue } : null, lignes };
  const vise = choisie ? d.centre ?? (d.photo === undefined || d.photo === garde.photo ? garde.centre : undefined) : undefined;
  // Sans choix de sa part, le cadre se pose sur son produit, quand le Studio sait déjà où il est (`placeDuSujet`).
  const sujetDe = (a: Asset) => json<{ sujet?: { x: number; y: number; w: number; h: number } }>(a.meta, {}).sujet, centreDe = (a: Asset) => { const s = sujetDe(a); return vise ?? (s ? { x: s.x + s.w / 2, y: s.y + s.h / 2 } : { x: 0.5, y: 0.5 }); };

  let photo: Composition["photo"] = null, pages: Page[];
  if (modele.photo) {
    // Assez fine pour cette taille, et parmi celles du même rang, celle que ce cadre coupe le moins : un produit coupé en deux ne donne pas envie. Aucune
    // n'est assez fine : la plus fine, et l'écran dit ce qui manque. Les photos d'un produit, elles, gardent leur ordre : la première est la principale.
    const siennes = pour(modele), cote = (x: Asset) => ({ l: x.width || 1, h: x.height || 1 });
    let a = siennes[0];
    const essai = await modele.dessiner({ ...matiere, photo: { p: { octets: Buffer.alloc(0), ...cote(a) }, centre: centreDe(a) } }, taille), place = grandePhoto(essai);
    if (!choisie && place) {
      const fin = (x: Asset) => finesse({ photo: cote(x), part: partQuiRemplit(cote(x), place.boite), boite: place.boite }), fines = siennes.filter((x) => fin(x) >= taille.fin), rang = (x: Asset) => `${x.role} ${!!x.starred}`;
      const garde = (x: Asset) => { const q = partQuiRemplit(cote(x), place.boite, centreDe(x)), s = sujetDe(x); return s && depasse(s, q) ? 0 : q.l * q.h; };
      a = (modele.id === "produit" ? fines : fines.filter((x) => rang(x) === rang(fines[0])).sort((x, y) => garde(y) - garde(x)))[0] ?? [...siennes].sort((x, y) => fin(y) - fin(x))[0];
    }
    const lue = await lirePhoto(a);
    let centre = centreDe(a);
    pages = await modele.dessiner({ ...matiere, photo: { p: lue, centre } }, taille);
    // Personne n'a dit où regarder : le cadre se pose là où la photo attire l'œil, jamais bêtement au milieu.
    if (!vise && !sujetDe(a)) { centre = await ouRegarder(lue, grandePhoto(pages)!.boite); pages = await modele.dessiner({ ...matiere, photo: { p: lue, centre } }, taille); }
    photo = { asset: a, centre, finesse: finesse(grandePhoto(pages)!) };
  } else pages = await modele.dessiner({ ...matiere, photo: null }, taille);

  const soucis: Souci[] = [...new Set(pages.flatMap((x) => x.alertes))].map((t) => ({ texte: L(`« ${t.length > 60 ? `${t.slice(0, 58).trimEnd()}…` : t} » ne tient pas à cette place : raccourcissez ce texte.`, `“${t.length > 60 ? `${t.slice(0, 58).trimEnd()}…` : t}” doesn't fit here: shorten this text.`), bloque: true }));
  if (photo && photo.finesse < taille.fin) {
    const k = taille.fin / Math.max(1, photo.finesse), lu = grandePhoto(pages)!.photo, dizaine = (n: number) => (Math.ceil((n * k) / 10) * 10).toLocaleString(uiLang() === "en" ? "en-GB" : "fr-FR");
    soucis.push({ texte: L(`Cette photo est trop petite pour ce format : imprimée, elle serait floue. Elle fait ${lu.l} × ${lu.h} points, il en faudrait ${dizaine(lu.l)} × ${dizaine(lu.h)}. Prenez une photo plus grande, un format plus petit, ou une mise en page sans photo.`, `This photo is too small for this format: it would print blurry. It is ${lu.l} × ${lu.h} pixels and would need ${dizaine(lu.l)} × ${dizaine(lu.h)}. Use a larger photo, a smaller format, or a layout without a photo.`), bloque: true });
  }
  const sujet = photo && sujetDe(photo.asset), part = photo && grandePhoto(pages)!.part;
  if (sujet && part && depasse(sujet, part)) soucis.push({ texte: L("Votre produit dépasse du cadre de la photo. Touchez-le sur la photo pour le ramener au milieu, ou prenez une autre mise en page.", "Your product goes beyond the photo's frame. Touch it on the photo to bring it to the middle, or use another layout."), bloque: false });
  if (modele.id === "produit" && !mots.titre.trim()) soucis.push({ texte: L("Écrivez ce que montre cette photo, et son prix : le Studio ne la relie à aucun de vos produits.", "Write what this photo shows, and its price: the Studio can't link it to any of your products."), bloque: true });
  if (modele.lignes && !lignes.length) soucis.push({ texte: L("Ajoutez au moins un prix à cette liste.", "Add at least one price to this list."), bloque: true });
  const logo = pages.flatMap((x) => x.ops).filter((x): x is Extract<Op, { k: "photo" }> => x.k === "photo" && !!x.sur);
  if (logo.length && d.support === "vehicule") soucis.push({ texte: L("Votre logo a des nuances que le tracé perdrait : il est posé en image dans ce fichier, le reste est vectoriel. Dites-le à votre poseur, il saura le reprendre.", "Your logo has shading that tracing would lose: it is placed as an image in this file, the rest is vector. Tell your installer, they will know how to handle it."), bloque: false });
  else if (logo.some((x) => finesse(x) < 100)) soucis.push({ texte: L("Votre logo est une petite image : à cette taille, ses bords seront un peu flous. Envoyez-le plus grand dans l'onglet Marque.", "Your logo is a small image: at this size its edges will look slightly blurry. Send a larger one in the Brand tab."), bloque: false });
  return { support, modele, taille, mots, lignes, photo, pages, soucis, code };
}

/** Garde ce qu'il a changé. Un mot remis comme au départ n'est plus gardé : il suivra de nouveau sa fiche. */
export async function regler(projectId: string, d: Demande): Promise<Composition> {
  const c = await composer(projectId, d), garde = choixDe(projectId, d.support), depart = motsDeDepart(loadProject(projectId), d.support, c.modele.id, c.code, d.photo === undefined ? garde.photo : d.photo), mots = { ...garde.mots };
  for (const x of champsDe(c.support, c.modele)) { const cle = cleDe(c.support, c.modele.id, x.cle); if (d.mots?.[x.cle] === undefined) continue; if (c.mots[x.cle] === (depart[x.cle] ?? "")) delete mots[cle]; else mots[cle] = c.mots[x.cle]; }
  const siennes = JSON.stringify(lignesDePrix(loadProject(projectId))), lignes = d.lignes === undefined ? garde.lignes : d.lignes;
  const choix: Choix = { modele: c.modele.id, taille: c.taille.id, mots, ...(d.photo === undefined ? { photo: garde.photo } : { photo: d.photo }), ...(d.centre ? { centre: d.centre } : d.photo === undefined ? { centre: garde.centre } : {}), ...(lignes && JSON.stringify(lignes) !== siennes ? { lignes } : {}) };
  run("INSERT INTO imprimes(project_id,support,choix_json,updated_at) VALUES(?,?,?,?) ON CONFLICT(project_id,support) DO UPDATE SET choix_json=excluded.choix_json, updated_at=excluded.updated_at", projectId, d.support, JSON.stringify(choix), now());
  return c;
}
/** Tout remettre comme au départ : ses mots, sa photo et sa mise en page reviennent de sa fiche. */
export const remettre = (projectId: string, s: SupportId) => run("DELETE FROM imprimes WHERE project_id=? AND support=?", projectId, s);

// ---------------------------------------------------------------- ce que l'écran et SINA en lisent
/** Un support tel que l'écran le montre : ses réglages, ses champs, ce qui empêche d'imprimer. */
export function vueDe(c: Composition) {
  return {
    id: c.support.id, nom: T(c.support.nom), dit: T(c.support.dit), modele: c.modele.id, taille: c.taille.id,
    modeles: c.support.modeles.map((x) => ({ id: x.id, nom: T(x.nom), photo: !!x.photo })), tailles: c.support.tailles.map((x) => ({ id: x.id, nom: T(x.nom), l: x.l, h: x.h })),
    champs: champsDe(c.support, c.modele).filter((x) => x.cle !== "appel" || c.code.pret).map((x) => ({ cle: x.cle, nom: T(x.nom), max: x.max, haut: !!x.haut, aide: x.aide ? T(x.aide) : null, choix: x.choix?.map(([id, fr, en]) => ({ id, nom: T([fr, en]) })) ?? null, valeur: c.mots[x.cle] ?? "" })),
    lignes: c.modele.lignes ? c.lignes : null, photo: c.modele.photo && c.photo ? { id: c.photo.asset.id, url: assetUrl(c.photo.asset), centre: c.photo.centre } : null, soucis: c.soucis,
  };
}
export type VueImprime = ReturnType<typeof vueDe>;
/** Tout l'écran « Imprimés » : le code, ses passages, et chaque support dans l'état où il l'a laissé. */
export async function etatDesImprimes(projectId: string) {
  const p = loadProject(projectId), code = etatDuCode(projectId), n = (k: SupportDuCode) => (k === "seul" ? L("Le code seul", "The code alone") : T(SUPPORTS[k].nom));
  return {
    marque: p.brand?.name?.trim() || null, business: p.business, photos: photosPossibles(projectId).length,
    code: { pret: code.pret, raison: code.raison, pourquoi: pourquoiPasDeCode(code), adresse: code.adresse, mene: code.cible ? { adresse: code.cible.adresse, lue: code.lue ?? adresseLue(code.cible.adresse), sorte: code.cible.sorte, assistante: code.cible.assistante } : null, proposee: code.proposee, passages: { ...code.passages, parSupport: code.passages.parSupport.map((x) => ({ ...x, nom: n(x.support) })) } },
    supports: p.brand ? await Promise.all(SUPPORT_IDS.map(async (s) => vueDe(await composer(projectId, { support: s })))) : [],
  };
}
export type EtatDesImprimes = Awaited<ReturnType<typeof etatDesImprimes>>;

// ---------------------------------------------------------------- ce qui sort
export type Fichier = { data: Buffer; mime: string; nom: string };
const slug = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60) || "imprime";
const mesure = (t: Taille) => (t.l >= 300 && t.h >= 300 ? `${t.l / 10} × ${t.h / 10} cm` : `${t.l} × ${t.h} mm`);
const faces: Record<string, readonly [string, string]> = { recto: ["recto", "front"], verso: ["verso", "back"] };

export const apercu = async (c: Composition, dpi = 110): Promise<{ nom: string; l: number; h: number; svg: string }[]> =>
  Promise.all(c.pages.map(async (p) => ({ nom: faces[p.nom] ? T(faces[p.nom]) : "", l: p.l, h: p.h, svg: await enSvg(p, { dpi: Math.min(dpi, (900 / Math.max(p.l, p.h)) * 25.4), titre: `${T(c.support.nom)}${faces[p.nom] ? `, ${T(faces[p.nom])}` : ""}` }) })));

/** Le fichier de l'imprimeur : refusé tant que quelque chose de faux ou de flou en sortirait. */
export async function fichierPourImprimer(projectId: string, c: Composition): Promise<Fichier> {
  const bloque = c.soucis.find((s) => s.bloque);
  if (bloque) throw new HttpError(409, bloque.texte, "imprime_a_corriger");
  const nom = (await marqueImprimee(loadProject(projectId))).nom, titre = `${nom} · ${T(c.support.nom)} · ${T(c.taille.nom)}`;
  return { data: await enPdf(c.pages, { titre, auteur: nom, note: (p) => insecables(`${nom} · ${T(c.support.nom)}${faces[p.nom] ? ` · ${T(faces[p.nom])}` : ""} · ${mesure(c.taille)} · ${L("fond perdu", "bleed")} ${p.o.fondPerdu} mm`) }), mime: "application/pdf", nom: `${slug(nom)}-${slug(T(c.support.nom))}-${c.taille.id}.pdf` };
}
/** Une image simple, à envoyer par message ; les deux faces d'une carte sont l'une sous l'autre. */
export async function imageAEnvoyer(projectId: string, c: Composition): Promise<Fichier> {
  const nom = (await marqueImprimee(loadProject(projectId))).nom, base = `${slug(nom)}-${slug(T(c.support.nom))}-${c.taille.id}`, vues = await Promise.all(c.pages.map((p) => enImage(p)));
  if (vues.length === 1) { const rond = !!c.pages[0].o.forme; return { data: vues[0], mime: rond ? "image/png" : "image/jpeg", nom: `${base}.${rond ? "png" : "jpg"}` }; }
  const m = await Promise.all(vues.map((v) => sharp(v).metadata())), bord = 60, l = Math.max(...m.map((x) => x.width!)) + 2 * bord;
  let y = bord;
  const pose = vues.map((input, i) => { const top = y; y += m[i].height! + bord; return { input, left: bord, top }; });
  return { data: await sharp({ create: { width: l, height: y, channels: 3, background: "#E9E9EC" } }).composite(pose).jpeg({ quality: 92, chromaSubsampling: "4:4:4" }).toBuffer(), mime: "image/jpeg", nom: `${base}.jpg` };
}

/** Le code seul, pour un menu, une facture, un support qu'il fait ailleurs. Refusé tant qu'il ne mène nulle part. */
export async function codeSeul(projectId: string, format: "image" | "svg"): Promise<Fichier> {
  const code = etatDuCode(projectId), p = loadProject(projectId), { nom, couleurs } = await marqueImprimee(p);
  if (!code.pret) throw new HttpError(409, pourquoiPasDeCode(code)!, "code_pas_pret");
  const page = new Page("code", 60, 60, { fondPerdu: 0, marge: 0 });
  page.fond("#FFFFFF");
  page.code(adresseDuCode(projectId, "seul"), 0, 0, 60, { encre: contrast(couleurs.encre, "#FFFFFF") >= 11 ? couleurs.encre : "#111111", solidite: "H" });
  const base = `${slug(nom)}-${slug(L("code à scanner", "scan code"))}`;
  return format === "svg" ? { data: Buffer.from(await enSvg(page, { titre: nom })), mime: "image/svg+xml", nom: `${base}.svg` } : { data: await enImage(page, 1600), mime: "image/jpeg", nom: `${base}.jpg` };
}
/** Ce qui empêche d'imprimer un vrai code, et ce qu'il faut faire ; null : il est prêt. */
export const pourquoiPasDeCode = (code: EtatDuCode): string | null =>
  code.raison === "studio" ? L("Le code à scanner n'est pas disponible sur cette adresse d'essai du Studio : un code imprimé doit marcher pendant des années.", "The scan code isn't available on this trial address of the Studio: a printed code has to work for years.")
    : code.raison === "rien-en-ligne" ? L("Votre site n'est pas encore en ligne : aucun code ni adresse n'est imprimé pour l'instant. Mettez votre site en ligne, ou donnez l'adresse où vos clients vous trouvent déjà.", "Your site isn't online yet: no code or address is printed for now. Put your site online, or enter the address where customers already find you.") : null;

/**
 * UNE AFFICHE POUR UN MOMENT (fête, marché, saison) : un titre, une phrase, une date et une photo donnent une affiche à sa marque, prête pour
 * l'imprimeur. Rien n'est enregistré : ses affiches de tous les jours gardent leurs mots. `lien` ouvre la même affiche dans l'écran « Imprimés ».
 */
export type Moment = { titre: string; phrase?: string; date?: string; photo?: string | null; format?: "A4" | "A3"; modele?: "photo" | "pleine" | "cadre" };
export async function afficheDuMoment(projectId: string, x: Moment): Promise<{ composition: Composition; soucis: Souci[]; svg: string; pdf: () => Promise<Fichier>; image: () => Promise<Fichier>; lien: string }> {
  const composition = await composer(projectId, { support: "affiche", taille: x.format ?? "A4", ...(x.modele ? { modele: x.modele } : {}), mots: { titre: x.titre, phrase: x.phrase ?? "", date: x.date ?? "" }, photo: x.photo ?? null }, { oublier: true });
  return { composition, soucis: composition.soucis, svg: (await apercu(composition))[0].svg, pdf: () => fichierPourImprimer(projectId, composition), image: () => imageAEnvoyer(projectId, composition), lien: lienAffiche(projectId, x) };
}
export const lienAffiche = (projectId: string, x: Moment) => `/studio/${projectId}/imprimes?${new URLSearchParams({ support: "affiche", ...(x.format ? { taille: x.format } : {}), ...(x.modele ? { modele: x.modele } : {}), titre: x.titre, ...(x.phrase ? { phrase: x.phrase } : {}), ...(x.date ? { date: x.date } : {}), ...(x.photo ? { photo: x.photo } : {}) })}`;

export { SUPPORTS, SUPPORT_IDS, type SupportId } from "./modeles";
