/**
 * LA CONSTELLATION À LA UNE : une par semaine, choisie le lundi à l'heure de Paris parmi les projets que leurs propriétaires ont
 * ouverts, par une règle fixe et la même pour tous. Aucune IA.
 */
import { beforeEach, describe, expect, it } from "vitest";
import { account, project } from "./conversation209-fixtures";
import { all, run } from "@/lib/db";
import { aLaUne, semaineDe } from "@/lib/ciel/a-la-une";
import { cielCommun, cleDuProjet, ouvrirAuxVisites } from "@/lib/ciel/ciel-commun";
import { setStep, updateJourney } from "@/lib/syna-agent/journey";
import { threadFor } from "@/lib/syna-agent/thread";

process.env.STUDIO_SYNA_AGENT = "1";
const LUNDI = Date.parse("2026-12-21T09:00:00Z"), SEMAINE = 7 * 86_400_000;
const client = async (o: { ouvert?: boolean; eteinte?: boolean } = {}) => {
  const u = await account(), pid = project(u) as string;
  run("UPDATE projects SET brand_json=? WHERE id=?", JSON.stringify({ name: `Marque ${pid.slice(0, 4)}` }), pid);
  if (!o.eteinte) updateJourney(threadFor(u, pid), (j) => setStep(j, 1, "done"));
  if (o.ouvert !== false) ouvrirAuxVisites(u.id, pid, true);
  return { u, pid };
};
const mots = (pid: string) => all<{ title: string }>("SELECT title FROM notifications WHERE project_id=?", pid).length;

describe("à la une", () => {
  beforeEach(() => { run("DELETE FROM ciel_une"); run("UPDATE projects SET ciel_ouvert=0"); });

  it("la semaine commence le lundi à minuit, heure de Paris", () => {
    expect(semaineDe(Date.parse("2026-12-20T22:59:00Z"))).toBe("2026-12-14");
    expect(semaineDe(Date.parse("2026-12-20T23:01:00Z"))).toBe("2026-12-21");
    expect(semaineDe(Date.parse("2026-12-27T12:00:00Z"))).toBe("2026-12-21");
    // Pendant l'heure d'été, minuit à Paris est à 22 h en temps universel.
    expect(semaineDe(Date.parse("2027-07-04T22:30:00Z"))).toBe("2027-07-05");
  });

  it("aucun projet ouvert : rien du tout", async () => {
    const a = await client({ ouvert: false });
    expect(aLaUne(LUNDI)).toBeNull();
    expect(cielCommun(a.u.id, 0, LUNDI).une).toBeNull();
    expect(all("SELECT 1 FROM ciel_une")).toHaveLength(0);
  });

  it("une seule pour tout le monde et toute la semaine ; chacun passe une fois avant que quelqu'un repasse ; jamais deux semaines de suite", async () => {
    const trois = [await client(), await client(), await client()], elues: string[] = [];
    for (let s = 0; s < 7; s++) {
      const at = LUNDI + s * SEMAINE, e = aLaUne(at)!;
      expect(aLaUne(at + 3 * 86_400_000)).toEqual(e);
      for (const c of trois) expect(cielCommun(c.u.id, 0, at).une).toMatchObject({ cle: cleDuProjet(e.projectId), aMoi: c.pid === e.projectId ? c.pid : null });
      elues.push(e.projectId);
    }
    for (let i = 1; i < elues.length; i++) expect(elues[i]).not.toBe(elues[i - 1]);
    expect(new Set(elues.slice(0, 3)).size).toBe(3);
    expect(elues.slice(3, 6)).toEqual(elues.slice(0, 3));
  });

  it("son propriétaire est prévenu quand elle y arrive ; seule dans le ciel, elle y reste sans le même mot chaque lundi", async () => {
    const a = await client();
    expect(aLaUne(LUNDI)!.projectId).toBe(a.pid);
    aLaUne(LUNDI + 1000);
    expect(mots(a.pid)).toBe(1);
    expect(aLaUne(LUNDI + SEMAINE)!.projectId).toBe(a.pid);
    expect(mots(a.pid)).toBe(1);
    const b = await client();
    expect(aLaUne(LUNDI + 2 * SEMAINE)!.projectId).toBe(b.pid);
    expect(aLaUne(LUNDI + 3 * SEMAINE)!.projectId).toBe(a.pid);
    expect(mots(a.pid)).toBe(2);
  });

  it("refermée en cours de semaine, elle quitte la une tout de suite et une autre la remplace ; sans autre, plus rien", async () => {
    const a = await client(), b = await client(), premiere = aLaUne(LUNDI)!.projectId, [elle, autre] = premiere === a.pid ? [a, b] : [b, a];
    ouvrirAuxVisites(elle.u.id, elle.pid, false);
    expect(aLaUne(LUNDI + 86_400_000)!.projectId).toBe(autre.pid);
    // Rouverte, elle ne reprend pas la place de celle qui l'a remplacée.
    ouvrirAuxVisites(elle.u.id, elle.pid, true);
    expect(aLaUne(LUNDI + 2 * 86_400_000)!.projectId).toBe(autre.pid);
    ouvrirAuxVisites(elle.u.id, elle.pid, false); ouvrirAuxVisites(autre.u.id, autre.pid, false);
    expect(aLaUne(LUNDI + 3 * 86_400_000)).toBeNull();
  });

  it("une constellation endormie ou encore éteinte passe après les autres, un projet supprimé jamais ; et la une est dans le ciel de chacun", async () => {
    const dort = await client(), eteinte = await client({ eteinte: true }), vive = await client(), partie = await client();
    run("UPDATE projects SET status='paused' WHERE id=?", dort.pid); run("UPDATE projects SET archived=1 WHERE id=?", partie.pid);
    expect(aLaUne(LUNDI)!.projectId).toBe(vive.pid);
    run("UPDATE projects SET updated_at=0 WHERE id=?", vive.pid);
    expect(cielCommun(eteinte.u.id, 0, LUNDI).autres.some((x) => x.cle === cleDuProjet(vive.pid))).toBe(true);
  });
});
