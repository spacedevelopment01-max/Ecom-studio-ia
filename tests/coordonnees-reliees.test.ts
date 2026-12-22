/**
 * UNE SEULE VALEUR POUR CHAQUE COORDONNÉE (22 décembre 2026). Une entreprise de services avait deux téléphones dans le Studio :
 * celui de ses informations (site, rendez-vous) et celui de sa fiche légale (mentions, factures). Changer l'un laissait l'autre.
 * La phrase de la marque et la zone d'intervention rejoignent aussi ce qui se corrige partout. Aucun appel à l'IA.
 */
import { expect, it, vi } from "vitest";
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }) }));
import { account, project } from "./conversation209-fixtures";
import { all, run } from "@/lib/db";
import { runWithLang } from "@/lib/i18n-server";
import { loadProject, saveBrand, saveServices } from "@/lib/projects";
import { companyOf, saveCompany } from "@/lib/syna-agent/activity";
import { aCorriger } from "@/lib/syna-agent/partout";

const fr = <T,>(fn: () => T) => runWithLang({ ui: "fr", content: "fr" }, fn);
const depart = async () => { const u = await account(), pid = project(u, "services") as string; run("DELETE FROM faits_changes WHERE project_id=?", pid); return pid; };
const faits = (pid: string) => all<{ quoi: string; ancien: string; nouveau: string }>("SELECT quoi,ancien,nouveau FROM faits_changes WHERE project_id=? ORDER BY rowid", pid);

it("le téléphone changé dans ses informations suit dans la fiche de l'entreprise, et l'inverse ; le changement n'est noté qu'une fois", async () => {
  const pid = await depart(), s = () => loadProject(pid).services;
  saveServices(pid, { ...s(), phone: "04 72 00 00 01", email: "bonjour@essai.test", address: "" });
  expect(companyOf(pid)).toMatchObject({ phone: "04 72 00 00 01", email: "bonjour@essai.test" });
  saveServices(pid, { ...s(), phone: "04 72 00 00 02" });
  expect(companyOf(pid).phone).toBe("04 72 00 00 02");
  expect(faits(pid)).toEqual([{ quoi: "telephone", ancien: "04 72 00 00 01", nouveau: "04 72 00 00 02" }]);
  fr(() => saveCompany(pid, { phone: "04 72 00 00 03", address: "3 rue du Four, 69002 Lyon" }));
  expect(s()).toMatchObject({ phone: "04 72 00 00 03", address: "3 rue du Four, 69002 Lyon" });
  expect(faits(pid).filter((x) => x.nouveau === "04 72 00 00 03")).toHaveLength(1);
});

it("un siège ailleurs et une adresse discrète restent comme il les a voulus", async () => {
  const pid = await depart(), s = () => loadProject(pid).services;
  fr(() => saveCompany(pid, { address: "12 rue du Siège, 75001 Paris", addressDiscreet: true }));
  expect(s().address).not.toBe("12 rue du Siège, 75001 Paris");
  saveServices(pid, { ...s(), address: "3 rue de l'Atelier, 69002 Lyon" });
  expect(companyOf(pid).address).toBe("12 rue du Siège, 75001 Paris");
  // Ce que ses clients lisent change : l'ancienne adresse de l'atelier se suit partout, sans toucher à celle du siège.
  run("DELETE FROM faits_changes WHERE project_id=?", pid);
  saveServices(pid, { ...s(), address: "8 quai du Port, 69002 Lyon" });
  expect(companyOf(pid).address).toBe("12 rue du Siège, 75001 Paris");
  expect(all<{ quoi: string; sujet: string; nouveau: string }>("SELECT quoi,sujet,nouveau FROM faits_changes WHERE project_id=?", pid)).toEqual([{ quoi: "adresse", sujet: "activite", nouveau: "8 quai du Port, 69002 Lyon" }]);
});

it("la phrase de sa marque et sa zone changent : l'ancienne se retrouve dans ce qui l'écrit encore ; un seul mot ne se poursuit pas", async () => {
  const pid = await depart(), p = loadProject(pid), marque = { ...(p.brand ?? { name: "Atelier" }), name: p.brand?.name || "Atelier", tagline: "La main avant la machine" } as never;
  fr(() => { saveBrand(pid, marque); saveServices(pid, { ...loadProject(pid).services, area: "Lyon et vingt kilomètres autour", services: [{ key: "a", name: "Pose de cuisine", description: "La main avant la machine. Nous venons à Lyon et vingt kilomètres autour.", price: "", duration: "" }] as never }); });
  run("DELETE FROM faits_changes WHERE project_id=?", pid);
  fr(() => { saveBrand(pid, { ...(marque as object), tagline: "Le geste juste, chez vous" } as never); saveServices(pid, { ...loadProject(pid).services, area: "Toute la métropole de Lyon" }); });
  expect(faits(pid).map((x) => x.quoi)).toEqual(["phrase", "zone"]);
  const r = fr(() => aCorriger(pid)), extraits = r.flatMap((x) => x.endroits.flatMap((e) => e.extraits.map((y) => y.apres))).join("\n");
  expect(extraits).toContain("Le geste juste, chez vous");
  expect(extraits).toContain("Toute la métropole de Lyon");
  run("DELETE FROM faits_changes WHERE project_id=?", pid);
  fr(() => { saveServices(pid, { ...loadProject(pid).services, area: "Lyon" }); saveServices(pid, { ...loadProject(pid).services, area: "Villeurbanne" }); });
  expect(faits(pid).map((x) => x.ancien)).toEqual(["Toute la métropole de Lyon"]);
});
