/** La fiche de l'entreprise telle que les textes obligatoires la lisent : réglages du projet, complétés par l'espace Gestion. */
import { estAlcoolise } from "../products/alcool";
import { all, json } from "../db";
import { loadProject } from "../projects";
import { listProducts } from "../products/catalog";
import { adresseMontree, companyOf, videDuSite, type CompanyField } from "../syna-agent/activity";
import type { ThemeSpec } from "../theme/spec";
import { hebergeurDuSite } from "./hebergeur";
import { resiliationUrl, vendUnAbonnement } from "./resiliation";
import { avecPagesLegales } from "./pages-legales";
import { avecCoordonnees } from "./coordonnees-du-theme";
import { avecTextesLegaux, phraseDuFormulaire, type ContexteLegal } from "./textes-legaux";
import { retractationUrl } from "./retractation";

export function ficheLegale(projectId: string): ContexteLegal {
  const p = loadProject(projectId), c = companyOf(projectId), services = p.business === "services";
  // Gestion garde la même entreprise pour ses factures : ce qui n'est écrit que là-bas sert ici aussi, jamais demandé deux fois.
  const g = (() => { try { return json<Record<string, string>>(all<{ valeur: string }>("SELECT valeur FROM gestion_fiches WHERE project_id=? AND groupe='entreprise' AND id=?", projectId, projectId)[0]?.valeur ?? "{}", {}); } catch { return {}; } })();
  // Sauf ce qu'il a lui-même retiré de « Votre entreprise » : vidée, une case se remplissait aussitôt de ce que Gestion en disait.
  const vides = videDuSite(projectId), dit = (k: CompanyField, ...sinon: (string | null | undefined)[]) => c[k] || (vides.includes(k) ? null : sinon.find((x) => x?.trim()));
  const alcool = !services && vendDeLAlcool(projectId), sv = services ? p.services : null;
  return { ...c, hebergeur: hebergeurDuSite(projectId, c.hebergeur)?.texte, legalName: dit("legalName", g.nom), address: dit("address", g.adresse, sv?.address), email: dit("email", g.email, sv?.email), phone: dit("phone", g.telephone, p.services?.phone), siret: dit("siret", g.siret), forme: dit("forme", g.forme), tva: dit("tva", g.tva), mediateur: dit("mediateur", g.mediateur), services, alcool, retractation: services ? null : retractationUrl(projectId) };
}
const vendDeLAlcool = (projectId: string) => { try { return listProducts(projectId).some((p) => p.status === "active" && estAlcoolise(p.data)); } catch { return false; } };

export function avecTextesDuProjet(projectId: string, spec: ThemeSpec): ThemeSpec {
  try {
    const c = ficheLegale(projectId), sv = loadProject(projectId).services, lieu = adresseMontree({ address: c.address, addressDiscreet: companyOf(projectId).addressDiscreet }, c.services ? sv?.address : null);
    const out = avecPagesLegales(avecTextesLegaux(avecCoordonnees(spec, { phone: c.phone, email: c.email, address: lieu.adresse, hours: sv?.hours, area: sv?.area, addressDiscreet: lieu.discrete }), c), c), sina = Object.values(spec.customSections ?? {}).some((x) => x.liquid.includes("data-tn-retractation"));
    // Un site monté par SINA porte déjà ces liens et ces phrases dans ses propres sections.
    if (sina || Object.values(spec.customSections ?? {}).some((x) => x.liquid.includes('class="tn '))) return out;
    return { ...out, settings: { ...out.settings, ...(c.services ? {} : { withdrawal_url: retractationUrl(projectId), ...(vendDeLAlcool(projectId) ? { alcohol_notice: spec.language === "en" ? "The sale of alcohol to minors under 18 is prohibited. Alcohol abuse is dangerous for your health; drink in moderation." : "La vente d'alcool aux mineurs de moins de 18 ans est interdite. L'abus d'alcool est dangereux pour la santé, à consommer avec modération." } : {}), ...(vendUnAbonnement(projectId) ? { cancel_url: resiliationUrl(projectId) } : {}) }), ...(c.email?.trim() && spec.language !== "en" ? { form_notice: phraseDuFormulaire(c, spec.store?.shopName).replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">") } : {}) } };
  } catch { return spec; }
}
