/**
 * Les corrections de « partout » (../partout.ts) comme les autres modifications groupées : relues avant, contrôlées après,
 * annulables. Elles vont là où les retouches ordinaires de SINA s'arrêtent (publication déjà validée ou prévue, article en
 * ligne, toutes les sections du site), parce que le client voit chaque phrase, avant et après, sur la carte qu'il accepte.
 */
import { all, now, one, run } from "../../db";
import { L } from "../../i18n-server";
import { sanitizeBlogHtml } from "../../engine/blog";
import { currentTheme, saveThemeVersion, type Project } from "../../projects";
import { validateSpec } from "../../theme/ops";
import { approvalValid, type PostRowV2 } from "../../social-v2/approval";
import { approve, editPostV2 } from "../../social-v2/engine";
import { annoncesLibres } from "../../campaigns/reunir";
import { strategyContentVisible } from "../../marketing-strategy/visibility";
import { allSections, loadCustomTheme, sectionHtml } from "../custom-theme/theme";
import { saved } from "../custom-theme/tools";
import { textesDeCampagne, appliquerHtml, ecrireReglage, reglageDuTheme, reglagesDuTheme, regleDuFait, type EditDePartout, type Extrait } from "../partout";
import type { ToolContext } from "../types";
import { networkLabel } from "../calendar";
import { change, hash, requireThat, type Restore, type Target } from "./core";

type Post = PostRowV2 & { lock_token: string | null; remote_id: string | null; publish_job_id: string | null; updated_at: number };
const OUVERTES = ["draft", "planned", "review", "approved", "scheduled", "paused", "failed"];
const lignes = (xs: Extrait[]) => [...new Map(xs.map((x) => [x.avant, x])).values()].map((x) => `${x.avant} → ${x.apres}`).join("\n");
/** Ce qui change entre deux textes, avec quelques mots autour : la carte montre la phrase, jamais tout l'article. */
function entreDeux(a: string, b: string): string {
  const net = (x: string) => x.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim(), x = net(a), y = net(b);
  let i = 0, j = 0;
  while (i < Math.min(x.length, y.length) && x[i] === y[i]) i++;
  while (j < Math.min(x.length, y.length) - i && x[x.length - 1 - j] === y[y.length - 1 - j]) j++;
  const de = Math.max(0, x.lastIndexOf(" ", Math.max(0, i - 40))), coupe = (t: string) => `${de ? "…" : ""}${t.slice(de, Math.min(t.length, t.length - j + 40)).trim()}${j > 40 ? "…" : ""}`;
  return `${coupe(x)} → ${coupe(y)}`;
}
const differences = <T extends Record<string, unknown>>(a: T, b: T) => Object.keys(a).filter((k) => hash(a[k]) !== hash(b[k])).map((k) => entreDeux(String(a[k] ?? ""), String(b[k] ?? ""))).join("\n");

