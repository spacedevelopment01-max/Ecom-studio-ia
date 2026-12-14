/**
 * La vie de la constellation du projet : les grands moments de l'année, l'heure du ciel, la naissance rejouée, la carte
 * propre à chaque projet (jamais la même), les produits et les demandes autour des étoiles, la croissance par mois de
 * vrai travail, l'éclat du site, l'anniversaire, la comète des nouveautés. Rien d'inventé : sans donnée, rien ne
 * s'allume. Aucun appel d'IA ni réseau.
 */
import { describe, expect, it } from "vitest";
import { aParis, feteDesMeres, feteDesPeres, heureDuCiel, momentsDuJour, paques } from "@/lib/ciel/moments";
import { filmDeLaNaissance } from "@/lib/ciel/naissance";
import { ECART_ETOILES, geometrieDe, MARGE, placesAutour, placesDeCroissance } from "@/lib/ciel/geometrie";
import { formeDe, formeUnique, type Forme } from "@/lib/ciel/forme";
import { anniversaire, eclatDuSite, etoilesDuMois } from "@/lib/ciel/vie";
import { NOUVEAUTES, nouveauteAMontrer } from "@/lib/ciel/nouveautes";
import { defaultGeometry } from "@/components/studio/constellation-geometry";
import { fit } from "@/components/studio/sky-camera";

/** Une heure de Paris (hiver : UTC+1, été : UTC+2), pour écrire les dates des épreuves sans se tromper. */
const paris = (iso: string) => {
  const essai = Date.parse(iso + "Z");
  const decalage = aParis(essai).heure - new Date(essai).getUTCHours();
  return essai - ((decalage + 24) % 24) * 3600_000;
};

describe("Ciel — les grands moments de l'année", () => {
  it("en décembre (nous y sommes) : le traîneau du Père Noël et la neige d'étoiles", () => {
    expect(momentsDuJour(paris("2026-12-14T11:00:00"))).toEqual(["noel"]);
    expect(momentsDuJour(paris("2026-12-01T00:30:00"))).toContain("noel");
    expect(momentsDuJour(paris("2026-12-26T20:00:00"))).toContain("noel");
    expect(momentsDuJour(paris("2026-12-27T10:00:00"))).not.toContain("noel");
    expect(momentsDuJour(paris("2026-11-30T23:00:00"))).not.toContain("noel");
  });
  it("le feu d'artifice : le 31 décembre au soir et la nuit du Nouvel An seulement", () => {
    expect(momentsDuJour(paris("2026-12-31T17:59:00"))).not.toContain("nouvelAn");
    expect(momentsDuJour(paris("2026-12-31T23:00:00"))).toContain("nouvelAn");
    expect(momentsDuJour(paris("2027-01-01T03:00:00"))).toContain("nouvelAn");
    expect(momentsDuJour(paris("2027-01-01T07:00:00"))).not.toContain("nouvelAn");
  });
  it("les fêtes de France : Pâques, la fête des mères (Pentecôte comprise), la fête des pères", () => {
    expect(paques(2026)).toEqual({ mois: 4, jour: 5 });
    expect(paques(2027)).toEqual({ mois: 3, jour: 28 });
    expect(feteDesMeres(2026)).toEqual({ mois: 5, jour: 31 });
    expect(feteDesMeres(2024)).toEqual({ mois: 5, jour: 26 });
    // Quand le dernier dimanche de mai est la Pentecôte, la fête passe au premier dimanche de juin.
    expect(feteDesMeres(2020)).toEqual({ mois: 6, jour: 7 });
    expect(feteDesMeres(2023)).toEqual({ mois: 6, jour: 4 });
    expect(feteDesPeres(2026)).toEqual({ mois: 6, jour: 21 });
    expect(momentsDuJour(paris("2026-05-28T12:00:00"))).toContain("feteDesMeres");
    expect(momentsDuJour(paris("2026-06-21T12:00:00"))).toContain("feteDesPeres");
    expect(momentsDuJour(paris("2026-06-22T12:00:00"))).not.toContain("feteDesPeres");
  });
  it("les autres moments, chacun à sa date", () => {
    expect(momentsDuJour(paris("2027-02-14T12:00:00"))).toContain("saintValentin");
    expect(momentsDuJour(paris("2027-08-12T23:00:00"))).toContain("perseides");
    expect(momentsDuJour(paris("2027-10-31T21:00:00"))).toContain("halloween");
    expect(momentsDuJour(paris("2027-04-10T12:00:00"))).toContain("printemps");
    expect(momentsDuJour(paris("2027-01-13T12:00:00"))).toContain("soldes");
    expect(momentsDuJour(paris("2027-01-12T12:00:00"))).not.toContain("soldes");
    expect(momentsDuJour(paris("2026-11-27T12:00:00"))).toContain("soldes");
    expect(momentsDuJour(paris("2027-09-15T12:00:00"))).toEqual([]);
  });
  it("l'heure du ciel : l'aube le matin, le jour, le crépuscule, la nuit ; l'aube dure la matinée quand la journée est prête", () => {
    expect(heureDuCiel(paris("2026-12-14T06:30:00"))).toBe("aube");
    expect(heureDuCiel(paris("2026-12-14T09:30:00"))).toBe("jour");
    expect(heureDuCiel(paris("2026-12-14T09:30:00"), true)).toBe("aube");
    expect(heureDuCiel(paris("2026-12-14T19:00:00"))).toBe("crepuscule");
    expect(heureDuCiel(paris("2026-12-14T23:30:00"))).toBe("nuit");
    expect(heureDuCiel(paris("2026-12-14T23:30:00"), true)).toBe("nuit");
  });
});

