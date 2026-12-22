/**
 * Les demandes prêtes (22 décembre 2026) : de vraies phrases de client, écrites avec les noms de son projet, et chacune correspond à un
 * geste que SINA a vraiment. Ce qu'il a enregistré ou aimé avant reste là.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
let personne: any = null;
vi.mock("@/lib/auth", async (orig) => ({ ...(await orig<typeof import("@/lib/auth")>()), requireUser: async () => personne }));
import { account, emptySpend, project } from "./conversation209-fixtures";
import { demandesPour, GROUPES, LIGNES, nomDuGroupe } from "@/lib/demandes-pretes";
import { demandesDuProjet } from "@/lib/demandes-du-projet";
import { now, run } from "@/lib/db";
import { loadProject, saveServices } from "@/lib/projects";
import { createProduct } from "@/lib/products/catalog";
import { libraryPrompts } from "@/lib/prompts-library";
import { TOOL_LIST } from "@/lib/syna-agent/tools";
import { crochetsDe } from "@/components/studio/a-completer";
import { SPACES } from "@/lib/studio-nav";

const base = { business: "products" as const, marque: "Maison Tilleul", marquePrete: true, sitePret: true };
afterEach(() => { personne = null; });

describe("demandes prêtes", () => {
  it("chaque phrase correspond à des gestes que SINA a, et mène à un onglet qui existe", () => {
    const noms = new Set(TOOL_LIST.map((t) => t.name)), onglets = new Set(SPACES.map((s) => s.id));
    for (const l of LIGNES) {
      expect(l.gestes.length, l.id).toBeGreaterThan(0);
      for (const g of l.gestes) expect(noms.has(g), `${l.id} : ${g}`).toBe(true);
      expect(onglets.has(l.onglet), l.id).toBe(true);
    }
    expect(new Set(LIGNES.map((l) => l.id)).size).toBe(LIGNES.length);
    for (const g of GROUPES) expect(LIGNES.some((l) => l.groupe === g.id), g.id).toBe(true);
  });

  it("des phrases de client : il tutoie SINA, sans jargon ni mot d'anglais, courtes, dans les deux langues", () => {
    for (const l of LIGNES) {
      expect(l.titre[0].length, l.id).toBeLessThanOrEqual(46);
      expect(l.texte[0].length, l.id).toBeLessThanOrEqual(230);
      expect(`${l.titre[0]} ${l.texte[0]}`, l.id).not.toMatch(/\b(vous|votre|vos)\b|direction créative|livrable|objectif|packshot|prompt|\bCTA\b|\bKPI\b|briefs?\b|marketing|reel\b|post\b|\bROI\b|feed|landing|storytelling|\u2014/i);
      expect(l.texte[1], l.id).not.toBe(l.texte[0]);
      // Les mêmes endroits à remplir en français et en anglais.
      expect(crochetsDe(l.texte[1]).length, l.id).toBe(crochetsDe(l.texte[0]).length);
    }
  });

  it("ses noms sont dedans, entre guillemets ; ce qu'on ne sait pas reste à compléter", () => {
    const avec = demandesPour({ ...base, vedette: "Bougie Figue." });
    expect(avec.find((d) => d.id === "bon-prix")!.texte).toContain("le prix de « Bougie Figue » me fait");
    expect(avec.find((d) => d.id === "rupture")!.texte).toMatch(/^« Bougie Figue » est en rupture jusqu'au \[date\]/);
    expect(avec.find((d) => d.id === "priorites")!.texte).toContain("pour Maison Tilleul");
    const sans = demandesPour({ ...base, vedette: "" });
    expect(sans.find((d) => d.id === "bon-prix")!.texte).toContain("le prix de [mon produit]");
    expect(demandesPour({ ...base, business: "services" }).find((d) => d.id === "bon-prix")!.texte).toContain("[ma prestation]");
    for (const d of [...avec, ...sans, ...demandesPour({ ...base, vedette: "Bougie" }, "en")]) expect(d.texte, d.id).not.toMatch(/[{}]/);
  });

  it("chacun voit les siennes : une boutique, un plombier, un restaurant, une agence", () => {
    const ids = (p: object) => demandesPour({ ...base, ...p } as never).map((d) => d.id);
    const boutique = ids({}), plombier = ids({ business: "services", realisations: true }), resto = ids({ business: "services", carte: true, agenda: true }), agence = ids({ business: "services", biens: true });
    expect(boutique).toEqual(expect.arrayContaining(["ajouter-un-produit", "un-lot", "petit-mot", "ouvrir-ma-boutique"]));
    expect(boutique).not.toContain("devis"); expect(boutique).not.toContain("conges");
    expect(plombier).toEqual(expect.arrayContaining(["devis", "chantier", "avant-apres", "mettre-en-ligne"]));
    expect(plombier).not.toContain("ajouter-un-produit"); expect(plombier).not.toContain("carte");
    expect(resto).toEqual(expect.arrayContaining(["carte", "conges"])); expect(agence).toContain("bien");
    for (const l of [boutique, plombier, resto, agence]) expect(l.length).toBeGreaterThanOrEqual(45);
    expect(nomDuGroupe("site", "services")).toBe("Mon site"); expect(nomDuGroupe("site", "products")).toBe("Ma boutique");
  });

  it("ce qui attend une étape vient après, et le dit", () => {
    const l = demandesPour({ ...base, marquePrete: false, sitePret: false }), marque = l.filter((d) => d.groupe === "marque");
    expect(marque.findIndex((d) => d.attend)).toBeGreaterThan(marque.findLastIndex((d) => !d.attend) - 1);
    expect(l.find((d) => d.id === "ameliorer-mon-logo")!.attend).toBe("marque");
    expect(l.find((d) => d.id === "grande-photo")!.attend).toBe("site");
    expect(l.find((d) => d.id === "bon-prix")!.attend).toBeNull();
  });

  it("la route : le vrai projet, ce qu'il a enregistré, et ses favorites d'avant", async () => {
    const u = await account(true), pid = project(u);
    personne = { ...u, role: "client" };
    createProduct(pid, { title: "Savon au tilleul", price: 9 } as never);
    const ancienne = libraryPrompts("fr").find((p) => p.category === "nom")!;
    run("INSERT INTO prompt_favorites (user_id,prompt_id,created_at) VALUES (?,?,?),(?,?,?)", u.id, ancienne.id, now(), u.id, "bon-prix", now());
    run("INSERT INTO user_prompts (id,user_id,title,sector,category,target,body,based_on,created_at,updated_at) VALUES ('p1',?,'Ma relance','','argent','gestion','Relance mes clients de décembre',NULL,?,?)", u.id, now(), now());
    const { GET } = await import("@/app/api/projects/[id]/demandes-pretes/route");
    const depense = emptySpend();
    const r = await (await GET(new Request("http://x/"), { params: Promise.resolve({ id: pid }) } as never)).json();
    expect(r.groupes[0]).toEqual({ id: "mes", nom: "Mes demandes" });
    expect(r.demandes[0]).toMatchObject({ id: "u:p1", mienne: true, groupe: "mes", onglet: "gestion", texte: "Relance mes clients de décembre" });
    expect(r.demandes.find((d: any) => d.id === ancienne.id)).toMatchObject({ groupe: "mes" });
    expect(r.demandes.find((d: any) => d.id === ancienne.id).texte).not.toContain("{{");
    expect(r.demandes.find((d: any) => d.id === "bon-prix").texte).toContain("« Savon au tilleul »");
    expect(r.favorites).toEqual(expect.arrayContaining(["bon-prix", ancienne.id]));
    expect(emptySpend()).toEqual(depense);
  });

  it("une entreprise de services : sa première prestation, et rien à compléter quand il a tout dit", async () => {
    const u = await account(true), pid = project(u, "services");
    const p = loadProject(pid);
    saveServices(pid, { ...p.services, services: [{ name: "Recherche de fuite", description: "", price: "90 €", duration: "" }] } as never);
    const v = demandesDuProjet(u, loadProject(pid));
    expect(v.demandes.find((d) => d.id === "mieux-presenter")!.texte).toContain("« Recherche de fuite »");
    expect(v.groupes.find((g) => g.id === "offre")!.nom).toBe("Mon activité");
  });
});
