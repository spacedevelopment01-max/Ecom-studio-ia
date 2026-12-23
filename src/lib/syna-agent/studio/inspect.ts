import { z } from "zod";
import { all, one, readSnapshot } from "../../db";
import { loadCustomTheme, allSections } from "../custom-theme/theme";
import { activeStrategy } from "../../marketing-strategy";
import { strategyVisibilitySql } from "../../marketing-strategy/visibility";
import { L } from "../../i18n-server";
import { listProducts } from "../../products/catalog";
import { latestDoc } from "../../ad-doc/store";
import { latestVideo } from "../../video-v2/store";
import { visitesDe } from "../../sites/visites";
import { socialStats } from "../../social-v2/analytics";
import { demandesRecues, mesuresDuProjet, type Mesure } from "../../suivi/mesures";
import { chiffres as gestion } from "../../gestion/store";
import { rdvOverview } from "../../rendez-vous";
import { debutDuJour } from "../rendez-vous";
import { projectAccounts } from "../../social-v2/engine";
import { AUTO_PUBLISH_AVAILABLE } from "../calendar";
import { stepReady } from "../journey";
import { planAllowsAds } from "../../plan-entitlements";
import { projectPlan } from "../../project-billing";
import { refusVerrou } from "../verrous";
import type { AgentTool } from "../types";
import { key, scoped, requireThat } from "./core";
import { videoDetail } from "./creative";

const inspect = z
  .object({
    area: z.enum(["overview", "products", "services", "articles", "visual", "site", "video", "campaigns", "accounts"]),
    id: key.optional(),
    offset: z.number().int().min(0).max(1000000).optional(),
  })
  .strict();
