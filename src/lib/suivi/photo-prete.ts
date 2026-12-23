/**
 * « ENVOIE UNE PHOTO, SINA FAIT LE RESTE » (engagement 2 : « Depuis son téléphone, il envoie une photo et une phrase […] SINA […] crée ou
 * met à jour la fiche sur son site (texte, prix demandé s'il manque, jamais deviné), prépare la publication et la story aux formats de
 * chaque réseau, et lui montre le tout ; un seul clic met tout en ligne »).
 *
 * Un dossier réunit tout ce qui sort d'une photo : la fiche (produit, plat, bien, chantier), une publication par réseau et la story, à ses
 * couleurs, avec sa vraie photo entière. Tout reste en brouillon jusqu'à son clic ; une fiche déjà en ligne ne bouge pas avant. Aucune IA
 * ici et aucune dépense : SINA écrit les mots dans la conversation, le code compose, range et met en ligne. Les règles de chaque chose
 * (ce qu'il faut pour vendre, les allergènes, la validation d'une publication) restent celles de leurs onglets.
 */
import { adapter } from "../contenus/api";
import { addCategory, listCarte } from "../contenus/carte";
import { listRealisations } from "../contenus/realisations";
import { listBiens } from "../biens";
import { HttpError } from "../auth";
import { all, id as neuf, json, now, one, run, tx } from "../db";
import { prixLu } from "../faits-du-projet";
import { L } from "../i18n-server";
import { assetData, assetUrl, getAsset, saveAsset, type Asset } from "../library";
import { imageARetoucher, metaDeLaRetouche, verifierAvantDeServir } from "../media/retouche-gratuite";
import { communicationSansAngle, defaultStrategy, serviceStrategyProject } from "../marketing-strategy";
import { contenusDuProjet } from "../metier-du-projet";
import { createProduct, getProduct, listProducts, updateProduct } from "../products/catalog";
import { manquePourVendre } from "../products/infos-obligatoires";
import { listStores, syncStore } from "../products/sync";
import { enTexte } from "../products/texte-description";
import { currentTheme, loadProject, type Project } from "../projects";
import { estSaPhoto } from "../quality/usable";
import { mettreLeSiteEnLigne, siteEnLigneAJour } from "../sites/a-jour";
import { approve, editPostV2 } from "../social-v2/engine";
import { createManualPost } from "../social-v2/manual";
import { PLATFORMS, platformSpec, type Platform } from "../social-v2/platforms";
import { creerSoiMeme, produitsCites } from "../social-v2/soi-meme";
import { checkPost } from "../social-v2/quality";
import { hashtagList, type ItemFile } from "../syna-agent/calendar";
import { jugerPhoto } from "./studio-photo";
import { suiviAllume } from "./reglages";
import { composerLeVisuel, formatPour, STORY, type FormatDuVisuel } from "./visuel-gratuit";

export const GENRES = ["produit", "plats", "biens", "realisations"] as const;
export type GenreDeFiche = (typeof GENRES)[number];
type Fiche = { genre: GenreDeFiche; id: string; nouvelle: boolean; /** Une fiche qui existait : ce que son clic y écrira. */ aEcrire?: { texte?: string; prix?: number; champs?: Record<string, unknown> } };
type Contenu = {
  nom: string; /** Ses photos, la principale d'abord. */ photos: string[]; /** Celle des visuels, si une photo de campagne a pris sa place. */ visuel: string | null;
  titre: string; phrase: string; legende: string; motsDiese: string; reseaux: Platform[];
  fiche: Fiche | null; /** Les publications préparées, par réseau (« story » : la story). */ publications: Record<string, string>; conseil: string | null; misEnLigne: number | null;
};
type Dossier = Contenu & { id: string };

export type APreparer = {
  dossier?: string; photos?: string[]; visuel?: string; nom?: string; genre?: GenreDeFiche | "aucune"; existante?: string; texte?: string; prix?: number; champs?: Record<string, unknown>; rubrique?: string;
  reseaux?: Platform[]; legende?: string; motsDiese?: string; titre?: string; phrase?: string;
};