describe("Ciel — rejouer la naissance", () => {
  const jour = 86_400_000, t0 = Date.UTC(2026, 9, 1);
  it("chaque étape finie s'allume dans l'ordre où elle a vraiment été finie, en une trentaine de secondes ; une étape pas finie ne s'allume pas", () => {
    const dates = [t0 + jour, t0 + 3 * jour, null, t0 + 2 * jour, null, null, null, null, null];
    const film = filmDeLaNaissance(dates, t0);
    expect(film[2]).toBeNull();
    expect(film.slice(4).every((x) => x === null)).toBe(true);
    expect(film[0]!).toBeLessThan(film[3]!);
    expect(film[3]!).toBeLessThan(film[1]!);
    for (const s of film.filter((x): x is number => x !== null)) { expect(s).toBeGreaterThanOrEqual(2); expect(s).toBeLessThanOrEqual(26); }
  });
  it("sans date, aucun film : rien n'est inventé", () => {
    expect(filmDeLaNaissance(Array(9).fill(null), t0)).toEqual(Array(9).fill(null));
  });
  it("neuf étapes finies le même jour restent séparées, et tiennent dans le film", () => {
    const film = filmDeLaNaissance(Array.from({ length: 9 }, () => t0 + jour), t0) as number[];
    const tri = [...film].sort((a, b) => a - b);
    for (let i = 1; i < tri.length; i++) expect(tri[i] - tri[i - 1]).toBeGreaterThan(0.5);
    expect(tri[tri.length - 1]).toBeLessThanOrEqual(26);
  });
});

