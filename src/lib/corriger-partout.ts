/**
 * « Corriger partout » (22 décembre 2026) : le client a changé lui-même un prix, un nom ou une coordonnée dans un
 * onglet ; le Studio montre TOUT DE SUITE où l'ancien est encore écrit (site, publications à venir, publicités,
 * articles), et ne change que ce qu'il coche. Aucun appel à l'IA, aucune publication, aucune dépense.
 * La recherche est celle de SINA (`price-impact.ts`) : une seule façon de retrouver un ancien prix.
 */
import { all, json, now, one, run } from "./db";
import { HttpError } from "./auth";
import { L } from "./i18n-server";
import { loadProject } from "./projects";
import { getProduct, listProducts } from "./products/catalog";
import { locations, pricePattern, type Location } from "./syna-agent/price-impact";
import { allSections, loadCustomTheme, saveCustomTheme } from "./syna-agent/custom-theme/theme";
import { sanitizeBlogHtml } from "./engine/blog";
import { latestDoc, saveAndRender } from "./ad-doc/store";
import { propagateTo } from "./corriger-partout-texte";

export type Changement = { genre: "prix"; productId: string; avant: number } | { genre: "texte"; avant: string; apres: string; /** Le nom de la prestation dont c'est le prix : un texte qui n'en parle pas n'est pas coché d'office. */ autour?: string };
export type Endroit = { cle: string; zone: Location["area"]; id: string; titre: string; date?: string; extrait: string; /** Le Studio sait le corriger. */ possible: boolean; /** Pourquoi il ne le corrige pas, en une phrase. */ raison?: string; /** Coché d'office : le texte parle bien de ce produit. */ sur: boolean };

type Remplacer = { motif: RegExp; par: (trouve: string) => string; produit?: { handle: string; titre: string }; /** Le nom qui doit être tout près pour être sûr. */ nom?: string; /** Les autres produits vendus au même ancien prix. */ jumeaux?: string[] };
const echappe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const montant = (c: number, u: string) => `${(c % 100 ? (c / 100).toFixed(2) : String(c / 100)).replace(".", ",").replace(/\B(?=(\d{3})+(?!\d))/g, (_m, _d, i, s) => (s.slice(0, i).includes(",") ? "" : "\u202f"))} ${u === "EUR" ? "€" : u}`;

function remplacement(projectId: string, c: Changement): Remplacer {
  if (c.genre === "prix") {
    const p = getProduct(projectId, c.productId);
    if (p.data.price == null || p.data.price === c.avant) throw new HttpError(400, L("Le prix n'a pas changé.", "The price hasn't changed."));
    const base = pricePattern(c.avant, p.data.currency), prix = montant(p.data.price, p.data.currency);
    return { motif: new RegExp(base.source, "gi"), par: () => prix, produit: { handle: p.handle, titre: p.data.title.trim() }, nom: p.data.title.trim(), jumeaux: listProducts(projectId).filter((x) => x.id !== p.id && (x.data.price === c.avant || x.variants.some((v) => v.price === c.avant))).map((x) => x.data.title.trim().toLowerCase()).filter((x) => x.length >= 3) };
  }
  const avant = c.avant.trim(), apres = c.apres.trim();
  if (avant.length < 3 || !apres || avant === apres) throw new HttpError(400, L("Rien à corriger.", "Nothing to fix."));
  // Un numéro se retrouve quelle que soit la façon d'écrire ses espaces.
  const chiffres = avant.replace(/[\s.()-]/g, "");
  const corps = /^\+?\d{8,15}$/.test(chiffres) ? [...chiffres].map(echappe).join("[\\s.\\u00a0\\u202f-]?") : echappe(avant).replace(/\s+/g, "\\s+");
  return { motif: new RegExp(`(?<![\\p{L}\\d])${corps}(?![\\p{L}\\d])`, "giu"), par: () => apres, ...(c.autour?.trim() ? { nom: c.autour.trim() } : {}) };
}
const contient = (r: Remplacer, s: string) => { r.motif.lastIndex = 0; return r.motif.test(s); };
const extraitDe = (r: Remplacer, s: string) => {
  r.motif.lastIndex = 0;
  const m = r.motif.exec(s);
  if (!m) return "";
  let a = Math.max(0, m.index - 45), b = Math.min(s.length, m.index + m[0].length + 35);
  // Jamais un mot coupé en deux aux bords de l'extrait.
  if (a) { const e = s.slice(a, m.index).search(/\s/); if (e >= 0) a += e; }
  if (b < s.length) { const e = s.slice(m.index + m[0].length, b).search(/\s\S*$/); if (e >= 0) b = m.index + m[0].length + e; }
  return `${a ? "…" : ""}${s.slice(a, b).replace(/\s+/g, " ").trim()}${b < s.length ? "…" : ""}`;
};

