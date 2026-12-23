/**
 * Le ciel partagé : ce que chacun a le droit de voir des projets des autres, vérifié sur le serveur. Un projet verrouillé
 * (le cas par défaut) ne laisse sortir ni son nom, ni ses couleurs, ni son avancement, ni son métier précis, ni son vrai
 * numéro ; un projet ouvert se visite sans rien livrer de ce que le client a dit à SINA. Aucun appel d'IA ni réseau.
 */
import { describe, expect, it } from "vitest";

process.env.STUDIO_SYNA_AGENT = "1";

describe("Ciel partagé", async () => {
  const { run, one, now } = await import("@/lib/db");
  const { account, project } = await import("./conversation209-fixtures");
  const { threadFor } = await import("@/lib/syna-agent/thread");
  const J = await import("@/lib/syna-agent/journey");
  const { cielCommun, cleDuProjet, ouvrirAuxVisites, visiteDuProjet, derniereEtape, ECLAT_FENETRE } = await import("@/lib/ciel/ciel-commun");
  const { placesCommun } = await import("@/lib/ciel/vue");
  const { familleDe } = await import("@/lib/ciel/familles");

  const dit = (value: string) => ({ value, status: "answered" as const, source: "client" as const, at: 1 });
  /** Un client, son projet avec une marque, une fiche et deux étapes finies. */
  const client = async () => {
    const user = await account(), projectId = project(user) as string;
    run("UPDATE projects SET sector='restauration', store_url='https://exemple.invalid', brand_json=? WHERE id=?", JSON.stringify({ name: "Copeau", tagline: "Le bois qui reste.", palette: { primary: "#D9A066" }, logo: { assetId: "logo-secret" } }), projectId);
    J.updateJourney(threadFor(user, projectId), (j) => { J.setStep(j, 0, "done"); J.setStep(j, 1, "done"); j.start.offer = dit("Mes tarifs confidentiels"); });
    return { user, projectId };
  };

  it("ouvrir aux visites est éteint par défaut", async () => {
    const a = await client();
    expect(one<{ o: number }>("SELECT ciel_ouvert o FROM projects WHERE id=?", a.projectId)!.o).toBe(0);
  });

  it("un projet verrouillé : une constellation anonyme, sans nom, sans couleurs, sans avancement, sans métier précis, sans son vrai numéro", async () => {
    const a = await client(), b = await client();
    const vu = cielCommun(b.user.id).autres.find((x) => x.cle === cleDuProjet(a.projectId))!;
    expect(vu).toBeTruthy();
    expect(vu.ouvert).toBe(false);
    // Seuls ces champs sortent : la forme, la grande famille de métiers (jamais le secteur), le sommeil.
    expect(Object.keys(vu).sort()).toEqual(["cle", "endormi", "famille", "forme", "ouvert"]);
    expect(vu.famille).toBe("gout");
    const texte = JSON.stringify(cielCommun(b.user.id));
    for (const secret of [a.projectId, "Copeau", "D9A066", "d9a066", "tarifs confidentiels", "logo-secret", "restauration", "exemple.invalid", "Le bois qui reste"]) expect(texte).not.toContain(secret);
    // Ses propres projets ne sont pas dans « les autres ».
    expect(cielCommun(a.user.id).autres.some((x) => x.cle === cleDuProjet(a.projectId))).toBe(false);
    // Verrouillé : pas de visite possible, même en connaissant sa clé.
    expect(visiteDuProjet(cleDuProjet(a.projectId), b.user.id)).toBeNull();
    // Une clé qui n'en est pas une ne fouille pas la base.
    expect(visiteDuProjet("' OR 1=1 --", b.user.id)).toBeNull();
  });

  it("ouvrir son projet est le choix de son propriétaire, et de lui seul ; il le referme quand il veut", async () => {
    const a = await client(), b = await client();
    expect(ouvrirAuxVisites(b.user.id, a.projectId, true)).toBe(false);
    expect(one<{ o: number }>("SELECT ciel_ouvert o FROM projects WHERE id=?", a.projectId)!.o).toBe(0);
    expect(ouvrirAuxVisites(a.user.id, a.projectId, true)).toBe(true);
    const vu = cielCommun(b.user.id).autres.find((x) => x.cle === cleDuProjet(a.projectId))!;
    expect(vu).toMatchObject({ ouvert: true, nom: "Copeau" });
    expect(vu.etats!.slice(0, 2)).toEqual(["fait", "cours"]);
    // Même ouvert, son métier précis ne sort pas : seulement sa famille.
    expect(JSON.stringify(vu)).not.toContain("restauration");
    // Une étape qui attend son avis à lui est simplement « en cours » pour les autres.
    J.updateJourney(threadFor(a.user, a.projectId), (j) => { J.setStep(j, 2, "review"); });
    const { etoileDe } = await import("@/lib/syna-agent/etoiles"), { journeyOfProject } = await import("@/lib/syna-agent/construction");
    expect(J.PHASES.map((ph) => etoileDe(a.projectId, journeyOfProject(a.projectId)!, ph))).toContain("avis");
    expect(cielCommun(b.user.id).autres.find((x) => x.cle === cleDuProjet(a.projectId))!.etats).not.toContain("avis");
    expect(ouvrirAuxVisites(a.user.id, a.projectId, false)).toBe(true);
    const ferme = cielCommun(b.user.id).autres.find((x) => x.cle === cleDuProjet(a.projectId))!;
    expect(ferme.nom).toBeUndefined();
    expect(ferme.couleurs).toBeUndefined();
    expect(ferme.etats).toBeUndefined();
  });

  it("la visite d'un projet ouvert : sa marque et son site, jamais ce que le client a dit à SINA ni son logo ; elle est notée pour la comète", async () => {
    const a = await client(), b = await client();
    ouvrirAuxVisites(a.user.id, a.projectId, true);
    const v = visiteDuProjet(cleDuProjet(a.projectId), b.user.id)!;
    expect(v.nom).toBe("Copeau");
    expect(v.marque).toEqual({ nom: "Copeau", phrase: "Le bois qui reste.", couleurs: ["#D9A066"] });
    expect(v.site).toBe("https://exemple.invalid");
    expect(Object.keys(v).sort()).toEqual(["cle", "couleurs", "etats", "forme", "marque", "nom", "site"]);
    expect(JSON.stringify(v)).not.toMatch(/tarifs confidentiels|logo-secret/);
    expect(JSON.stringify(v)).not.toContain(a.projectId);
    // Le propriétaire voit passer la visite ; une seconde visite de la même personne dans le quart d'heure ne compte pas deux fois.
    visiteDuProjet(cleDuProjet(a.projectId), b.user.id);
    expect(cielCommun(a.user.id).regards.filter((r) => r.projectId === a.projectId)).toHaveLength(1);
    // Sa propre visite ne fait pas passer de comète, et les autres ne voient pas ses visites.
    visiteDuProjet(cleDuProjet(a.projectId), a.user.id);
    expect(cielCommun(a.user.id).regards.filter((r) => r.projectId === a.projectId)).toHaveLength(1);
    expect(cielCommun(b.user.id).regards.some((r) => r.projectId === a.projectId)).toBe(false);
  });

  it("dans une vraie requête (droits du compte qui regarde), le ciel se lit sans toucher aux données privées des autres", async () => {
    const { withAccessScope } = await import("@/lib/access-scope");
    const a = await client(), b = await client();
    ouvrirAuxVisites(a.user.id, a.projectId, true);
    const vu = withAccessScope({ kind: "http", userId: b.user.id } as never, () => cielCommun(b.user.id));
    expect(vu.autres.find((x) => x.cle === cleDuProjet(a.projectId))).toMatchObject({ ouvert: true, nom: "Copeau" });
    const visite = withAccessScope({ kind: "http", userId: b.user.id } as never, () => visiteDuProjet(cleDuProjet(a.projectId), b.user.id));
    expect(visite?.nom).toBe("Copeau");
  });

  it("en direct : une étape finie allume un éclat, sans date ni étape ; un projet en pause dort", async () => {
    const a = await client(), b = await client();
    expect(derniereEtape(a.projectId)).toBeGreaterThan(0);
    // Juste fini : l'éclat passe ; plus tard, il ne repasse pas.
    expect(cielCommun(b.user.id, 0).eclats).toContain(cleDuProjet(a.projectId));
    expect(cielCommun(b.user.id, 0, now() + ECLAT_FENETRE + 1000).eclats).not.toContain(cleDuProjet(a.projectId));
    expect(cielCommun(b.user.id, now() + 1000).eclats).not.toContain(cleDuProjet(a.projectId));
    run("UPDATE projects SET status='paused' WHERE id=?", a.projectId);
    const vu = cielCommun(b.user.id).autres.find((x) => x.cle === cleDuProjet(a.projectId))!;
    expect(vu.endormi).toBe(true);
    // Aucune date ne sort pour un projet verrouillé.
    expect(JSON.stringify(vu)).not.toContain(String(derniereEtape(a.projectId)));
  });

  it("la grande constellation du mois : un nombre et rien d'autre ; personne encore, rien ne sort", async () => {
    const { grandeDuMois } = await import("@/lib/ciel/ciel-commun");
    const a = await client(), b = await client(), c = await client(), at = Date.UTC(2031, 4, 20, 10), mois = "2031-05";
    const objectif = (projectId: string, o: { month?: string; atteint?: number | null; arrete?: number | null } = {}) => run("INSERT OR REPLACE INTO objectifs_du_mois(project_id,month,but,cible,atteint_at,arrete_at,created_at,updated_at) VALUES(?,?,'demandes',7,?,?,1,1)", projectId, o.month ?? mois, o.atteint === undefined ? at - 987_654 : o.atteint, o.arrete ?? null);
    expect(cielCommun(b.user.id, 0, at).grande).toBeNull();
    // Fixé mais pas atteint, atteint un autre mois, arrêté : aucune étoile.
    objectif(a.projectId, { atteint: null }); objectif(b.projectId, { month: "2031-04" }); objectif(c.projectId, { arrete: at });
    expect(grandeDuMois(b.user.id, at)).toBeNull();
    objectif(a.projectId); objectif(c.projectId);
    // Un client compte une fois, même avec deux projets.
    const autre = "p-" + a.projectId; run("INSERT INTO projects(id,user_id,name,settings_json,business_type,created_at,updated_at) VALUES(?,?,'Second','{}','products',1,1)", autre, a.user.id); objectif(autre);
    const vu = cielCommun(b.user.id, 0, at).grande!;
    expect(vu).toEqual({ month: mois, n: 2, moi: false });
    expect(grandeDuMois(a.user.id, at)).toEqual({ month: mois, n: 2, moi: true });
    // Ni qui, ni quand, ni quel objectif.
    const texte = JSON.stringify(cielCommun(b.user.id, 0, at));
    for (const secret of [a.projectId, autre, a.user.id, String(at - 987_654), '"cible"', '"but"', "atteint"]) expect(texte).not.toContain(secret);
    // Un projet archivé s'éteint.
    run("UPDATE projects SET archived=1 WHERE id=?", c.projectId);
    expect(grandeDuMois(b.user.id, at)).toEqual({ month: mois, n: 1, moi: false });
  });

  it("ses étoiles ne bougent pas quand une nouvelle s'allume, et elle ne se pose jamais sur un projet", async () => {
    const { etoilesDuMois, poserLaGrande, deCeMois, GRANDE_MAX } = await import("@/lib/ciel/grande");
    const { placesAccueil } = await import("@/lib/ciel/vue");
    const vingt = etoilesDuMois("2026-12", 20);
    expect(vingt.slice(0, 7)).toEqual(etoilesDuMois("2026-12", 7));
    expect(etoilesDuMois("2027-01", 20)).not.toEqual(vingt);
    expect(vingt[0]).toEqual({ x: 0, y: 0, de: null });
    vingt.slice(1).forEach((e, i) => { expect(e.de).toBeLessThanOrEqual(i); for (let j = 0; j <= i; j++) expect(Math.hypot(e.x - vingt[j].x, e.y - vingt[j].y)).toBeGreaterThan(0.5); });
    expect(etoilesDuMois("2026-12", 5000)).toHaveLength(GRANDE_MAX);
    for (const [miens, autres, n] of [[1, 0, 1], [3, 14, 6], [9, 60, 40], [16, 200, 240]] as const) {
      const m = Object.values(placesAccueil(Array.from({ length: miens }, (_, i) => `m${i}`))), o = Object.values(placesCommun(Array.from({ length: autres }, (_, i) => ({ cle: `a${i}`, metier: ["artisans", "gout", "beaute", "autres"][i % 4] }))).places);
      const g = poserLaGrande({ month: "2026-12", n, miens: m, autres: o });
      expect(g.etoiles).toHaveLength(n);
      for (const p of [{ x: 0, y: 0 }, ...m, ...o]) expect(Math.min(...g.etoiles.map((e) => Math.hypot(e.x - p.x, e.y - p.y)))).toBeGreaterThan(250);
    }
    expect([deCeMois("décembre"), deCeMois("août"), deCeMois("avril")]).toEqual(["de décembre", "d'août", "d'avril"]);
  });

  it("les amas par famille de métiers : chaque famille a son amas, loin du centre, et deux constellations ne sont jamais au même endroit", () => {
    expect(familleDe("batiment")).toBe("artisans");
    expect(familleDe("artisanat")).toBe("artisans");
    expect(familleDe(null)).toBe("autres");
    expect(familleDe("inconnu")).toBe("autres");
    const astres = [...Array.from({ length: 12 }, (_, i) => ({ cle: `b${i}`, metier: "artisans" })), ...Array.from({ length: 5 }, (_, i) => ({ cle: `r${i}`, metier: "gout" })), { cle: "x", metier: "autres" }];
    const { places, amas } = placesCommun(astres);
    expect(amas.map((a) => [a.metier, a.n])).toEqual([["artisans", 12], ["autres", 1], ["gout", 5]]);
    expect(placesCommun([...astres].reverse()).places).toEqual(places);
    const pts = Object.values(places);
    for (let i = 0; i < pts.length; i++) {
      expect(Math.hypot(pts[i].x, pts[i].y)).toBeGreaterThan(1400);
      for (let j = 0; j < i; j++) expect(Math.hypot(pts[i].x - pts[j].x, pts[i].y - pts[j].y)).toBeGreaterThan(260);
    }
  });
});

