/** Les demandes prêtes d'un projet : ses noms, son métier, où il en est ; plus ce qu'il a enregistré lui-même. Lecture seule, sans IA. */
import { avisInterdits } from "./suivi/avis-interdits";
import type { User } from "./auth";
import { all } from "./db";
import { demandesPour, GROUPES, nomDuGroupe, type Demande, type GroupeDeDemandes } from "./demandes-pretes";
import { L, uiLang } from "./i18n-server";
import { contenusDuProjet } from "./metier-du-projet";
import { listProducts } from "./products/catalog";
import { contactModesOf } from "./project-types";
import { currentTheme, type Project } from "./projects";
import { promptVars } from "./prompt-vars";
import { fillPrompt, libraryPrompts } from "./prompts-library";
import { spaceVisible } from "./studio-nav";
import { journeyOfProject, marquePrete } from "./syna-agent/construction";
import { loadCustomTheme } from "./syna-agent/custom-theme/theme";

export type DemandeAffichee = Omit<Demande, "groupe"> & { groupe: GroupeDeDemandes | "mes"; mienne?: boolean };

/** Son produit ou sa prestation principale : le premier de son catalogue ou de sa liste, sinon le produit décrit au départ. */
const vedetteDe = (p: Project): string => p.business === "services"
  ? (p.services.services.find((x) => x.name.trim())?.name ?? "")
  : (listProducts(p.id).find((x) => x.data.title.trim())?.data.title ?? p.product.name ?? "");

export function demandesDuProjet(user: Pick<User, "id">, p: Project): { demandes: DemandeAffichee[]; groupes: { id: string; nom: string }[]; favorites: string[] } {
  const lang = uiLang(), theme = currentTheme(p.id), direction = theme?.spec.direction ?? null, contenus = contenusDuProjet(p, direction);
  const j = journeyOfProject(p.id);
  const siennes = demandesPour({
    business: p.business, marque: p.brand?.name || p.name, vedette: vedetteDe(p), ...contenus,
    agenda: spaceVisible("rendez-vous", { business: p.business, direction, contactModes: contactModesOf(p.services), contenus }),
    marquePrete: marquePrete(p.id, j), sitePret: !!loadCustomTheme(p.id) || !!theme,
  }, lang).filter((d) => d.id !== "demander-un-avis" || !avisInterdits(p.id));
  const favorites = all<{ prompt_id: string }>("SELECT prompt_id FROM prompt_favorites WHERE user_id = ?", user.id).map((r) => r.prompt_id);
  // Ce qu'il a enregistré, et ses favorites de l'ancienne bibliothèque : rien de ce qu'il a gardé ne disparaît.
  const miennes: DemandeAffichee[] = all<{ id: string; title: string; body: string; target: string }>("SELECT id,title,body,target FROM user_prompts WHERE user_id = ? ORDER BY updated_at DESC", user.id)
    .map((r) => ({ id: `u:${r.id}`, groupe: "mes" as const, titre: r.title, texte: r.body, onglet: ONGLET[r.target] ?? "pilote", attend: null, mienne: true }));
  const aimees = new Set(favorites.filter((f) => !siennes.some((d) => d.id === f) && !f.startsWith("u:")));
  const vars = aimees.size ? promptVars(p) : {};
  const anciennes: DemandeAffichee[] = !aimees.size ? [] : libraryPrompts(lang).filter((x) => aimees.has(x.id)).map((x) => ({ id: x.id, groupe: "mes" as const, titre: x.title, texte: fillPrompt(x.body, vars), onglet: ONGLET[x.target] ?? "pilote", attend: null }));
  const demandes = [...miennes, ...anciennes, ...siennes];
  return {
    // Une favorite supprimée, ou d'un autre métier que celui-ci, ne compte pas : « Mes favorites » ouvrait une page vide.
    demandes, favorites: favorites.filter((f) => demandes.some((d) => d.id === f)),
    groupes: [...(miennes.length || anciennes.length ? [{ id: "mes", nom: L("Mes demandes", "My requests") }] : []), ...GROUPES.filter((g) => siennes.some((d) => d.groupe === g.id)).map((g) => ({ id: g.id, nom: nomDuGroupe(g.id, p.business, lang) }))],
  };
}
/** Les anciennes demandes enregistrées disent leur destination avec les mots de l'ancienne bibliothèque. */
const ONGLET: Record<string, Demande["onglet"]> = { pilote: "pilote", gestion: "gestion", produit: "produit", catalogue: "catalogue", marque: "marque", boutique: "boutique", images: "images", atelier: "atelier", videos: "videos", social: "publications", publications: "publications", publicites: "publicites", calendrier: "calendrier", blog: "blog", biens: "biens", carte: "carte", realisations: "realisations", "rendez-vous": "rendez-vous" };