/** Tous les endroits où l'ancien est encore écrit. Une publication déjà partie n'est jamais réécrite : elle est dite. */
export function ouEstLAncien(projectId: string, c: Changement): Endroit[] {
  const r = remplacement(projectId, c);
  const vus = new Set<string>(), out: Endroit[] = [];
  for (const l of locations(projectId)) {
    if (l.area === "fichiers" || !contient(r, l.text)) continue;
    if (r.produit && l.product && l.product !== r.produit.handle) continue;
    const cle = `${l.area}:${l.id}`;
    if (vus.has(cle)) continue;
    vus.add(cle);
    const texte = l.text.toLowerCase(), pageDuProduit = !!r.produit && l.product === r.produit.handle;
    const sur = !r.nom || pageDuProduit || (r.nom.length >= 3 && texte.includes(r.nom.toLowerCase()) && !r.jumeaux?.some((x) => texte.includes(x)));
    const raison = l.area === "publications" && ["published", "publishing", "uncertain"].includes(l.status ?? "") ? L("Déjà publiée : à modifier sur le réseau.", "Already published: edit it on the network.")
      : l.area === "blog" && !["draft", "ready"].includes(l.status ?? "") ? L("Article déjà en ligne : demandez à SINA de le reprendre.", "Article already live: ask SINA to update it.")
      : l.area === "videos" ? L("Vidéo : demandez à SINA d'en refaire le texte.", "Video: ask SINA to redo its text.")
      : l.area === "site" && l.id === "site" ? L("À corriger dans l'onglet Boutique.", "To be fixed in the Store tab.") : undefined;
    out.push({ cle, zone: l.area, id: l.id, titre: l.label, ...(l.date ? { date: l.date } : {}), extrait: extraitDe(r, l.text), possible: !raison, ...(raison ? { raison } : {}), sur });
  }
  return out.slice(0, 60);
}