const inspectTool: AgentTool<z.infer<typeof inspect>> = {
  name: "studio.inspect",
  module: "projet",
  kind: "read",
  needsProject: true,
  args: inspect,
  description:
    "Vue du projet et de ses droits, angle actif, prestations, articles, campagnes, comptes. Pour video et visual, id = docKey, offset = premier plan (6) ou calque (10). products pagine 18 produits, id pour détail. Pour articles, id retourne un extrait de 3000 caractères à partir de offset.",
  run: (ctx, e) =>
    readSnapshot(() => {
      const p = scoped(ctx),
        start = e.offset ?? 0;
      function data() {
        switch (e.area) {
          case "overview": {
            const angle = activeStrategy(p.id);
            return {
              project: p.name,
              business: p.business,
              brand: p.brand
                ? {
                    name: p.brand.name,
                    tagline: p.brand.tagline,
                    audience: p.brand.audience,
                    positioning: p.brand.positioning,
                    voice: p.brand.tone?.voice,
                    validated: p.brand.validated,
                  }
                : null,
              strategy: angle
                ? {
                    id: angle.id,
                    angleId: angle.angleId,
                    version: angle.version,
                    title: angle.angle.title,
                    promise: angle.angle.promise,
                    audience: angle.angle.audience,
                    proofs: angle.angle.proofs,
                  }
                : null,
              locked: ["identity.choose", "brand.save", "angles.choose", "site.dessiner", "posts.edit"].filter((name) =>
                refusVerrou(ctx.conversationId, name),
              ),
              journeyStepsAvailable: [9, 10, 11, 12, 13].filter((n) => stepReady(n)),
              adsPlan: planAllowsAds(projectPlan(p.id)),
              autoPublish: AUTO_PUBLISH_AVAILABLE,
              readWith: [
                "catalogue.list",
                "studio.inspect (site)",
                "custom.section",
                "videos.list",
                "ads.list",
                "posts.list",
                "calendar.read",
                "files.list",
                "files.folders",
                "project.impact",
                "project.history",
              ],
            };
          }
          case "products": {
            const products = listProducts(p.id);
            if (!e.id)
              return {
                count: products.length,
                products: products
                  .slice(start, start + 18)
                  .map((x) => ({
                    productId: x.id,
                    title: x.data.title,
                    currency: x.data.currency,
                    price: x.data.price == null ? null : x.data.price / 100,
                    version: x.version,
                    variants: x.variants.length,
                  })),
              };
            const r = products.find((x) => x.id === e.id);
            requireThat(r);
            return {
              productId: r.id,
              title: r.data.title,
              seo: r.data.seo,
              descriptionHtml: r.data.description_html.slice(start, start + 3200),
              length: r.data.description_html.length,
            };
          }
          case "visual": {
            const doc = e.id && latestDoc(p.id, e.id);
            requireThat(doc);
            return {
              docKey: e.id,
              version: doc.version.version,
              layers: doc.doc.layers
                .slice(start, start + 10)
                .map((l) => ({
                  id: l.id,
                  kind: l.kind,
                  locked: l.locked,
                  visible: l.visible,
                  role: l.role,
                  ...("text" in l ? { text: l.text, color: l.color } : {}),
                  ...("assetId" in l ? { assetId: l.assetId } : {}),
                })),
            };
          }
          case "services":
            return p.services.services
              .slice(start, start + 4)
              .map((s) => ({
                serviceId: s.key,
                name: s.name,
                description: s.description,
                duration: s.duration,
                price: s.price,
              }));
          case "accounts":
            return {
              autoPublish: AUTO_PUBLISH_AVAILABLE,
              accounts: projectAccounts(p).filter((a) =>
                one("SELECT 1 FROM project_connections WHERE project_id=? AND connection_id=?", p.id, a.id),
              ),
            };
          case "site": {
            const theme = loadCustomTheme(p.id);
            if (!theme) return null;
            const sections = allSections(theme);
            return {
              version: theme.rev,
              count: sections.length,
              sections: sections
                .slice(start, start + 20)
                .map(({ place, s, page }) => ({
                  page: page?.label ?? place,
                  key: page?.key,
                  uid: s.uid,
                  section: s.id,
                  clientTexts: !!s.clientTexts,
                })),
            };
          }
          case "video": {
            const v = e.id && latestVideo(p.id, e.id);
            requireThat(v);
            return { docKey: e.id, version: v.version.version, ...videoDetail(v.doc, start) };
          }
          case "articles": {
            const visible = strategyVisibilitySql(p.id, "seo", "blog_articles.id");
            if (e.id) {
              const a = one(
                `SELECT id AS articleId,title,excerpt,meta_title AS metaTitle,meta_description AS metaDescription,status,substr(body_html,?,3000) AS bodyHtml,length(body_html) AS length FROM blog_articles WHERE project_id=? AND id=? AND deleted_at IS NULL AND ${visible}`,
                start + 1,
                p.id,
                e.id,
              );
              requireThat(a);
              return a;
            }
            return all(
              `SELECT id AS articleId,title,status FROM blog_articles WHERE project_id=? AND deleted_at IS NULL AND ${visible} ORDER BY updated_at DESC,id LIMIT 12 OFFSET ?`,
              p.id,
              start,
            );
          }
          case "campaigns":
            return all(
              `SELECT id AS campaignId,name,objective,networks,status FROM campaigns WHERE project_id=? AND ${strategyVisibilitySql(p.id, "campaign", "campaigns.id")} ORDER BY updated_at DESC,id LIMIT 10 OFFSET ?`,
              p.id,
              start,
            );
        }
      }
      return { ok: true, summary: L("Projet relu, sans modification.", "Project checked. Nothing changed."), data: data() };
    }),
};
const range = z.object({ from: z.iso.date(), to: z.iso.date() }).strict();
const performance: AgentTool<z.infer<typeof range>> = {
  name: "studio.performance",
  module: "suivi",
  kind: "read",
  needsProject: true,
  args: range,
  description:
    "Ventes, demandes, visites, encaissements, rendez-vous de la période et de la période d'avant, chacun avec sa source ; mesures des réseaux déjà importées, toutes dates. null : indisponible.",
  run: async (ctx, { from, to }) => {
    const p = scoped(ctx);
    requireThat(to >= from, L("Vérifie les dates de la période.", "Check the dates."));
    const base = readSnapshot(() => {
      const live =
        one("SELECT 1 FROM sqlite_master WHERE type='table' AND name='site_publications'") &&
        one("SELECT 1 FROM site_publications WHERE project_id=? LIMIT 1", p.id);
      const visits = live ? visitesDe(p.id, from, to) : null;
      const social = socialStats(p.id, p.userId);
      return {
        hostedSite: visits
          ? {
              views: visits.vues,
              topPages: visits.pages,
              requests: demandesRecues(p.id, Date.parse(from), Date.parse(to) + 86400000),
            }
          : null,
        socialAllTime: {
          counts: social.counts,
          platforms: social.byPlatform.map(({ platform, label, metrics }) => ({
            platform,
            label,
            metrics: Object.fromEntries(Object.entries(metrics).map(([k, m]) => [k, m.value])),
          })),
        },
      };
    });
    // La même période, juste avant : un chiffre seul ne dit rien.
    const jours = Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000) + 1,
      decale = (ymd: string, n: number) => new Date(Date.parse(ymd) + n * 86_400_000).toISOString().slice(0, 10);
    const avant = { from: decale(from, -jours), to: decale(from, -1) };
    const [ici, la] = await Promise.all([chiffresDe(p, from, to), chiffresDe(p, avant.from, avant.to)]);
    return {
      ok: true,
      summary: L(
        "Chiffres de la période, comparés à la même durée juste avant. Une mesure absente reste inconnue.",
        "Figures for the period, compared with the same length just before. Missing values are unknown.",
      ),
      data: {
        from,
        to,
        chiffres: ici.map((m) => ({ quoi: m.libelle, valeur: m.valeur, avant: la.find((x) => x.cle === m.cle)?.valeur ?? null, ...(m.texte ? { detail: m.texte } : {}), ...(m.source ? { source: m.source } : {}), ...(m.raison ? { raison: m.raison } : {}) })),
        avant,
        ...base,
      },
      hint: "Dis-lui d'abord ce que ça veut dire et ce que tu ferais, puis un ou deux chiffres, avec leur source. Un petit nombre ne fait pas une tendance : dis-le. Ce qui n'est pas mesuré se dit, avec la raison, et ne s'estime pas.",
    };
  },
};