export function partoutTarget(ctx: ToolContext, p: Project, e: EditDePartout, restore?: Restore): Target {
  switch (e.kind) {
    case "texte_publication": {
      const lire = () => {
        const r = one<Post>("SELECT * FROM posts WHERE project_id=? AND id=?", p.id, e.postId);
        requireThat(r && r.engine === "v2" && OUVERTES.includes(r.status) && !r.lock_token && !r.remote_id && !r.publish_job_id && strategyContentVisible(p.id, "post", e.postId), L("Cette publication est déjà partie, ou elle est en train de partir.", "This post has already been sent, or is being sent."));
        return r;
      };
      const r = lire(), read = () => { const x = lire(); return { value: { title: x.title, caption: x.caption, hashtags: x.hashtags }, guard: x }; };
      const quand = r.scheduled_at ? L(` · prévue le ${new Date(r.scheduled_at).toLocaleDateString("fr-FR", { day: "numeric", month: "long" })}`, ` · planned for ${new Date(r.scheduled_at).toLocaleDateString("en-GB", { day: "numeric", month: "long" })}`) : "";
      return change({
        key: `post:${r.id}`, source: "posts.edit", module: "publications", label: `${r.title || networkLabel(r.network)}${quand}`, before: read().value, restore, read,
        next: () => ({ title: e.title ?? r.title, caption: e.caption ?? r.caption, hashtags: e.hashtags ?? r.hashtags }),
        describe: differences,
        write(v) {
          const x = lire(), validee = ["approved", "scheduled"].includes(x.status) && approvalValid(x);
          editPostV2(p, x.id, Object.fromEntries(Object.entries(v).filter(([k, val]) => val !== (x as unknown as Record<string, unknown>)[k])));
          // Elle était validée, et il vient d'accepter exactement ce texte : elle le reste. Si le contrôle du Studio y trouve à
          // redire, elle repasse « à valider », comme après toute autre retouche.
          if (validee && approve(p, [x.id], ctx.user.id).approved.length && x.status === "scheduled") run("UPDATE posts SET status='scheduled' WHERE id=? AND status='approved'", x.id);
        },
      });
    }
    case "texte_article": {
      const lire = () => {
        const a = one<{ title: string; excerpt: string; body_html: string; meta_title: string; meta_description: string; status: string; updated_at: number }>("SELECT title,excerpt,body_html,meta_title,meta_description,status,updated_at FROM blog_articles WHERE project_id=? AND id=? AND deleted_at IS NULL", p.id, e.articleId);
        requireThat(a && strategyContentVisible(p.id, "seo", e.articleId), L("Cet article n'est plus là.", "This article is no longer available."));
        return a;
      };
      const a = lire(), read = () => { const { status, updated_at, ...value } = lire(); return { value, guard: [status, updated_at] }; };
      return change({
        key: `article:${e.articleId}`, source: "blog.edit", module: "blog", label: a.title, before: read().value, restore, read,
        next: () => ({ title: e.title ?? a.title, excerpt: e.excerpt ?? a.excerpt, body_html: e.bodyHtml === undefined ? a.body_html : sanitizeBlogHtml(e.bodyHtml), meta_title: e.metaTitle ?? a.meta_title, meta_description: e.metaDescription ?? a.meta_description }),
        describe: differences,
        write(v) { run("UPDATE blog_articles SET title=?,excerpt=?,body_html=?,meta_title=?,meta_description=?,updated_at=? WHERE project_id=? AND id=? AND deleted_at IS NULL", v.title, v.excerpt, v.body_html, v.meta_title, v.meta_description, now(), p.id, e.articleId); },
      });
    }
    case "texte_campagne": {
      const lire = () => {
        const c = one<{ name: string; plan: string; status: string; updated_at: number }>("SELECT name,plan,status,updated_at FROM campaigns WHERE project_id=? AND id=?", p.id, e.campagneId);
        requireThat(c && strategyContentVisible(p.id, "campaign", e.campagneId), L("Cette campagne n'est plus là.", "This campaign is no longer available."));
        return c;
      };
      const c = lire(), read = () => { const x = lire(); return { value: textesDeCampagne(x.plan), guard: [x.status, x.updated_at] }; };
      return change<Record<string, string>>({
        key: `campagne:${e.campagneId}`, source: "campaign.edit", module: "publicités", label: c.name, before: read().value, restore, read,
        next: () => ({ ...textesDeCampagne(c.plan), ...e.textes }),
        describe: differences,
        write(v) {
          const plan = JSON.parse(lire().plan) as { ads?: Record<string, unknown>[] };
          for (const [k, texte] of Object.entries(v)) { const [i, champ] = k.split("."); if (plan.ads?.[Number(i)]) plan.ads[Number(i)][champ] = texte; }
          run("UPDATE campaigns SET plan=?,updated_at=? WHERE project_id=? AND id=?", JSON.stringify(plan), now(), p.id, e.campagneId);
        },
      });
    }
    case "texte_publicite": {
      const lire = () => { const x = annoncesLibres(p.id).find((y) => y.images.some((i) => i.id === e.annonce)); requireThat(x, L("Cette publicité n'est plus là.", "This ad is no longer available.")); return x; };
      const a = lire(), read = () => { const x = lire(); return { value: x.textes, guard: x.images.map((i) => i.id) }; };
      return change<Record<string, string>>({
        key: `publicite:${e.annonce}`, source: "ads.edit", module: "publicités", label: a.accroche || a.textes.headline, before: read().value, restore, read,
        next: () => ({ ...a.textes, ...e.textes }),
        describe: differences,
        // Le même texte part avec chacun de ses formats.
        write(v) { for (const i of lire().images) run("UPDATE assets SET meta=json_set(meta,'$.adV2.copy.primary',?,'$.adV2.copy.headline',?,'$.adV2.copy.description',?) WHERE project_id=? AND id=?", v.primary, v.headline, v.description, p.id, i.id); },
      });
    }
    case "texte_site": {
      const vues = () => { const t = loadCustomTheme(p.id); requireThat(t, L("Le site a changé.", "The site changed.")); return { t, liste: allSections(t).filter((x) => e.uids.includes(x.s.uid)) }; };
      const read = () => { const { t, liste } = vues(); requireThat(liste.length === e.uids.length, L("Une section du site n'existe plus.", "A site section no longer exists.")); return { value: Object.fromEntries(liste.map((x) => [x.s.uid, sectionHtml(x.s)])), guard: t.rev }; };
      const { liste } = vues(), regle = regleDuFait(p, e.fait), pages = [...new Set(liste.map((x) => x.page?.label ?? L("toutes les pages", "all pages")))];
      return change<Record<string, string>>({
        key: "site:textes", source: "custom.edit", module: "site", label: pages.join(", ").slice(0, 160), before: read().value, restore, read,
        next: () => Object.fromEntries(liste.map((x) => [x.s.uid, appliquerHtml(sectionHtml(x.s), regle).texte])),
        describe: (a, b) => (restore ? differences(a, b) : lignes(liste.flatMap((x) => appliquerHtml(sectionHtml(x.s), regle).extraits))),
        write(v) {
          const { t, liste: xs } = vues();
          for (const x of xs) x.s.html = v[x.s.uid];
          const r = saved(ctx, t, L("mis à jour partout", "updated everywhere"), { retouche: true });
          requireThat(r.ok, r.summary);
        },
      });
    }
    case "texte_theme": {
      const spec = () => { const t = currentTheme(p.id); requireThat(t && !t.spec.imported, L("Le site a changé.", "The site changed.")); return t; };
      const vus = restore ? Object.keys(restore.previous as Record<string, string>).map((chemin) => ({ chemin, nom: "", apres: "", extraits: [] as Extrait[] })) : reglagesDuTheme(spec().spec, regleDuFait(p, e.fait), new Set(e.ou)).filter((x) => x.avant !== x.apres);
      requireThat(vus.length, L("Le site est déjà à jour.", "The site is already up to date."));
      const read = () => { const t = spec(); return { value: Object.fromEntries(vus.map((x) => [x.chemin, reglageDuTheme(t.spec, x.chemin) ?? ""])), guard: t.version.id }; };
      return change<Record<string, string>>({
        key: "site:textes", source: "site.edit", module: "site", label: L("Textes du site", "Site texts"), before: read().value, restore, read,
        next: () => Object.fromEntries(vus.map((x) => [x.chemin, x.apres])),
        describe: (a, b) => (restore ? differences(a, b) : lignes(vus.flatMap((x) => x.extraits))),
        write(v) {
          const t = structuredClone(spec().spec);
          for (const [chemin, texte] of Object.entries(v)) ecrireReglage(t, chemin, texte);
          const soucis = validateSpec(t);
          requireThat(!soucis.length, soucis.join(" ; "));
          saveThemeVersion(p.id, t, L("Une information corrigée partout", "One detail corrected everywhere"), "user");
        },
      });
    }
  }
}

