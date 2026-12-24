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
import { adresseMontree, companyNone, companyOf, saveCompany } from "@/lib/syna-agent/activity";
import { tenueSite } from "@/lib/syna-agent/custom-theme/render";
import { motsDeDepart } from "@/lib/imprimes/textes";
import { contactLines } from "@/lib/video-v2/promo";
import { ceQueFaitLAdresse } from "@/lib/adresse-montree";
import { creerAgenda } from "@/lib/agenda";
import { ficheAssistante } from "@/lib/suivi/assistante";
import { morceaux } from "@/lib/suivi/ma-fiche-google";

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

  it("une seule règle : ce lieu se lit aussi sur son site et ses imprimés, l'adresse discrète jamais", async () => {
    const vu = (pid: string) => { const p = loadProject(pid), s = tenueSite(p, { pages: [] } as never, [], []); return { site: s.address, cache: s.addressDiscreet, imprime: motsDeDepart(p, "carte", "sobre", { pret: false } as never).adresse }; };
    const salon = await services({ address: "4 place Bellecour, 69002 Lyon" }, { address: CHEZ_LUI, addressDiscreet: true });
    expect(vu(salon)).toEqual({ site: "4 place Bellecour, 69002 Lyon", cache: false, imprime: "4 place Bellecour, 69002 Lyon" });
    // Écrite autrement, c'est toujours chez lui : une fiche d'avant, où elle n'était pas encore partie de ses informations d'activité, ne la montre pas.
    const chezLui = await services({ address: "12 rue des lilas, Lyon" }, { address: CHEZ_LUI, addressDiscreet: true });
    expect(vu(chezLui)).toEqual({ site: null, cache: true, imprime: "" });
    expect(adresseMontree({ addressDiscreet: true }, "4 place Bellecour, 69002 Lyon")).toEqual({ adresse: null, discrete: true });
    expect(adresseMontree({ address: CHEZ_LUI }, "")).toEqual({ adresse: CHEZ_LUI, discrete: false });
  });

  it("la page où l'on réserve, l'assistante de son site et sa fiche Google suivent la même règle", async () => {
    const vu = (pid: string) => ({ rdv: creerAgenda(pid).section.settings?.address, assistante: ficheAssistante(pid).find((f) => f.sujet === "Adresse")?.texte ?? null, google: morceaux(loadProject(pid)).find((m) => m.cle === "adresse")?.texte ?? null });
    const salon = await services({ address: "4 place Bellecour, 69002 Lyon" }, { address: CHEZ_LUI, addressDiscreet: true }), la = "4 place Bellecour, 69002 Lyon";
    expect(vu(salon)).toEqual({ rdv: la, assistante: la, google: la });
    const chezLui = await services({ address: "12 rue des lilas, Lyon", area: "Lyon et sa région" }, { address: CHEZ_LUI, addressDiscreet: true });
    expect(vu(chezLui)).toEqual({ rdv: "", assistante: null, google: null });
    // Rien de caché : la même adresse partout.
    const ouvert = await services({ address: CHEZ_LUI }, { address: CHEZ_LUI });
    expect(vu(ouvert)).toEqual({ rdv: CHEZ_LUI, assistante: CHEZ_LUI, google: CHEZ_LUI });
  });

  it("la case « Adresse » de son activité dit ce qu'elle fait, avant qu'il n'enregistre", () => {
    const reserve = { address: CHEZ_LUI, addressDiscreet: true };
    expect(ceQueFaitLAdresse({ address: CHEZ_LUI }, CHEZ_LUI, CHEZ_LUI)).toBeNull();
    expect(ceQueFaitLAdresse(reserve, " ", "")).toBe("vide");
    expect(ceQueFaitLAdresse(reserve, "4 place Bellecour, 69002 Lyon", "")).toBe("ailleurs");
    expect(ceQueFaitLAdresse(reserve, "12 rue des lilas, Lyon", "")).toBe("remontree");
    expect(ceQueFaitLAdresse(reserve, CHEZ_LUI, CHEZ_LUI)).toBe("reservee");
  });

  it("il déménage et garde sa nouvelle adresse discrète : l'ancienne ne se montre pas à la place", async () => {
    const pid = await services({ address: CHEZ_LUI }, { address: CHEZ_LUI, addressDiscreet: true });
    saveCompany(pid, { address: "8 quai du Port, 13002 Marseille" });
    expect(companyOf(pid).address).toBe("8 quai du Port, 13002 Marseille");
    expect(loadProject(pid).services.address).toBe("");
    expect(adresseMontree(companyOf(pid), loadProject(pid).services.address)).toEqual({ adresse: null, discrete: true });
  });

  it("« pas de téléphone » le retire pour de vrai ; une coordonnée obligatoire ne part jamais ainsi", async () => {
    const pid = await services({ phone: "06 12 34 56 78", email: "a@essai.test" }, { phone: "06 12 34 56 78", email: "a@essai.test" });
    expect(companyNone(pid, ["phone", "email"])).toEqual(["phone"]);
    expect(loadProject(pid).services).toMatchObject({ phone: "", email: "a@essai.test" });
    expect(companyOf(pid)).toEqual({ email: "a@essai.test" });
  });
});