export type PublicationVue = { id: string; entryId: string; kind: "publication"; time: string; network: string; networkLabel: string; format: string; action: string; title: string; copyText: string; files: ItemFile[]; etat: "prete" | "validee" | "publiee" | "enlevee"; raison: string | null };
export type DossierVu = {
  id: string; nom: string; photo: string; conseil: string | null;
  fiche: { genre: GenreDeFiche; nom: string; nouvelle: boolean; enLigne: boolean; texte: string; prix: string | null; change: string[]; manque: string[]; demandePrix: boolean; avantDeVendre: string[]; /** Repris de ses autres produits : à lui de dire si celui-ci vient d'ailleurs. */ fabricant: string | null; onglet: string } | null;
  publications: PublicationVue[];
  /** Où va la fiche : son site hébergé ici, ses boutiques reliées, ou plus tard, avec son site. */
  site: { enLigne: boolean; retouches: boolean; boutiques: string[] };
  fait: boolean;
};

let prete = false;
function ensure() {
  if (prete && one("SELECT 1 FROM sqlite_master WHERE type='table' AND name='photos_pretes'")) return;
  run("CREATE TABLE IF NOT EXISTS photos_pretes(id TEXT PRIMARY KEY, project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE, data TEXT NOT NULL, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL)");
  run("CREATE INDEX IF NOT EXISTS photos_pretes_projet ON photos_pretes(project_id, updated_at)");
  prete = true;
}
const lire = (r: { id: string; data: string }): Dossier => ({ ...json<Contenu>(r.data, {} as Contenu), id: r.id });
function dossierDe(pid: string, id: string): Dossier | null {
  ensure();
  const r = one<{ id: string; data: string }>("SELECT id, data FROM photos_pretes WHERE id=? AND project_id=?", id, pid);
  return r ? lire(r) : null;
}
function garder(pid: string, d: Dossier) {
  const { id, ...data } = d;
  run("INSERT INTO photos_pretes(id,project_id,data,created_at,updated_at) VALUES(?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET data=excluded.data, updated_at=excluded.updated_at", id, pid, JSON.stringify(data), now(), now());
}

const plat = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/\s+/g, " ").trim();
const paragraphes = (t: string) => t.trim().split(/\n{2,}/).map((x) => `<p>${x.trim().replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/\n/g, "<br>")}</p>`).join("");
const euros = (n: number | null | undefined) => (n == null ? null : prixLu(Math.round(n * 100), "EUR"));
const ONGLETS: Record<GenreDeFiche, string> = { produit: "catalogue", plats: "carte", biens: "biens", realisations: "realisations" };

/** Le genre de fiche de son métier ; null : son site n'a pas de fiche de ce genre, la photo devient une publication et une story. */
export function genreDuMetier(p: Project): GenreDeFiche | null {
  if (p.business !== "services") return "produit";
  const c = contenusDuProjet(p, currentTheme(p.id)?.spec.direction ?? null);
  return c.carte ? "plats" : c.biens ? "biens" : c.realisations ? "realisations" : null;
}
/** Les réseaux où il publie d'habitude ; à défaut, Instagram. */
function reseauxHabituels(p: Project): Platform[] {
  const connus = all<{ network: Platform }>("SELECT network, COUNT(*) n FROM posts WHERE project_id=? AND status!='cancelled' GROUP BY network ORDER BY n DESC", p.id).map((r) => r.network).filter((n) => PLATFORMS.includes(n) && formatPour(n));
  return connus.length ? connus.slice(0, 3) : ["instagram"];
}