describe("Ciel — la carte de chaque projet", () => {
  const etoiles = (g: ReturnType<typeof geometrieDe>) => [g.core, ...Object.values(g.arms).flatMap((b) => [b.at, ...b.satellites.flat()])];
  it("neuf étoiles, toutes dans le cadre et jamais collées, petites étoiles comprises", () => {
    for (let k = 0; k < 60; k++) {
      const g = geometrieDe(formeDe(`p${k}`), `p${k}`);
      expect(Object.keys(g.arms)).toHaveLength(9);
      const pts = etoiles(g);
      for (let i = 0; i < pts.length; i++) {
        expect(pts[i][0]).toBeGreaterThan(MARGE / 2);
        expect(pts[i][0]).toBeLessThan(1000 - MARGE / 2);
        expect(pts[i][1]).toBeGreaterThan(MARGE / 2);
        expect(pts[i][1]).toBeLessThan(1000 - MARGE / 2);
        expect(pts[i][2]).toBeLessThan(1);
        for (let j = 0; j < i; j++) expect(Math.hypot(pts[i][0] - pts[j][0], pts[i][1] - pts[j][1])).toBeGreaterThanOrEqual(ECART_ETOILES - 0.5);
      }
    }
  });
  it("aucune carte ne ressemble à une autre : deux projets n'ont jamais leurs étoiles aux mêmes places, et la carte de départ n'est plus celle de tout le monde", () => {
    const faites: Forme[] = [];
    const cartes = Array.from({ length: 20 }, (_, k) => { const { forme } = formeUnique(`c${k}`, faites); faites.push(forme); return geometrieDe(forme, `c${k}`); });
    for (let i = 0; i < cartes.length; i++) for (let j = 0; j < i; j++) {
      const ecart = Object.keys(cartes[i].arms).reduce((s, n) => s + Math.hypot(cartes[i].arms[+n].at[0] - cartes[j].arms[+n].at[0], cartes[i].arms[+n].at[1] - cartes[j].arms[+n].at[1]), 0) / 9;
      expect(ecart).toBeGreaterThan(40);
    }
    expect(JSON.stringify(cartes[0].arms)).not.toEqual(JSON.stringify(defaultGeometry.arms));
  });
  it("la même forme donne toujours la même carte (elle ne bouge pas d'une visite à l'autre)", () => {
    const f = formeDe("stable");
    expect(geometrieDe(f, "x")).toEqual(geometrieDe(f, "x"));
  });
  it("le cadrage tient compte de la carte du projet : ses neuf étoiles restent dans le cadre pendant un tour", () => {
    const g = geometrieDe(formeDe("cadre"), "cadre"), frame = { width: 600, height: 420, geometry: g };
    for (let a = 0; a < Math.PI * 2; a += 0.4) {
      const k = fit(a, frame);
      for (const { at } of Object.values(g.arms)) {
        const x = (at[0] / 1000 - 0.5) * frame.width, y = (at[1] / 1000 - 0.5) * frame.height;
        const rx = (x * Math.cos(a) - y * Math.sin(a)) * k, ry = (x * Math.sin(a) + y * Math.cos(a)) * k;
        expect(Math.abs(rx)).toBeLessThanOrEqual(0.456 * frame.width + 0.01);
        expect(Math.abs(ry)).toBeLessThanOrEqual(0.456 * frame.height + 0.01);
      }
    }
  });
  it("les produits en étoiles autour de « L'activité », et « Les demandes » près de « Dans la durée » : au plus huit, toujours à la même place, jamais sur une autre étoile", () => {
    const g = geometrieDe(formeDe("boutique"), "boutique");
    const ids = Array.from({ length: 12 }, (_, i) => `prod${i}`);
    const prods = placesAutour(g, 4, ids);
    expect(prods.length).toBeLessThanOrEqual(8);
    expect(prods.length).toBeGreaterThan(3);
    expect(placesAutour(g, 4, ids)).toEqual(prods);
    const occupe = etoiles(g);
    for (const p of prods) for (const o of occupe) expect(Math.hypot(p.at[0] - o[0], p.at[1] - o[1])).toBeGreaterThanOrEqual(25.9);
    const dem = placesAutour(g, 9, ["demandes"], 1, prods.map((p) => p.at));
    expect(dem).toHaveLength(1);
    for (const p of prods) expect(Math.hypot(p.at[0] - dem[0].at[0], p.at[1] - dem[0].at[1])).toBeGreaterThanOrEqual(25.9);
    expect(placesAutour(g, 4, [])).toEqual([]);
  });
  it("la croissance : de petites étoiles par mois de vrai travail, toujours aux mêmes places ; sans travail, aucune", () => {
    expect(etoilesDuMois(0)).toBe(0);
    expect(etoilesDuMois(1)).toBe(1);
    expect(etoilesDuMois(9)).toBe(2);
    expect(etoilesDuMois(500)).toBe(6);
    expect(placesDeCroissance("p", [])).toEqual([]);
    const a = placesDeCroissance("p", [{ mois: "2026-11", etoiles: 3 }, { mois: "2026-12", etoiles: 2 }]);
    expect(a.length).toBeLessThanOrEqual(5);
    expect(a.length).toBeGreaterThan(2);
    expect(placesDeCroissance("p", [{ mois: "2026-11", etoiles: 3 }, { mois: "2026-12", etoiles: 2 }])).toEqual(a);
  });
});

describe("Ciel — l'éclat, l'anniversaire, la comète des nouveautés", () => {
  it("l'éclat suit les vraies visites de la semaine, comparées à l'habitude du site ; sans chiffre, lumière normale", () => {
    expect(eclatDuSite(null)).toBe(1);
    expect(eclatDuSite({ semaine: 0, avant: 400 })).toBe(1);
    expect(eclatDuSite({ semaine: 200, avant: 400 })).toBeGreaterThan(1);
    expect(eclatDuSite({ semaine: 50, avant: 400 })).toBeLessThan(1);
    expect(eclatDuSite({ semaine: 100000, avant: 4 })).toBeLessThanOrEqual(1.4);
    expect(eclatDuSite({ semaine: 1, avant: 400000 })).toBeGreaterThanOrEqual(0.9);
  });
  it("l'anneau d'anniversaire : un par année pleine, qui brille la semaine de l'anniversaire", () => {
    const cree = Date.UTC(2025, 11, 10), jour = 86_400_000;
    expect(anniversaire(cree, Date.UTC(2026, 11, 9)).annees).toBe(0);
    expect(anniversaire(cree, Date.UTC(2026, 11, 10)).annees).toBe(1);
    expect(anniversaire(cree, Date.UTC(2026, 11, 14)).cetteSemaine).toBe(true);
    expect(anniversaire(cree, Date.UTC(2026, 11, 10) + 8 * jour).cetteSemaine).toBe(false);
    expect(anniversaire(cree, Date.UTC(2026, 0, 1)).prochain).toBe(Date.UTC(2026, 11, 10));
  });
  it("la comète des nouveautés : rien ne passe tant que le propriétaire n'a pas donné le texte ; une comète vue ne revient pas", () => {
    expect(NOUVEAUTES).toEqual([]);
    expect(nouveauteAMontrer([])).toBeNull();
    const liste = [{ id: "a", fr: "A", en: "A" }, { id: "b", fr: "B", en: "B" }];
    expect(nouveauteAMontrer([], liste)?.id).toBe("a");
    expect(nouveauteAMontrer(["a"], liste)?.id).toBe("b");
    expect(nouveauteAMontrer(["a", "b"], liste)).toBeNull();
  });
});