describe("Ciel partagé — les routes", async () => {
  const { account, project } = await import("./conversation209-fixtures");
  const { run } = await import("@/lib/db");
  const auth = await import("@/lib/auth");
  const { vi } = await import("vitest");

  it("ouvrir aux visites ne marche que pour son propre projet, et la lecture du ciel ne montre rien de verrouillé", async () => {
    const a = await account(), b = await account();
    const pa = project(a) as string;
    run("UPDATE projects SET brand_json=? WHERE id=?", JSON.stringify({ name: "Secretissime" }), pa);
    const espion = vi.spyOn(auth, "requireUser").mockResolvedValue(b);
    const { POST } = await import("@/app/api/ciel/ouvrir/route");
    const { GET } = await import("@/app/api/ciel/route");
    const refus = await POST(new Request("http://localhost/api/ciel/ouvrir", { method: "POST", headers: { "content-type": "application/json", origin: "http://localhost" }, body: JSON.stringify({ projectId: pa, ouvert: true }) }));
    expect(refus.status).toBe(404);
    const lu = await GET(new Request("http://localhost/api/ciel"));
    expect(await lu.text()).not.toContain("Secretissime");
    espion.mockResolvedValue(a);
    const ok = await POST(new Request("http://localhost/api/ciel/ouvrir", { method: "POST", headers: { "content-type": "application/json", origin: "http://localhost" }, body: JSON.stringify({ projectId: pa, ouvert: true }) }));
    expect(ok.status).toBe(200);
    espion.mockResolvedValue(b);
    const ouvert = await GET(new Request("http://localhost/api/ciel"));
    expect(await ouvert.text()).toContain("Secretissime");
    espion.mockRestore();
  });
});