// ------------------------------------------------------------------------------------------------ la fiche
type Lue = { nom: string; statut: string; prix: number | null; texte: string; photos: string[]; manque: string[]; transaction?: string };
function lireFiche(pid: string, genre: GenreDeFiche, id: string): Lue | null {
  try {
    if (genre === "produit") {
      const x = getProduct(pid, id);
      return { nom: x.data.title, statut: x.status === "active" ? "published" : x.status, prix: x.data.price == null ? null : x.data.price / 100, texte: enTexte(x.data.description_html), photos: x.data.images.map((i) => i.assetId), manque: x.data.price == null ? [L("son prix", "its price")] : [] };
    }
    const c = adapter(genre).get(pid, id), d = c.data as Record<string, unknown> & { data?: Record<string, unknown> };
    if (genre === "biens") {
      const v = d.data as { price: number | null; rent: number | null; description: string; photos: { assetId: string }[] }, transaction = String(d.transaction);
      return { nom: c.title, statut: c.status!, prix: transaction === "location" ? v.rent : v.price, texte: v.description, photos: v.photos.map((x) => x.assetId), manque: c.missing, transaction };
    }
    if (genre === "plats") return { nom: c.title, statut: c.status!, prix: d.price as number | null, texte: String(d.description ?? ""), photos: d.photo ? [String(d.photo)] : [], manque: c.missing };
    return { nom: c.title, statut: c.status!, prix: null, texte: String(d.work || d.summary || ""), photos: (d.photos as { assetId: string }[]).map((x) => x.assetId), manque: c.missing };
  } catch (e) { if (e instanceof HttpError && e.status === 404) return null; throw e; }
}
function memeNom(pid: string, genre: GenreDeFiche, nom: string): string | null {
  const n = plat(nom);
  if (genre === "produit") return listProducts(pid).find((x) => plat(x.data.title) === n)?.id ?? null;
  if (genre === "plats") return listCarte(pid).items.find((x) => plat(x.name) === n)?.id ?? null;
  if (genre === "biens") return listBiens(pid).find((x) => plat(x.data.title) === n)?.id ?? null;
  return listRealisations(pid).find((x) => plat(x.title) === n)?.id ?? null;
}
/** Ce que la fiche reçoit, dans les mots de chaque genre. Un prix n'y entre que s'il a été dit. */
function donnees(genre: GenreDeFiche, x: { nom?: string; texte?: string; prix?: number; photos?: string[]; champs?: Record<string, unknown>; transaction?: string }): Record<string, unknown> {
  const photos = x.photos?.map((assetId) => ({ assetId, alt: x.nom ?? "" }));
  if (genre === "produit") return { ...(x.nom ? { title: x.nom } : {}), ...(x.texte ? { description_html: paragraphes(x.texte) } : {}), ...(x.prix !== undefined ? { price: Math.round(x.prix * 100) } : {}), ...(photos ? { images: photos } : {}), ...x.champs };
  if (genre === "plats") return { ...(x.nom ? { name: x.nom } : {}), ...(x.texte ? { description: x.texte.slice(0, 400) } : {}), ...(x.prix !== undefined ? { price: x.prix } : {}), ...(x.photos ? { photo: x.photos[0] ?? null } : {}), ...x.champs };
  if (genre === "biens") return { ...(x.nom ? { title: x.nom } : {}), ...(x.texte ? { description: x.texte } : {}), ...(x.prix !== undefined ? { [x.transaction === "location" ? "rent" : "price"]: Math.round(x.prix) } : {}), ...(photos ? { photos } : {}), ...x.champs };
  return { ...(x.nom ? { title: x.nom } : {}), ...(x.texte ? { work: x.texte.slice(0, 2000) } : {}), ...(photos ? { photos } : {}), ...x.champs };
}
/** Le fabricant de tous ses autres produits, quand c'est le même partout : il l'a déjà donné, il ne le redonne pas. */
function fabricantCommun(pid: string, sauf?: string) {
  const l = listProducts(pid).filter((x) => x.id !== sauf && x.status !== "archived"), s = l.map((x) => x.data.securite).filter((x) => !!x?.fabricant);
  return l.length && s.length === l.length && new Set(s.map((x) => plat(x!.fabricant!))).size === 1 ? s[0]! : null;
}
/** Écrit une fiche encore en brouillon, ou la crée. */
function ecrireFiche(p: Project, f: Fiche | null, genre: GenreDeFiche, x: { nom: string; texte?: string; prix?: number; photos: string[]; champs?: Record<string, unknown>; rubrique?: string }): Fiche {
  const transaction = x.champs?.transaction === "location" ? "location" : f && genre === "biens" ? lireFiche(p.id, genre, f.id)?.transaction : "vente", d = donnees(genre, { ...x, transaction });
  if (genre === "produit") {
    if (f) { updateProduct(p.id, f.id, d); return f; }
    const s = fabricantCommun(p.id), securite = s ? { securite: { fabricant: s.fabricant, adresse: s.adresse, courriel: s.courriel, responsableUE: s.responsableUE } } : {};
    return { genre, nouvelle: true, id: createProduct(p.id, { ...securite, ...d, status: "draft" } as Parameters<typeof createProduct>[1]).id };
  }
  if (genre === "plats" && (x.rubrique || !f)) {
    const titre = x.rubrique ?? listCarte(p.id).categories[0]?.title ?? L("À la carte", "Menu");
    d.categoryId = (listCarte(p.id).categories.find((c) => plat(c.title) === plat(titre)) ?? addCategory(p.id, titre)).id;
  }
  if (f) { adapter(genre).update(p.id, f.id, d); return f; }
  return { genre, nouvelle: true, id: adapter(genre).create!(p.id, p.userId, d).id };
}