/** Corrige les seuls endroits cochés. Chaque endroit réussit ou échoue pour lui-même, et c'est dit. */
export async function corrigerPartout(projectId: string, userId: string, c: Changement, cles: string[]): Promise<{ corriges: string[]; rates: { titre: string; raison: string }[]; restants: Endroit[] }> {
  const r = remplacement(projectId, c), p = loadProject(projectId);
  const voulus = new Set(cles), liste = ouEstLAncien(projectId, c).filter((e) => voulus.has(e.cle) && e.possible);
  const corriges: string[] = [], rates: { titre: string; raison: string }[] = [];
  const change = (s: string) => { r.motif.lastIndex = 0; return s.replace(r.motif, (m) => r.par(m)); };
  const site = liste.filter((e) => e.zone === "site");
  if (site.length) {
    const t = loadCustomTheme(projectId), pages = new Set(site.map((e) => e.id));
    if (t) {
      let n = 0;
      const parle = (h: string | undefined, nom?: string) => !!nom && !!h && h.toLowerCase().includes(nom.toLowerCase());
      const touchees = allSections(t).filter((x) => x.s.html && (!x.page || pages.has(x.page.key)) && propagateTo(x.s.html, change) !== x.s.html);
      // Un prix : seulement les parties qui parlent de ce produit, quand il y en a ; jamais une partie qui parle aussi
      // d'un autre produit au même prix (on ne saurait pas lequel changer).
      const visees = r.nom && touchees.some((x) => parle(x.s.html, r.nom)) ? touchees.filter((x) => parle(x.s.html, r.nom)) : touchees;
      for (const x of visees) {
        if (r.jumeaux?.some((j) => parle(x.s.html, j))) continue;
        const h = propagateTo(x.s.html ?? "", change);
        if (h !== x.s.html) { x.s.html = h; n++; }
      }
      // L'ancienne version reste dans l'historique du site : on peut revenir en arrière.
      if (n) saveCustomTheme(projectId, t);
      const reste = new Map(ouEstLAncien(projectId, c).filter((e) => e.zone === "site").map((e) => [e.cle, e]));
      for (const e of site) {
        if (!reste.has(e.cle)) corriges.push(e.titre);
        else if (r.nom && visees.length && !r.jumeaux?.length) corriges.push(e.titre);
        else rates.push({ titre: e.titre, raison: L("un autre produit au même prix y figure : demandez à SINA de changer le bon.", "another product at the same price is there: ask SINA to change the right one.") });
      }
    }
  }
  for (const e of liste.filter((x) => x.zone !== "site")) {
    try {
      if (e.zone === "publications") {
        const row = one<{ title: string; caption: string; hashtags: string }>("SELECT title, caption, hashtags FROM posts WHERE id = ? AND project_id = ?", e.id, projectId);
        if (row) await corrigerPublication(p, e.id, { title: change(row.title), caption: change(row.caption) });
      } else if (e.zone === "blog") {
        const a = one<{ title: string; excerpt: string; body_html: string; meta_title: string; meta_description: string }>("SELECT title, excerpt, body_html, meta_title, meta_description FROM blog_articles WHERE id = ? AND project_id = ?", e.id, projectId);
        if (a) run("UPDATE blog_articles SET title=?, excerpt=?, body_html=?, meta_title=?, meta_description=?, updated_at=? WHERE id=? AND project_id=? AND status IN ('draft','ready') AND deleted_at IS NULL", change(a.title), change(a.excerpt), sanitizeBlogHtml(propagateTo(a.body_html, change)), change(a.meta_title), change(a.meta_description), now(), e.id, projectId);
      } else if (e.zone === "publicites") {
        const d = latestDoc(projectId, e.id);
        if (d) {
          const doc = JSON.parse(JSON.stringify(d.doc)) as typeof d.doc;
          for (const l of doc.layers as { text?: unknown }[]) if (typeof l.text === "string") l.text = change(l.text);
          doc.meta = { ...doc.meta, source: "user" };
          const v = await saveAndRender(projectId, userId, e.id, doc, L("Ancienne information corrigée", "Old information fixed"), { expectedVersion: d.version.version } as never);
          suivreLaPublication(projectId, e.id, d.version.renderedAssetId, v.renderedAssetId);
        }
      }
      corriges.push(e.titre);
    } catch (err) { rates.push({ titre: e.titre, raison: (err as Error).message }); }
  }
  return { corriges, rates, restants: ouEstLAncien(projectId, c) };
}
/** Le visuel d'une publication à venir a été refait : elle montre le nouveau, et attend de nouveau son accord. */
function suivreLaPublication(projectId: string, cle: string, avant?: string | null, apres?: string | null) {
  if (!cle.startsWith("post:") || !avant || !apres) return;
  for (const r of all<{ id: string; media: string }>("SELECT id, media FROM posts WHERE project_id = ? AND media LIKE ? AND status NOT IN ('published','publishing','uncertain')", projectId, `%${avant}%`))
    run("UPDATE posts SET media = ?, status = CASE WHEN status IN ('approved','scheduled') THEN 'review' ELSE status END, updated_at = ? WHERE id = ?", JSON.stringify((json<string[]>(r.media, []) ?? []).map((m) => (m === avant ? apres : m))), now(), r.id);
}
async function corrigerPublication(p: ReturnType<typeof loadProject>, postId: string, fields: { title: string; caption: string }) {
  const { editPostV2 } = await import("./social-v2/engine");
  editPostV2(p, postId, fields);
}