/** Les mesures communes (suivi), les encaissements notés dans Gestion et les rendez-vous pris : la vie d'une boutique comme d'un service. */
async function chiffresDe(p: ReturnType<typeof scoped>, du: string, au: string): Promise<Mesure[]> {
  const tz = p.settings.timezone || "Europe/Paris", fin = new Date(Date.parse(au) + 86_400_000).toISOString().slice(0, 10);
  const m = await mesuresDuProjet({ id: p.id, userId: p.userId }, du, au, debutDuJour(du, tz), debutDuJour(fin, tz));
  const docs = gestion(p.id).documents.map((d) => d.valeur).filter((d) => d.numero);
  if (docs.length) {
    const regles = docs.flatMap((d) => d.paiements).filter((x) => !x.annule && x.date >= du && x.date <= au);
    m.push({ cle: "encaisse", libelle: L("encaissé (factures suivies dans Gestion)", "collected (invoices in Management)"), valeur: regles.reduce((s, x) => s + x.montant, 0) / 100, source: L("onglet Gestion", "Management tab") });
    m.push({ cle: "devis", libelle: L("devis émis", "quotes issued"), valeur: docs.filter((d) => d.type === "devis" && d.date >= du && d.date <= au).length, source: L("onglet Gestion", "Management tab") });
  }
  try {
    const r = rdvOverview(p.id, du, au);
    if (r.kind && r.mode === "live") m.push({ cle: "rendez-vous", libelle: L("rendez-vous sur la période", "bookings in the period"), valeur: r.bookings.filter((b) => b.status === "confirmed").length, source: L("onglet Rendez-vous", "Bookings tab") });
  } catch { /* pas de prise de rendez-vous */ }
  return m;
}
export const studioReads = [inspectTool, performance];
