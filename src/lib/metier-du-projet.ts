/** Les onglets propres au métier d'un projet, avec ce qu'il a déjà saisi (lecture de la base ; la règle est dans metier-contenus). */
import { one } from "./db";
import { tradeText } from "./brain/trade";
import { contenusDuMetier, type ContenusDuMetier } from "./metier-contenus";
import type { Project } from "./projects";

const a = (table: string, pid: string) => !!one("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?", table) && !!one(`SELECT 1 FROM ${table} WHERE project_id=? AND status!='archived' LIMIT 1`, pid);
export function contenusDuProjet(p: Pick<Project, "id" | "business" | "product" | "services">, direction: string | null): ContenusDuMetier {
  return contenusDuMetier({ business: p.business, texte: tradeText(p as never), direction, deja: { biens: a("biens", p.id), carte: a("carte_items", p.id), realisations: a("realisations", p.id) } });
}
