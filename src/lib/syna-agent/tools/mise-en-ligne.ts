/**
 * METTRE SON SITE EN LIGNE DEPUIS LA CONVERSATION (22 décembre 2026). Le Studio héberge les sites des entreprises de services : SINA
 * voit ce qui manque avant de publier, le demande point par point, puis publie avec son accord ; elle dit ce que voit le public
 * aujourd'hui, revient à une version d'avant, retire le site. Les mêmes règles et les mêmes fonctions que la fenêtre de l'onglet
 * Site : rien de provisoire ne part, aucune mention légale ne manque. Aucune IA, aucune dépense.
 */
import { createHash } from "node:crypto";
import { z } from "zod";
import { L } from "../../i18n-server";
import { withContenus } from "../../contenus";
import { currentTheme, type Project } from "../../projects";
import { sitesDomain } from "../../sites/host-match";
import { mettreLeSiteEnLigne, siteEnLigneAJour } from "../../sites/a-jour";
import { bookingBlockers, contentBlockers, contentPagesWithReasons, publishBlockers, renderSite, restorePublication, unpublishSite } from "../../sites/publish";
import { adressePubliqueDuSite, livePublication, publications } from "../../sites/store";
import type { ThemeSpec } from "../../theme/spec";
import { avantLaMiseEnLigne, versionPreparee } from "../custom-theme/edition";
import { loadCustomTheme } from "../custom-theme/theme";
import type { AgentTool, ToolContext, ToolResult } from "../types";
import { project } from "./common";

const args = z.object({ action: z.enum(["voir", "publier", "revenir", "retirer"]).default("voir"), version: z.number().int().positive().max(100_000).optional() }).strict();
type Args = z.infer<typeof args>;
const ACTIONS = { voir: ["", ""], publier: ["Mettre ton site en ligne : tout le monde pourra le voir.", "Put your site online: everyone will be able to see it."], revenir: ["Remettre en ligne une version d'avant de ton site.", "Put an earlier version of your site back online."], retirer: ["Retirer ton site : plus personne ne pourra le voir. Rien n'est effacé, il se remet en ligne quand tu veux.", "Take your site offline: nobody will be able to see it. Nothing is deleted; you can put it back whenever you want."] } as const;

/** Ce qui empêche de publier, page par page : le site monté par SINA d'abord, puis les pages telles que le public les verrait. */
async function manques(p: Project): Promise<string[]> {
  const sien = loadCustomTheme(p.id);
  if (sien) {
    const m = avantLaMiseEnLigne(p.id).bloquants;
    // Retouché depuis la dernière préparation : la version publiée sera refaite à partir de lui, ses pages ne sont pas encore là.
    if (m.length || !versionPreparee(p.id)?.aJour) return m;
  }
  const cur = currentTheme(p.id);
  if (!cur) return [];
  const spec = withContenus(cur.spec as ThemeSpec, p.id);
  return [...bookingBlockers(p.id, spec), ...contentBlockers(spec), ...publishBlockers(await renderSite(spec, "https://verification.invalid"), contentPagesWithReasons(spec))];
}
const RESOUDRE = "Règle-les avec lui un par un, le plus simple d'abord : une information se demande en une question puis s'enregistre (activity.company pour l'entreprise, services.profile pour ses horaires et sa zone) et se pose partout ; un texte du site se corrige avec custom.edit ; une photo d'exemple se remplace par la sienne. N'invente jamais une information pour débloquer.";

async function etat(p: Project): Promise<ToolResult> {
  const ouvert = !!sitesDomain(), live = livePublication(p.id), f = siteEnLigneAJour(p.id), adresse = adressePubliqueDuSite(p.id), m = await manques(p);
  const versions = publications(p.id).filter((x) => !(x as { purged_at?: number | null }).purged_at).slice(0, 6).map((x) => ({ version: x.number, le: new Date(x.created_at).toISOString().slice(0, 10), enLigne: x.id === live?.id }));
  return {
    ok: true,
    summary: live
      ? f.aValider ? L(`Ton site d'avant est toujours en ligne${adresse ? ` : ${adresse}` : ""}. Le nouveau attend ton avis.`, `Your previous site is still online${adresse ? `: ${adresse}` : ""}. The new one is waiting for your approval.`)
      : f.aJour ? L(`Ton site est en ligne${adresse ? ` : ${adresse}` : ""}, à jour.`, `Your site is online${adresse ? `: ${adresse}` : ""}, up to date.`) : L(`Ton site est en ligne${adresse ? ` : ${adresse}` : ""}, mais le public ne voit pas encore tes derniers changements.`, `Your site is online${adresse ? `: ${adresse}` : ""}, but the public doesn't see your latest changes yet.`)
      : m.length ? L(`Ton site n'est pas encore en ligne : ${m.length} chose(s) (manque|manquent) avant.`, `Your site isn't online yet: ${m.length} thing(s) (is|are) missing first.`) : L("Ton site n'est pas encore en ligne, et rien ne manque.", "Your site isn't online yet, and nothing is missing."),
    data: { ...(ouvert ? {} : { adresseDesSites: "pas encore ouverte" }), ...(m.length ? { manque: m.slice(0, 40) } : {}), ...(versions.length ? { versions } : {}) },
    hint: [
      f.aValider ? "Demande-lui si son nouveau site lui va : à son oui, custom.choose, puis action:\"publier\". Ses visiteurs gardent l'ancien d'ici là." : m.length ? RESOUDRE : live && f.aJour ? "" : ouvert ? "Propose-lui de le publier maintenant ; il décide (action:\"publier\", une carte lui demande son accord)." : "",
      ouvert ? "" : "L'adresse publique des sites n'est pas encore ouverte dans ce Studio : dis-le simplement, son site est gardé et partira dès qu'elle l'est.",
    ].filter(Boolean).join(" "),
  };
}