/** Ce que son clic écrit sur une fiche déjà là : sa vraie photo d'abord, les anciennes derrière. Rien ne se perd. */
function ecrireLeChangement(pid: string, f: Fiche, siennes: string[], avant: Lue, prix = avant.prix == null ? f.aEcrire?.prix : undefined) {
  const photos = f.genre === "plats" ? siennes.slice(0, 1) : [...new Set([...siennes, ...avant.photos])].slice(0, f.genre === "produit" ? 30 : f.genre === "biens" ? 40 : 12);
  const x = donnees(f.genre, { photos, texte: f.aEcrire?.texte, prix, champs: f.aEcrire?.champs, transaction: avant.transaction });
  if (f.genre === "produit") updateProduct(pid, f.id, x); else adapter(f.genre).update(pid, f.id, x);
}
const ESSAI = new Error("essai");
/** Le même geste, essayé puis défait : un champ refusé se voit tout de suite, pas au moment de son clic. */
function sansEcrire(fn: () => void) { try { tx(() => { fn(); throw ESSAI; }); } catch (e) { if (e !== ESSAI) throw e; } }

// ------------------------------------------------------------------------------------------------ les visuels et les publications
async function visuel(p: Project, userId: string, d: Dossier, photo: Asset, format: FormatDuVisuel, cle: string, avant: string | null): Promise<string> {
  const { jpg } = await composerLeVisuel(p, { photo, titre: d.titre, phrase: d.phrase, format });
  const a = await saveAsset({ projectId: p.id, userId, data: jpg, name: `${plat(d.nom).replace(/[^a-z0-9]+/g, "-").slice(0, 40) || "photo"}-${cle}.jpg`, mime: "image/jpeg", role: "social", folderKey: "images.social", origin: "generated", sourceAssetId: photo.id, /** Refaite : une nouvelle version, pas un deuxième fichier dans sa bibliothèque. */ versionOf: avant ? getAsset(avant)?.version_of ?? avant : null, status: "approved", meta: metaDeLaRetouche(photo, "mise-en-page") });
  return a.id;
}
type Post = { id: string; network: string; format: string; status: string; title: string; caption: string; hashtags: string; media: string };
const post = (pid: string, id: string) => one<Post>("SELECT id,network,format,status,title,caption,hashtags,media FROM posts WHERE id=? AND project_id=?", id, pid);
const MODIFIABLE = new Set(["draft", "review", "planned", "approved", "failed"]);

/** Un seul dossier à la fois pour une même photo et un même nom : le reprendre ne crée pas une deuxième fiche ni des publications en double. */
const ouvert = (pid: string, photo: string, nom: string) => { ensure(); return all<{ id: string; data: string }>("SELECT id, data FROM photos_pretes WHERE project_id=? ORDER BY updated_at DESC LIMIT 30", pid).map(lire).find((d) => !d.misEnLigne && d.photos[0] === photo && plat(d.nom) === plat(nom)) ?? null; };

