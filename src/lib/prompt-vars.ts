/**
 * Variables d'un prompt de la bibliothèque, tirées du projet actif ({{marque}}, {{produit}}, {{cible}}, {{faits}}…).
 * Ce qui manque reste signalé entre crochets (« [cible à préciser] »), jamais inventé.
 */
import { all } from "./db";
import type { Project } from "./projects";
import { enListe, faitsConfirmes, lignesDesProduits, luDuProjet, nomDeLOffre } from "./faits-du-projet";
import { C } from "./i18n-server";

export function promptVars(p: Project): Record<string, string> {
  const svc = p.business === "services";
  // Entreprise de services : prestations (durée et tarif seulement s'ils sont saisis), zone et horaires avec les faits confirmés.
  const offer = svc ? [
    ...p.services.services.filter((x) => x.name.trim()).map((x) => `${x.name}${[x.duration, x.price].filter((v) => v?.trim()).length ? ` (${[x.duration, x.price].filter((v) => v?.trim()).join(" · ")})` : ""}`),
    ...(p.services.area ? [C(`Zone : ${p.services.area}`, `Area: ${p.services.area}`)] : []),
    ...(p.services.hours ? [C(`Horaires : ${p.services.hours}`, `Hours: ${p.services.hours}`)] : []),
  ] : lignesDesProduits(luDuProjet(p).produits.map((x) => ({ ...x, texte: "" }))).slice(0, 12);
  const connus = [...p.product.facts.filter((f) => f.status !== "unknown" && f.status !== "confirmed"), ...faitsConfirmes(p)];
  const facts = [...offer, ...connus.map((f) => C(`${f.label} : ${f.value}`, `${f.label}: ${f.value}`))].join(C(" ; ", "; "));
  const media = all<{ name: string; role: string }>("SELECT name, role FROM assets WHERE project_id = ? AND deleted_at IS NULL AND status != 'rejected' AND kind IN ('image','video') AND role IN ('original','cutout','packshot','scene','detail','video','lifestyle') ORDER BY created_at DESC LIMIT 8", p.id);
  return {
    produit: [nomDeLOffre(p) || (svc ? C("l'activité", "the business") : enListe(luDuProjet(p).produits.map((x) => x.nom), 6, ", ") || C("le produit", "the product")), p.product.summary].filter(Boolean).join(" — "),
    marque: p.brand ? `${p.brand.name}${p.brand.tagline ? C(` (« ${p.brand.tagline} »)`, ` ("${p.brand.tagline}")`) : ""}` : p.name,
    cible: p.brand?.audience || C("[cible à préciser]", "[target audience to specify]"),
    ton: p.brand?.tone.voice || C("[ton à préciser]", "[tone to specify]"),
    palette: p.brand ? Object.values(p.brand.palette).join(", ") : p.product.visual.colors.map((c) => c.hex).join(", ") || C("[palette à définir]", "[palette to define]"),
    faits: facts || C("[aucun fait confirmé pour l'instant]", "[no confirmed facts yet]"),
    medias: media.map((m) => `${m.name} (${m.role})`).join(", ") || C("[aucun média]", "[no media]"),
    lien: p.row.store_url || (svc ? C("[lien du site à préciser]", "[website link to specify]") : C("[lien de la boutique à préciser]", "[store link to specify]")),
    objectifs: C("[objectifs à préciser]", "[goals to specify]"),
  };
}

/** Variables restées sans valeur dans le projet (valeur entre crochets) : à compléter, avec l'endroit où le faire. */
export function missingVars(vars: Record<string, string>, body: string): string[] {
  const used = new Set([...body.matchAll(/\{\{(\w+)\}\}/g)].map((m) => m[1]));
  return Object.entries(vars).filter(([k, v]) => used.has(k) && /^\[.*\]$/.test(v.trim())).map(([k]) => k);
}
