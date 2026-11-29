/**
 * LES POLICES D'UNE MARQUE DÉJÀ ENREGISTRÉE, LUES PAR LE SITE, LES PUBLICATIONS ET LES PUBLICITÉS (29 novembre 2026, accord
 * écrit du propriétaire : la police des titres de la marque est celle qui écrit les grandes phrases de la planche). Havane,
 * rangée avant la correction avec ses polices dans l'ordre du spécimen (titres Montserrat, textes Playfair Display), est
 * relue sur l'inventaire gardé de sa planche en vrai : titres en Playfair Display, textes en Montserrat, sans aucun appel.
 * Vraies données : celles de tests/angles-cartes-marque-enregistree.test.ts (inventaire et polices de la planche en vrai).
 */
import fs from "node:fs";
import { describe, expect, it } from "vitest";

describe("polices d'une marque déjà enregistrée : le site, les publications et les publicités les lisent dans leur rôle", async () => {
  const { run, now } = await import("@/lib/db");
  const { loadProject } = await import("@/lib/projects");
  const { account, project } = await import("./conversation209-fixtures");
  const P = await import("@/lib/syna-agent/planche-en-vrai");
  const PP = await import("@/lib/syna-agent/polices-du-projet");
  const { brandTypo } = await import("@/lib/engine/images");
  const { identiteDe } = await import("@/lib/syna-agent/dessin/job");
  const { artDirectionFor } = await import("@/lib/image-v2/art-direction");
  const { phraseIdentite } = await import("@/lib/syna-agent/publications-methode");
  const lire = (f: string) => JSON.parse(fs.readFileSync(f, "utf8"));
  const inventaire = P.InventaireSchema.parse(lire("tests/fixtures/maroquinerie-planche-en-vrai/inventaire-reponse.json"));
  const polices = lire("tests/fixtures/maroquinerie-planche-en-vrai/polices.json").choisies;
  const roles = lire("tests/fixtures/angles-v2-rejeu/havane-palette.json").roles as Record<string, string>;

  async function havane(o: { enVrai?: boolean; fonts?: { heading: string; body: string } } = {}) {
    const u = await account(), pid = project(u) as string;
    run("UPDATE projects SET name='Havane', brand_json=? WHERE id=?", JSON.stringify({ name: "Havane", palette: roles, fonts: o.fonts ?? { heading: polices.titres.handle, body: polices.textes.handle }, logo: {} }), pid);
    const parcours = { version: 1, steps: {}, start: {}, ...(o.enVrai === false ? {} : { plancheEnVrai: { polices, inventaire, elements: [], logos: [], palette: [] } }) };
    run("INSERT INTO agent_conversations(id,user_id,project_id,revision,state_json,created_at,updated_at) VALUES(?,?,?,0,?,?,?)", `c-${pid}`, u.id, pid, JSON.stringify({ parcours }), now(), now());
    return pid;
  }

  it("Havane : titres en Playfair Display, textes en Montserrat, pour le site, les publications et les publicités", async () => {
    const pid = await havane();
    const p = loadProject(pid);
    expect(p.brand!.fonts).toMatchObject({ heading: "montserrat_n7", body: "playfair_display_n4" });
    expect(PP.policesDuProjet(pid, p.brand!.fonts)).toMatchObject({ heading: "playfair_display_n7", body: "montserrat_n4" });
    expect(PP.avecLesPolicesDeLaMarque(p).brand!.fonts).toMatchObject({ heading: "playfair_display_n7", body: "montserrat_n4" });
    // Les visuels des publications et des publicités (typographie des images).
    const t = brandTypo(p);
    expect(t.heading).toMatch(/Playfair/);
    expect(t.body).toMatch(/Montserrat/);
    // Le dessin du site (identité donnée au dessinateur) et la direction artistique des images.
    expect(identiteDe(p).polices).toMatch(/^Titres en Playfair Display, textes en Montserrat/);
    expect(artDirectionFor(p, { refresh: true }).typography).toMatch(/^titres playfair_display_n7.*textes montserrat_n4/);
    // La phrase d'identité des publications de la planche (publications-methode.ts).
    const x = { name: "Havane", palette: { dark: "#0D3B2E", primary: "#C4672B", secondary: "#8A5A3B", accent: "#D9A441", light: "#EADCC9" }, fonts: p.brand!.fonts, tone: { adjectives: ["chaleureux"] } };
    expect(phraseIdentite(x, pid)).toMatch(/typographies Playfair Display et Montserrat/);
    expect(phraseIdentite(x)).toMatch(/typographies Montserrat et Playfair Display/);
    // La marque enregistrée n'est pas réécrite : elle est relue.
    expect(loadProject(pid).brand!.fonts).toMatchObject({ heading: "montserrat_n7", body: "playfair_display_n4" });
  });

  it("sans planche en vrai, ou avec une police changée depuis, la marque est lue telle qu'elle est enregistrée", async () => {
    const sans = await havane({ enVrai: false });
    expect(PP.avecLesPolicesDeLaMarque(loadProject(sans)).brand!.fonts).toMatchObject({ heading: "montserrat_n7", body: "playfair_display_n4" });
    const change = await havane({ fonts: { heading: "inter_n7", body: "playfair_display_n4" } });
    const p = loadProject(change);
    expect(PP.avecLesPolicesDeLaMarque(p)).toBe(p);
  });
});