export async function preparerPhoto(p: Project, userId: string, x: APreparer): Promise<{ id: string }> {
  const deja = x.dossier ? dossierDe(p.id, x.dossier) : x.photos?.[0] && x.nom ? ouvert(p.id, x.photos[0], x.nom) : null;
  if (x.dossier && !deja) throw new HttpError(404, L("Ce dossier n'est plus là.", "This item is no longer here."));
  const photos = x.photos?.length ? [...new Set(x.photos)] : deja?.photos ?? [], nom = (x.nom ?? deja?.nom ?? "").trim();
  if (!photos.length || !nom) throw new HttpError(400, L("Il faut une photo et un nom.", "A photo and a name are needed."));
  for (const id of [...photos, ...(x.visuel ? [x.visuel] : [])]) imageARetoucher(p.id, id);
  // La fiche ne montre que ses vraies photos ; une photo de campagne sert à la publication et à la story.
  if (photos.some((id) => !estSaPhoto(getAsset(id)!))) throw new HttpError(400, L("Sa fiche demande sa vraie photo ; une image créée sert à la publication (visuel).", "The page needs the real photo; a created image is for the post (visuel)."));
  await verifierAvantDeServir(p.id, photos);
  const d: Dossier = {
    id: deja?.id ?? neuf(), nom, photos, visuel: x.visuel ?? (x.photos?.length && deja && x.photos[0] !== deja.photos[0] ? null : deja?.visuel ?? null),
    titre: (x.titre ?? deja?.titre ?? nom).trim(), phrase: (x.phrase ?? deja?.phrase ?? "").trim(), legende: (x.legende ?? deja?.legende ?? "").trim(), motsDiese: (x.motsDiese ?? deja?.motsDiese ?? "").trim(),
    reseaux: (x.reseaux ?? deja?.reseaux ?? reseauxHabituels(p)).filter((n) => formatPour(n)), fiche: deja?.fiche ?? null, publications: deja?.publications ?? {}, conseil: deja?.conseil ?? null, misEnLigne: deja?.misEnLigne ?? null,
  };
  if (!d.reseaux.length) throw new HttpError(400, L("Ces réseaux ne prennent que des vidéos.", "These networks only take videos."));
  if (suiviAllume("studioPhoto") && (!deja || x.photos)) d.conseil = await jugerPhoto(assetData(getAsset(photos[0])!)).then((j) => j.conseil, () => null);

  // La fiche : nouvelle, elle s'écrit en brouillon ; déjà là, elle attend son clic.
  const genre = x.genre === "aucune" ? null : d.fiche?.genre ?? x.genre ?? genreDuMetier(p);
  if (genre) {
    const existante = !d.fiche ? x.existante ?? memeNom(p.id, genre, nom) : null, cible = existante ? lireFiche(p.id, genre, existante) : null;
    if (x.existante && !cible) throw new HttpError(404, L("Cette fiche n'existe pas ou plus.", "This page does not exist any more."));
    if (cible) d.fiche = { genre, id: existante!, nouvelle: false };
    const actuelle = d.fiche ? lireFiche(p.id, genre, d.fiche.id) : null;
    const enPlace = !!d.fiche && (!d.fiche.nouvelle || (!!actuelle && actuelle.statut !== "draft"));
    if (d.fiche && enPlace) {
      // Déjà en ligne, elle ne bouge pas : son clic écrira ce qui change. On l'essaie sans l'écrire, pour que ce clic réussisse.
      if (x.prix !== undefined && actuelle?.prix != null && actuelle.prix !== x.prix) throw new HttpError(409, L("Le prix de cette fiche change : il est écrit ailleurs aussi.", "This price changes: it's written elsewhere too."), "prix_ailleurs");
      const { texte, prix, champs } = d.fiche.aEcrire ?? {};
      if (cible || d.fiche.aEcrire || x.texte || x.prix !== undefined || x.champs || x.photos) d.fiche.aEcrire = { texte: x.texte ?? texte, prix: x.prix ?? prix, champs: x.champs ? { ...champs, ...x.champs } : champs };
      if (actuelle && d.fiche.aEcrire) sansEcrire(() => ecrireLeChangement(p.id, d.fiche!, photos, actuelle));
    } else {
      d.fiche = ecrireFiche(p, actuelle ? d.fiche : null, genre, { nom, texte: x.texte, prix: x.prix, photos, champs: x.champs, rubrique: x.rubrique });
    }
  } else d.fiche = null;

  // Un visuel par format : la même image sert aux réseaux de même taille. Rien n'est recomposé si rien de ce qui s'y voit n'a changé.
  const photo = getAsset(d.visuel ?? photos[0])!, dessine = !deja || deja.titre !== d.titre || deja.phrase !== d.phrase || (deja.visuel ?? deja.photos[0]) !== photo.id;
  const faits = new Map<string, string>(), cle = `photo-${d.id}`, brief = { items: d.fiche?.genre === "produit" ? [] : undefined };
  const visuelDe = async (f: FormatDuVisuel, nomDuFormat: string, avant: string | null) => { const k = `${f.w}x${f.h}`; if (!faits.has(k)) faits.set(k, await visuel(p, userId, d, photo, f, nomDuFormat, avant)); return faits.get(k)!; };
  for (const n of [...d.reseaux, ...(d.reseaux.includes("instagram") ? ["story" as const] : [])]) {
    const connue = d.publications[n] ? post(p.id, d.publications[n]) : null, story = n === "story";
    if (connue && !MODIFIABLE.has(connue.status)) continue;
    // Une story n'a pas de légende sur le réseau ; ici, son texte dit ce qu'il posera dessus s'il le veut.
    const media = !connue || dessine ? [await visuelDe(story ? STORY : formatPour(n)!, story ? "story" : n, json<string[]>(connue?.media, [])[0] ?? null)] : json<string[]>(connue.media, []), caption = story ? d.phrase || d.titre : d.legende, hashtags = story ? "" : hashtagList(d.motsDiese).slice(0, platformSpec(n).hashtags[1]).join(" ");
    if (connue) { editPostV2(p, connue.id, { title: d.titre, caption, hashtags, media }); continue; }
    if (story) tx(() => {
      const id = `${cle}-story`;
      createManualPost(p, userId, { network: "instagram", format: "story", title: d.titre, caption, hashtags, media, scheduledAt: null, link: undefined }, { postId: id, brief });
      run("UPDATE posts SET group_id=?, status='draft' WHERE id=?", `${cle}-g`, id);
      d.publications.story = id;
    });
    else d.publications[n] = creerSoiMeme(p, userId, { cle, networks: [n], title: d.titre, caption, hashtags, link: null, media, at: null, brouillon: true }).ids[0];
  }
  garder(p.id, d);
  return { id: d.id };
}