/** Les visuels en calques corrigés sont refaits tout de suite (sur place, sans IA) : le fichier dit la même chose que le texte. */
export async function refaireLesRendus(p: Project, userId: string, docKeys: string[]): Promise<{ faits: number; rates: number }> {
  const { latestDoc, saveAndRender } = await import("../../ad-doc/store");
  let faits = 0, rates = 0;
  for (const k of docKeys) {
    const cur = latestDoc(p.id, k);
    if (!cur) { rates++; continue; }
    try {
      const v = await saveAndRender(p.id, userId, k, { ...cur.doc, meta: { ...cur.doc.meta, source: "user" } }, L("Information corrigée partout", "Detail corrected everywhere"), { expectedVersion: cur.version.version });
      if (v.renderedAssetId && k.startsWith("post:")) remplacerLImage(p, k, cur.version.renderedAssetId, v.renderedAssetId);
      faits++;
    } catch { rates++; }
  }
  return { faits, rates };
}
/** L'image d'une publication est le rendu de son visuel : la publication montre le nouveau. */
function remplacerLImage(p: Project, docKey: string, ancien: string | null, neuf: string) {
  if (!ancien) return;
  // Même visuel, seul le texte accepté sur la carte a changé : il garde la validation de celui qu'il remplace.
  run("UPDATE assets SET status=COALESCE((SELECT status FROM assets WHERE id=?),status) WHERE id=? AND project_id=?", ancien, neuf, p.id);
  for (const r of all<{ id: string; media: string; status: string }>(`SELECT id,media,status FROM posts WHERE project_id=? AND status IN (${OUVERTES.map(() => "?").join(",")}) AND media LIKE ?`, p.id, ...OUVERTES, `%${ancien}%`)) {
    const media = (JSON.parse(r.media) as string[]).map((x) => (x === ancien ? neuf : x));
    const avant = one<PostRowV2>("SELECT * FROM posts WHERE id=?", r.id)!, validee = ["approved", "scheduled"].includes(avant.status) && approvalValid(avant);
    editPostV2(p, r.id, { media });
    if (validee && approve(p, [r.id], p.userId).approved.length && avant.status === "scheduled") run("UPDATE posts SET status='scheduled' WHERE id=? AND status='approved'", r.id);
  }
}
