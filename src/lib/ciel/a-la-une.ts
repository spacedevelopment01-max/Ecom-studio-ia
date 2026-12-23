/**
 * LA CONSTELLATION À LA UNE (23 décembre 2026) : chaque lundi, une seule, parmi celles que leurs propriétaires ont ouvertes aux
 * visites. La règle est fixe et la même pour tous : d'abord celles qui n'y sont jamais passées, puis celle qui attend depuis le plus
 * longtemps ; entre deux à égalité, un tirage que personne ne choisit (la semaine et le projet). Jamais deux semaines de suite la
 * même s'il y en a une autre. Un projet qui dort, ou qui n'a encore aucune étoile allumée, passe après les autres.
 *
 * Refermée en cours de semaine, elle quitte la une tout de suite et une autre prend sa place. Aucun projet ouvert : rien. Les
 * exemples du Studio ont leur propre place : ils ne prennent jamais celle d'un client.
 */
import { all, now, run, tx } from "../db";
import { L, runWithLang, userLang } from "../i18n-server";
import { notify } from "../projects";
import { sha256 } from "../secrets";
import { journeyOfProject } from "../syna-agent/construction";
import { aParis } from "./moments";

/** Le lundi de la semaine, à l'heure de Paris : « 2026-12-21 ». */
export function semaineDe(at: number): string {
  const { an, mois, jour, semaine } = aParis(at);
  return new Date(Date.UTC(an, mois - 1, jour - ((semaine + 6) % 7))).toISOString().slice(0, 10);
}
const allumees = (projectId: string) => { try { return Object.values(journeyOfProject(projectId)?.steps ?? {}).filter((s) => s.status === "done").length; } catch { return 0; } };

type Candidat = { id: string; user_id: string; status: string; une: string | null };
/** Le projet à la une cette semaine, choisi une seule fois ; `null` tant qu'aucun projet n'est ouvert. */
export function aLaUne(at = now()): { projectId: string; semaine: string } | null {
  const semaine = semaineDe(at), ouverts = () => all<Candidat>("SELECT p.id, p.user_id, p.status, (SELECT MAX(u.semaine) FROM ciel_une u WHERE u.project_id=p.id AND u.semaine<?) une FROM projects p WHERE p.ciel_ouvert=1 AND p.archived=0 AND p.hidden=0 AND p.ciel_exemple IS NULL", semaine);
  const enPlace = (l: Candidat[]) => all<{ project_id: string }>("SELECT project_id FROM ciel_une WHERE semaine=? ORDER BY at DESC, rowid DESC", semaine).find((u) => l.some((c) => c.id === u.project_id))?.project_id ?? null;
  const deja = enPlace(ouverts());
  if (deja) return { projectId: deja, semaine };
  return tx(() => {
    const l = ouverts(), ici = enPlace(l);
    if (ici) return { projectId: ici, semaine };
    if (!l.length) return null;
    const avant = new Date(Date.parse(`${semaine}T00:00:00Z`) - 7 * 86_400_000).toISOString().slice(0, 10), autres = l.filter((c) => c.une !== avant), tirage = (c: Candidat) => sha256(`une:${semaine}:${c.id}`);
    // Une constellation endormie, ou encore toute éteinte, ne prend la une que si personne d'autre ne le peut.
    const range = (autres.length ? autres : l).map((c) => ({ c, apres: c.status === "paused" || !allumees(c.id) ? 1 : 0 })).sort((a, b) => a.apres - b.apres || (a.c.une ?? "").localeCompare(b.c.une ?? "") || tirage(a.c).localeCompare(tirage(b.c)));
    const elu = range[0].c;
    run("INSERT OR IGNORE INTO ciel_une(semaine, project_id, at) VALUES(?,?,?)", semaine, elu.id, at);
    // Seul projet ouvert du ciel, il y reste semaine après semaine : il ne reçoit pas le même mot chaque lundi.
    if (elu.une !== avant) {
      const lang = userLang(elu.user_id);
      runWithLang({ ui: lang, content: lang }, () => notify(elu.user_id, elu.id, L("Ta constellation est à la une du ciel", "Your constellation is featured in the sky"), L("Toute la semaine, les autres clients du Studio la voient en premier et peuvent la visiter. Tu l'as ouverte aux visites : tu peux la refermer quand tu veux, sous ta constellation.", "All week, the other Studio customers see it first and can visit it. You opened it to visits: you can close it whenever you want, below your constellation."), "success", "pilote"));
    }
    return { projectId: elu.id, semaine };
  });
}