// ------------------------------------------------------------------------------------------------ ce qu'il voit
/** Une entreprise de services valide sa communication une fois ce choix fait : un angle, ou pas d'angle. */
export const choixDAngleAttendu = (pid: string): boolean => serviceStrategyProject(pid) && !defaultStrategy(pid) && !communicationSansAngle(pid);
function publicationVue(p: Project, id: string, attendAngle: boolean): PublicationVue | null {
  const r = post(p.id, id);
  if (!r) return null;
  const tags = hashtagList(r.hashtags).filter((t) => !r.caption.toLowerCase().includes(t.toLowerCase())), story = r.format === "story", label = platformSpec(r.network).label;
  const files = json<string[]>(r.media, []).map((m) => getAsset(m)).filter((a): a is Asset => !!a && a.project_id === p.id && !a.deleted_at).map((a) => ({ assetId: a.id, fileName: a.name, kind: a.kind, href: assetUrl(a, { download: true }), thumb: assetUrl(a, { thumb: true }) }));
  const etat = r.status === "published" ? "publiee" as const : r.status === "cancelled" ? "enlevee" as const : ["approved", "scheduled", "publishing", "uncertain"].includes(r.status) ? "validee" as const : "prete" as const;
  return {
    id: r.id, entryId: `post:${r.id}`, kind: "publication", time: "", network: r.network, networkLabel: story ? L("Story Instagram", "Instagram story") : label, format: r.format, action: "", title: r.title,
    copyText: story ? "" : tags.length ? `${r.caption}\n\n${tags.join(" ")}` : r.caption, files, etat, raison: etat !== "prete" ? null : checkPost(p, r.id, { regarde: true }).blocking[0] ?? (attendAngle ? L("Dis d'abord à SINA si tu veux un angle marketing, ou si tu t'en passes", "First tell SINA whether you want a marketing angle, or none") : null),
  };
}

