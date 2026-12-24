/**
 * CE QU'IL NE VEUT PAS MONTRER NE SE MONTRE NULLE PART (24 décembre 2026). « Ne montrer cette adresse que dans les mentions légales » et « pas de téléphone » étaient
 * gardés, et ses publications, ses publicités, ses vidéos ou son site les donnaient toujours. Aucune IA, aucun réseau.
 */
import { describe, expect, it, vi } from "vitest";
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }), headers: async () => new Headers() }));
import { account, project } from "./conversation209-fixtures";
import { servicesContext } from "@/lib/ai/context";
import { run } from "@/lib/db";
import { loadProject, saveServices } from "@/lib/projects";
import { ficheLegale } from "@/lib/sites/fiche-legale";
import { companyNone, companyOf, saveCompany } from "@/lib/syna-agent/activity";
import { contactLines } from "@/lib/video-v2/promo";

describe("ce qu'il ne veut pas montrer", () => {
  const services = async (sv: object, company: object = {}) => {
    const u = await account(), pid = project(u) as string;
    run("UPDATE projects SET business_type='services', settings_json=? WHERE id=?", JSON.stringify({ company }), pid);
    saveServices(pid, { ...loadProject(pid).services, ...sv });
    run("UPDATE projects SET settings_json=? WHERE id=?", JSON.stringify({ company }), pid);
    return pid;
  };
  const CHEZ_LUI = "12 rue des Lilas, 69003 Lyon";

  it("une adresse discrète quitte tout ce qui se publie, garde ses mentions légales, et revient s'il la remontre", async () => {
    const pid = await services({ address: "12 rue des lilas, Lyon", area: "Lyon et sa région" }, { address: CHEZ_LUI });
    expect(servicesContext(loadProject(pid))).toContain("12 rue des lilas");
    expect(contactLines(loadProject(pid))).toContain("12 rue des lilas, Lyon");
    saveCompany(pid, { addressDiscreet: true });
    // Ce que lisent les rédacteurs, et ce qui s'écrit au bas d'une vidéo : sa zone à la place.
    expect(servicesContext(loadProject(pid))).not.toMatch(/rue des lilas/i);
    expect(contactLines(loadProject(pid))).toEqual(["Lyon et sa région"]);
    expect(loadProject(pid).services.address).toBe("");
    expect(ficheLegale(pid).address).toBe(CHEZ_LUI);
    saveCompany(pid, { addressDiscreet: false });
    expect(loadProject(pid).services.address).toBe(CHEZ_LUI);
  });

  it("donnée seulement dans ses informations d'activité, elle entre dans ses mentions légales avant d'en partir", async () => {
    const pid = await services({ address: CHEZ_LUI });
    saveCompany(pid, { addressDiscreet: true });
    expect(companyOf(pid)).toMatchObject({ address: CHEZ_LUI, addressDiscreet: true });
    expect(loadProject(pid).services.address).toBe("");
  });

  it("le lieu où il reçoit, différent de l'adresse discrète, reste montré", async () => {
    const pid = await services({ address: "4 place Bellecour, 69002 Lyon" }, { address: CHEZ_LUI });
    saveCompany(pid, { addressDiscreet: true });
    expect(loadProject(pid).services.address).toBe("4 place Bellecour, 69002 Lyon");
  });

  it("« pas de téléphone » le retire pour de vrai ; une coordonnée obligatoire ne part jamais ainsi", async () => {
    const pid = await services({ phone: "06 12 34 56 78", email: "a@essai.test" }, { phone: "06 12 34 56 78", email: "a@essai.test" });
    expect(companyNone(pid, ["phone", "email"])).toEqual(["phone"]);
    expect(loadProject(pid).services).toMatchObject({ phone: "", email: "a@essai.test" });
    expect(companyOf(pid)).toEqual({ email: "a@essai.test" });
  });
});