const miseEnLigneTool: AgentTool<Args> = {
  name: "site.enligne", module: "site", kind: "write", needsProject: true, natif: true, sensitive: (a) => a.action !== "voir",
  description: "Le site d'une entreprise de services, hébergé par le Studio. voir : est-il en ligne, à jour, à quelle adresse, et tout ce qui manque avant de le publier. publier : le met en ligne, ou y met ses derniers changements. revenir : remet une version d'avant (version). retirer : plus personne ne le voit. Une boutique, elle, s'installe chez Shopify : custom.install.",
  args,
  confirmationState: (ctx, a) => { const p = project(ctx); return createHash("sha256").update(JSON.stringify([a, livePublication(p.id)?.id ?? null, loadCustomTheme(p.id)?.rev ?? null, currentTheme(p.id)?.version.id ?? null])).digest("hex"); },
  preview: (_ctx, a) => L(...(ACTIONS[a.action] as [string, string])),
  run: async (ctx: ToolContext, a) => {
    const p = project(ctx);
    if (p.business !== "services") return { ok: false, internal: true, summary: "Une boutique ne s'héberge pas dans le Studio : elle s'installe chez lui, dans Shopify ou une autre plateforme.", hint: "Prépare son fichier avec custom.install (ou export.site) et guide-le." };
    const sien = loadCustomTheme(p.id);
    if (!sien && !currentTheme(p.id)) return { ok: false, internal: true, summary: "Il n'a pas encore de site.", hint: "Son site se crée d'abord, avec lui." };
    if (a.action === "voir") return etat(p);
    if (!sitesDomain()) return { ok: false, summary: L("Ton site est prêt et gardé, mais l'adresse publique des sites n'est pas encore ouverte dans le Studio.", "Your site is ready and kept, but the Studio's public site address isn't open yet."), hint: "Dis-le simplement, sans détail technique : il partira dès que l'adresse est ouverte. Ne propose rien d'autre à sa place." };
    if (a.action === "retirer") {
      if (!livePublication(p.id)) return { ok: true, summary: L("Ton site n'est pas en ligne : il n'y a rien à retirer.", "Your site isn't online: there is nothing to take down.") };
      unpublishSite(p.id, ctx.user.id);
      return { ok: true, summary: L("Ton site n'est plus visible. Tout est gardé.", "Your site is no longer visible. Everything is kept."), changes: [{ module: "site", object: L("site", "site"), summary: L("retiré de la ligne", "taken offline"), verified: !livePublication(p.id) }] };
    }
    if (a.action === "revenir") {
      const l = publications(p.id), live = livePublication(p.id), voulue = a.version ? l.find((x) => x.number === a.version) : l.find((x) => x.id !== live?.id && x.number < (live?.number ?? Infinity));
      if (!voulue) return { ok: false, internal: true, summary: a.version ? `La version ${a.version} n'existe pas.` : "Il n'y a pas de version d'avant.", hint: "action:\"voir\" donne la liste des versions gardées." };
      restorePublication(p.id, voulue.id, ctx.user.id);
      return { ok: true, summary: L(`La version ${voulue.number} de ton site est de nouveau en ligne.`, `Version ${voulue.number} of your site is online again.`), changes: [{ module: "site", object: L("site", "site"), summary: L(`version ${voulue.number} remise en ligne`, `version ${voulue.number} put back online`), verified: livePublication(p.id)?.id === voulue.id }] };
    }
    // La version publiée est refaite à partir de ce qu'il voit aujourd'hui : son site, et les informations de son projet.
    const manque = await mettreLeSiteEnLigne(p.id, ctx.user.id);
    if (manque.length) return bloque(manque);
    const adresse = adressePubliqueDuSite(p.id), live = livePublication(p.id);
    return {
      ok: true, summary: L(`Ton site est en ligne${adresse ? ` : ${adresse}` : ""}.`, `Your site is online${adresse ? `: ${adresse}` : ""}.`), data: { adresse, version: live?.number },
      hint: "Donne-lui l'adresse et propose la première chose utile à en faire (l'ajouter à sa fiche Google et à ses réseaux). Ses demandes arriveront dans le Studio et par e-mail.",
      changes: [{ module: "site", object: L("site", "site"), summary: L("mis en ligne", "put online"), after: { adresse }, verified: !!live }],
    };
  },
};
const bloque = (l: string[]): ToolResult => ({ ok: false, summary: L(`Pas encore possible : ${l.length} chose(s) (manque|manquent) avant la mise en ligne. Rien n'a changé pour tes visiteurs.`, `Not possible yet: ${l.length} thing(s) (is|are) missing before going online. Nothing changed for your visitors.`), data: { manque: l.slice(0, 40) }, hint: RESOUDRE });

export const miseEnLigneTools: AgentTool[] = [miseEnLigneTool as AgentTool];