export function voirLaPhoto(p: Project, id: string): DossierVu | null {
  const d = dossierDe(p.id, id);
  if (!d) return null;
  const f = d.fiche ? lireFiche(p.id, d.fiche.genre, d.fiche.id) : null, e = d.fiche?.aEcrire, enLigne = f?.statut === "published" && !e && (d.fiche!.nouvelle || !!d.misEnLigne);
  const prix = f ? f.prix ?? e?.prix ?? null : null, attend = choixDAngleAttendu(p.id), publications = Object.values(d.publications).map((x) => publicationVue(p, x, attend)).filter((x): x is PublicationVue => !!x), s = siteEnLigneAJour(p.id);
  const fiche: DossierVu["fiche"] = !f || !d.fiche ? null : {
    genre: d.fiche.genre, nom: f.nom, nouvelle: d.fiche.nouvelle, enLigne, texte: (e?.texte ?? f.texte).slice(0, 600), prix: euros(prix), onglet: ONGLETS[d.fiche.genre],
    change: e ? [L("sa nouvelle photo en premier", "its new photo first"), ...(e.texte ? [L("son nouveau texte", "its new text")] : []), ...(e.prix !== undefined && f.prix == null ? [L(`son prix, ${euros(e.prix)}`, `its price, ${euros(e.prix)}`)] : [])] : [],
    manque: enLigne ? [] : e?.prix !== undefined && f.prix == null ? f.manque.filter((x) => !/prix|price|loyer|rent/.test(x)) : f.manque, demandePrix: d.fiche.genre !== "realisations" && prix == null,
    avantDeVendre: d.fiche.genre === "produit" ? manquePourVendre(getProduct(p.id, d.fiche.id).data) : [], fabricant: d.fiche.genre === "produit" && d.fiche.nouvelle && fabricantCommun(p.id, d.fiche.id) ? getProduct(p.id, d.fiche.id).data.securite?.fabricant ?? null : null,
  };
  return {
    id: d.id, nom: d.nom, photo: assetUrl({ id: d.photos[0] }, { thumb: true }), conseil: d.conseil, fiche, publications,
    site: { enLigne: s.enLigne, retouches: s.retouches && !d.misEnLigne, boutiques: d.fiche?.genre === "produit" ? listStores(p.id).map((x) => x.store) : [] },
    fait: !!d.misEnLigne && (!fiche || enLigne) && publications.every((x) => x.etat !== "prete"),
  };
}

/** Les dossiers montrés dans un fil, dans leur état du moment. */
export function photosDuFil(pid: string, lignes: { content?: unknown }[]): Record<string, DossierVu> {
  const ids = [...new Set(lignes.map((l) => (l.content as { data?: { photoPrete?: { id?: string } } } | null)?.data?.photoPrete?.id).filter((x): x is string => typeof x === "string"))];
  if (!ids.length) return {};
  const p = loadProject(pid);
  return Object.fromEntries(ids.map((x) => [x, voirLaPhoto(p, x)]).filter((x): x is [string, DossierVu] => !!x[1]));
}