describe("Ciel — la vie du projet, lue sur le serveur dans ce qui existe vraiment", async () => {
  const { run, id, now } = await import("@/lib/db");
  const { account, project } = await import("./conversation209-fixtures");
  const { vieDuProjet } = await import("@/lib/ciel/vie");

  it("un projet tout neuf : ni naissance, ni croissance, ni produit, ni vente ; rien d'inventé", async () => {
    const u = await account(), pid = project(u) as string;
    const v = vieDuProjet(pid)!;
    expect(v.naissance).toEqual(Array(9).fill(null));
    expect(v.croissance).toEqual([]);
    expect(v.produits).toEqual([]);
    expect(v.premiereVente).toBeNull();
    expect(v.enLigneLe).toBeNull();
    expect(v.activite).toBeNull();
    expect(v.ouvert).toBe(false);
    expect(v.forme).toHaveLength(9);
    expect(vieDuProjet("projet-qui-n-existe-pas")).toBeNull();
  });

  it("la croissance compte les vraies tâches finies, mois par mois (la conversation n'en est pas une)", async () => {
    const u = await account(), pid = project(u) as string;
    const tache = (type: string, at: number, status = "done") => run("INSERT INTO jobs(id,user_id,project_id,type,status,run_at,created_at,updated_at,finished_at) VALUES(?,?,?,?,?,?,?,?,?)", id(), u.id, pid, type, status, at, at, at, at);
    const nov = Date.UTC(2026, 10, 12, 12), dec = Date.UTC(2026, 11, 3, 12);
    for (let i = 0; i < 8; i++) tache("image.ai_post", nov + i * 1000);
    tache("syna.agent", nov);
    tache("post.publish", dec);
    tache("post.publish", dec, "failed");
    const v = vieDuProjet(pid, Date.UTC(2026, 11, 14))!;
    expect(v.croissance).toEqual([{ mois: "2026-11", taches: 8, etoiles: 2 }, { mois: "2026-12", taches: 1, etoiles: 1 }]);
  });

  it("les produits actifs du catalogue deviennent des étoiles (au plus huit), avec leur vrai nom", async () => {
    const u = await account(), pid = project(u) as string;
    const { createProduct } = await import("@/lib/products/catalog");
    createProduct(pid, { title: "Bougie au cèdre", status: "active" } as never);
    const v = vieDuProjet(pid)!;
    expect(v.produits.map((p) => p.nom)).toEqual(["Bougie au cèdre"]);
    expect(v.produitsTotal).toBe(1);
    void now;
  });
});

describe("Ciel — les angles passés et le son", async () => {
  const fs = await import("node:fs");
  const { branchLabel } = await import("@/components/studio/constellation-state");
  it("une étape que le client a choisi de passer (les angles) est « Sans objet », jamais « en retard »", () => {
    const step = { n: 3, fr: "Les angles", en: "The angles", status: "skipped" as const, ready: true, promise: { fr: "", en: "" } };
    const label = branchLabel({ step, size: 0, state: "later", checks: [], alerts: [], opportunity: null } as never, (fr) => fr);
    expect(label).toBe("Sans objet");
    expect(label).not.toMatch(/retard/i);
  });
  it("le son ne démarre jamais tout seul : la musique n'est allumée que par un geste du client", () => {
    for (const f of ["src/components/studio/ciel/ciel-outils.tsx", "src/components/studio/ciel/ciel-accueil.tsx", "src/components/studio/project-constellation.tsx"]) {
      const src = fs.readFileSync(f, "utf8");
      expect(src).not.toMatch(/useEffect\(\(\) => \{[^}]*musique\(true\)/);
      expect(src).not.toMatch(/autoplay/i);
    }
  });
});
