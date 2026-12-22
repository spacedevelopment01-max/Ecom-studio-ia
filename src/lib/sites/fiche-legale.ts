/** La fiche de l'entreprise telle que les textes obligatoires la lisent : réglages du projet, complétés par l'espace Gestion. */
import { all, json } from "../db";
import { loadProject } from "../projects";
import { listProducts } from "../products/catalog";
import { companyOf } from "../syna-agent/activity";
import type { ThemeSpec } from "../theme/spec";
import { resiliationUrl, vendUnAbonnement } from "./resiliation";
import { avecTextesLegaux, phraseDuFormulaire, type ContexteLegal } from "./textes-legaux";
import { retractationUrl } from "./retractation";

export function ficheLegale(projectId: string): ContexteLegal {
  const p = loadProject(projectId), c = companyOf(projectId), services = p.business === "services";
  // Gestion garde la même entreprise pour ses factures : ce qui n'est écrit que là-bas sert ici aussi, jamais demandé deux fois.
  const g = (() => { try { return json<Record<string, string>>(all<{ valeur: string }>("SELECT valeur FROM gestion_fiches WHERE project_id=? AND groupe='entreprise' AND id=?", projectId, projectId)[0]?.valeur ?? "{}", {}); } catch { return {}; } })();
  const alcool = !services && (() => { try { return listProducts(projectId).some((x) => x.status !== "archived" && /\b(vins?|bi[èe]res?|whisky|rhum|gin|champagne|cr[ée]mant|liqueurs?|spiritueux|vodka|cidre|cognac|armagnac)\b/i.test([x.data.title, ...x.data.categories].join(" ")) && !/sans alcool|vinaigre|verre|bouchon/i.test(x.data.title)); } catch { return false; } })();
  return { ...c, legalName: c.legalName || g.nom, address: c.address || g.adresse || (services ? p.services?.address : null), email: c.email || g.email || (services ? p.services?.email : null), phone: c.phone || g.telephone || p.services?.phone, siret: c.siret || g.siret, forme: c.forme || g.forme, tva: c.tva || g.tva, services, alcool, retractation: services ? null : retractationUrl(projectId) };
}
export function avecTextesDuProjet(projectId: string, spec: ThemeSpec): ThemeSpec {
  try {
    const c = ficheLegale(projectId), out = avecTextesLegaux(spec, c), sina = Object.values(spec.customSections ?? {}).some((x) => x.liquid.includes("data-tn-retractation"));
    // Un site monté par SINA porte déjà ces liens et ces phrases dans ses propres sections.
    if (sina || Object.values(spec.customSections ?? {}).some((x) => x.liquid.includes('class="tn '))) return out;
    return { ...out, settings: { ...out.settings, ...(c.services ? {} : { withdrawal_url: retractationUrl(projectId), ...(vendUnAbonnement(projectId) ? { cancel_url: resiliationUrl(projectId) } : {}) }), ...(c.email?.trim() && spec.language !== "en" ? { form_notice: phraseDuFormulaire(c, spec.store?.shopName).replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">") } : {}) } };
  } catch { return spec; }
}