// ------------------------------------------------------------------------------------------------ son clic
/** Ce qui est parti, et ce qui ne l'est pas avec sa raison : jamais « tout est en ligne » si une seule chose manque. */
export async function mettreEnLigne(pid: string, userId: string, id: string, o: { prix?: number } = {}): Promise<{ faits: string[]; restes: string[] }> {
  let p = loadProject(pid);
  const d = dossierDe(pid, id);
  if (!d) throw new HttpError(404, L("Ce dossier n'est plus là.", "This item is no longer here."));
  const faits: string[] = [], restes: string[] = [], f = d.fiche, avant = f ? lireFiche(pid, f.genre, f.id) : null;
  let change = false;
  if (f && !avant) restes.push(L("La fiche a été supprimée depuis.", "The page has been deleted since."));
  if (f && avant) {
    const prix = avant.prix == null ? o.prix ?? f.aEcrire?.prix : undefined;
    if (f.aEcrire) {
      try { ecrireLeChangement(pid, f, d.photos, avant, prix); f.aEcrire = undefined; change = true; }
      catch (e) { if (!(e instanceof HttpError)) throw e; restes.push(e.message); }
    } else if (prix !== undefined) { const x = donnees(f.genre, { prix, transaction: avant.transaction }); if (f.genre === "produit") updateProduct(pid, f.id, x); else adapter(f.genre).update(pid, f.id, x); change = true; }
    const lue = lireFiche(pid, f.genre, f.id)!;
    // « Vendu », « loué », archivé : la photo change, l'état reste celui qu'il a choisi.
    if (["draft", "withdrawn"].includes(lue.statut) && !f.aEcrire) {
      if (lue.manque.length) restes.push(L(`La fiche attend encore : ${lue.manque.join(", ")}.`, `The page still needs: ${lue.manque.join(", ")}.`));
      else { if (f.genre === "produit") updateProduct(pid, f.id, { status: "active" }); else adapter(f.genre).status!(pid, f.id, "published"); change = true; }
    }
    if (change) p = loadProject(pid);
  }
  // Les publications : validées, prêtes à partir de sa main. Celle qui parle de son produit le suivra (prix, retrait).
  const ids = Object.values(d.publications).filter((x) => { const r = post(pid, x); return r && ["draft", "review", "planned", "failed"].includes(r.status); });
  for (const x of ids) { const r = post(pid, x)!, b = json<Record<string, unknown>>(one<{ brief: string }>("SELECT brief FROM posts WHERE id=?", x)?.brief ?? "{}", {}); run("UPDATE posts SET brief=?, status='review' WHERE id=?", JSON.stringify({ ...b, items: produitsCites(p, `${d.nom} ${r.title} ${r.caption}`) }), x); }
  if (ids.length && choixDAngleAttendu(pid)) restes.push(L("Tes publications attendent un choix : dis à SINA si tu veux un angle marketing, ou si tu t'en passes.", "Your posts wait for one choice: tell SINA whether you want a marketing angle, or none."));
  else if (ids.length) {
    const r = approve(p, ids, userId, { regarde: true });
    if (r.approved.length) faits.push(L(r.approved.length > 1 ? `${r.approved.length} publications sont prêtes à envoyer.` : "La publication est prête à envoyer.", r.approved.length > 1 ? `${r.approved.length} posts are ready to send.` : "The post is ready to send."));
    for (const x of r.refused) restes.push(L(`Une publication attend : ${x.reason}.`, `A post is on hold: ${x.reason}.`).replace(/\.\.$/, "."));
  }
  // Le site : la fiche n'existe pour ses clients qu'une fois son site remis en ligne, ou sa boutique à jour.
  const lue = f ? lireFiche(pid, f.genre, f.id) : null;
  if (f && lue?.statut === "published" && !f.aEcrire) {
    const boutiques = f.genre === "produit" ? listStores(pid) : [];
    for (const b of boutiques) {
      try {
        const lignes = (await syncStore(pid, b.id, { productIds: [f.id] })).lines, mal = lignes.find((l) => l.action === "error");
        if (mal) throw new Error((mal as { error?: string }).error ?? "");
        faits.push(L(`La fiche est dans ta boutique ${b.store}.`, `The page is in your ${b.store} store.`));
        // Une photo restée là, un produit que la boutique ne montre pas encore : il le sait, avec le geste qui le règle.
        restes.push(...lignes.flatMap((l) => l.warnings));
      }
      catch (e) { restes.push(L(`Ta boutique ${b.store} n'a pas pris la fiche${(e as Error).message ? ` : ${(e as Error).message}` : ""}.`, `Your ${b.store} store did not take the page.`).replace(/\.\.$/, ".")); }
    }
    const s = siteEnLigneAJour(pid);
    if (s.enLigne && !s.aJour) { const non = await mettreLeSiteEnLigne(pid, userId); if (non.length) restes.push(L(`Ton site n'est pas remis en ligne : ${non.join(" ")}`, `Your site is not updated: ${non.join(" ")}`)); else faits.push(L("La fiche est en ligne sur ton site.", "The page is live on your site.")); }
    else if (s.enLigne) faits.push(L("La fiche est en ligne sur ton site.", "The page is live on your site."));
    else if (!boutiques.length) faits.push(L("La fiche est prête : elle sera en ligne avec ton site.", "The page is ready: it will go live with your site."));
  }
  garder(pid, { ...d, misEnLigne: now() });
  return { faits, restes };
}
