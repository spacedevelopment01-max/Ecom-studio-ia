/**
 * État du thème sur mesure du projet, pour l'onglet Boutique (aperçu en grand et désignation d'un élément) :
 * version, pages, choix du client. Lecture seule, permise pendant la construction avec SINA. null : aucun thème.
 */
import { ownedProject, requireUser } from "@/lib/auth";
import { handle } from "@/lib/http";
import type { Ctx } from "@/lib/route-helpers";
import { sectionHtml, type CustomTheme } from "@/lib/syna-agent/custom-theme/theme";
import { siteDuClient } from "@/lib/syna-agent/custom-theme/site-du-client";
import { productPhotosStamp } from "@/lib/syna-agent/custom-theme/render";

export const runtime = "nodejs";

/** Où le site montre chaque contenu du métier (nom de la page), null quand aucune de ses parties ne le montre. */
const MARQUES = { biens: /\sdata-tn-biens?[\s=>]/, carte: /\sdata-tn-carte[\s=>]/, realisations: /\sdata-tn-realisations[\s=>]|class="tn tn-avant-apres[\s"]/ };
function montre(t: CustomTheme): Record<keyof typeof MARQUES, string | null> {
  const page = (rx: RegExp) => { const p = t.pages.find((x) => x.sections.some((s) => { try { return rx.test(sectionHtml(s)); } catch { return false; } })); return p ? p.label : null; };
  return { biens: page(MARQUES.biens), carte: page(MARQUES.carte), realisations: page(MARQUES.realisations) };
}

export const GET = handle(async (_req: Request, ctx: Ctx) => {
  const user = await requireUser();
  const { id } = await ctx.params;
  ownedProject(user, id);
  const t = siteDuClient(id);
  return Response.json(t ? { rev: t.rev, family: t.family, style: t.style, chosen: !!t.chosen, pages: t.pages.map((p) => ({ key: p.key, label: p.label, ...(p.product ? { produit: true } : {}) })), sampleTexts: t.pages.some((p) => p.sections.some((s) => !s.clientTexts)), photos: productPhotosStamp(id), montre: montre(t) } : null, { headers: { "Cache-Control": "private, no-store" } });
});
