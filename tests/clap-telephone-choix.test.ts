// Clap 2.34 (fabrique-videos/kit) : les thématiques redeviennent des sujets, les styles se choisissent en images, avec une
// table de ce qui va ensemble (la même dans la page et dans les recettes), la migration des quatre anciennes thématiques, et
// Clap complet sur le téléphone, protégé par le code secret (jeton de session lié au code).
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
// @ts-expect-error module JavaScript du kit, sans types
import * as ACCES from "../fabrique-videos/kit/app/acces.mjs";

const KIT = path.resolve(import.meta.dirname, "../fabrique-videos/kit");
type Choix = {
  CLAP_SUJETS: string[][]; CLAP_STYLES: string[][]; CLAP_SANS_SUJET: string[]; CLAP_COMPAT: Record<string, string[]>;
  CLAP_ANCIENNES: Record<string, string[]>;
  clapVaAvec: (st: string, su: string) => boolean; clapStyleEstompe: (st: string, su: string[]) => boolean;
  clapSujetEstompe: (su: string, st: string[]) => boolean; clapIncoherences: (su: string[], st: string[]) => { style?: string; sujet?: string }[];
};
const CH = new Function(fs.readFileSync(path.join(KIT, "app/choix.js"), "utf8") +
  "\nreturn {CLAP_SUJETS, CLAP_STYLES, CLAP_SANS_SUJET, CLAP_COMPAT, CLAP_ANCIENNES, clapVaAvec, clapStyleEstompe, clapSujetEstompe, clapIncoherences};")() as Choix;
// depuis 2.35 : 50 sujets en 7 familles, 51 depuis 2.98 (Affaires criminelles) (les 13 d'avant gardent leur identifiant ; détail : clap-sujets-50.test.ts)
const SUJETS = ["histoire", "mysteres", "peur", "nostalgie", "vies", "antiquite", "moyenage", "batailles", "crimes",
  "science", "espace", "animaux", "corps", "volcans", "oceans", "dinos", "plantes",
  "pays", "lois", "politique", "langues", "villes", "lieux", "metiers",
  "pourquoi", "astuces", "cuisine", "argent", "psycho", "couple", "fabrique", "compagnie",
  "cinema", "musique", "jeuxvideo", "sport", "mode", "art", "livres", "mythes", "contes",
  "techno", "marques", "internet", "voitures", "aviation",
  "humour", "sketchs", "savais", "records", "etsi", "explique"];

describe("les thématiques (sujets) et les styles (formes)", () => {
  it("52 sujets (Politique et institutions en 3.29), sans les quatre anciennes formes, et 39 styles avec chacun une vraie image (le présentateur depuis 2.52, quatre de plus en 3.00, trois cartes en 3.08, la découpe en 3.11, le pourquoi du quotidien et les pixels en 3.18, le graphique animé en 3.26, le décryptage en 3.29, la grande descente en 3.34)", () => {
    expect(CH.CLAP_SUJETS.map((x) => x[0])).toEqual(SUJETS);
    for (const vieux of ["hypnotique", "jeux", "duels", "competitions"]) expect(SUJETS).not.toContain(vieux);
    expect(CH.CLAP_STYLES).toHaveLength(39);
    const vues = new Set<string>();
    for (const [id] of CH.CLAP_STYLES) {
      const f = path.join(KIT, "app/images/styles", `${id}.jpg`);
      const b = fs.readFileSync(f);
      expect(b.length).toBeLessThan(32000);
      const empreinte = b.toString("base64").slice(-200);
      expect(vues.has(empreinte)).toBe(false); // jamais deux fois la même image
      vues.add(empreinte);
    }
    expect(fs.existsSync(path.join(KIT, "app/images/thematiques"))).toBe(false);
    expect(fs.readFileSync(path.join(KIT, "app/page.html"), "utf8")).not.toContain("images/thematiques");
  });

  it("la table de compatibilité des recettes dit exactement la même chose que celle de la page", () => {
    const md = fs.readFileSync(path.join(KIT, "recettes/styles.md"), "utf8");
    const partie = md.slice(md.indexOf("## Quels sujets pour quel style"));
    const lignes = partie.split("\n").filter((l) => /^\| `[a-z_]+` \|/.test(l));
    const table: Record<string, string[]> = {};
    for (const l of lignes) { const [, st, su] = l.split("|").map((x) => x.trim()); table[st.replace(/`/g, "")] = [...su.matchAll(/`([a-z_]+)`/g)].map((m) => m[1]); }
    expect(table).toEqual(CH.CLAP_COMPAT);
    expect(Object.keys(table).sort()).toEqual(CH.CLAP_STYLES.map((x) => x[0]).sort());
    for (const L of Object.values(table)) for (const s of L) expect(SUJETS).toContain(s);
    // les recettes des catégories listent les 52 sujets, dans le même ordre
    const cat = fs.readFileSync(path.join(KIT, "recettes/categories.md"), "utf8");
    const ids = [...cat.matchAll(/^\| `([a-z]+)` \|/gm)].map((m) => m[1]);
    expect(ids).toEqual(SUJETS);
  });

  it("estompe ce qui ne va pas ensemble, et laisse les styles sans sujet sans thématique", () => {
    expect(CH.CLAP_SANS_SUJET.sort()).toEqual(["combat", "course", "decoupe", "descente", "echappe", "illusion"]);
    expect(CH.clapVaAvec("course", "histoire")).toBe(false);
    expect(CH.clapStyleEstompe("course", ["histoire"])).toBe(false); // « pas besoin de thématique », jamais estompé
    expect(CH.clapStyleEstompe("avantapres", ["humour"])).toBe(true);
    expect(CH.clapStyleEstompe("avantapres", ["humour", "histoire"])).toBe(false);
    expect(CH.clapStyleEstompe("quiz", [])).toBe(false);
    expect(CH.clapSujetEstompe("humour", ["avantapres"])).toBe(true);
    expect(CH.clapSujetEstompe("histoire", ["illusion"])).toBe(true);
    expect(CH.clapSujetEstompe("sketchs", ["sms", "illusion"])).toBe(false);
    expect(CH.clapIncoherences(["histoire", "animaux"], ["quiz", "carte"])).toEqual([]);
    expect(CH.clapIncoherences(["humour"], ["avantapres", "sms"])).toEqual([{ style: "avantapres", sujets: ["humour"] }]);
    expect(CH.clapIncoherences([], ["illusion", "course"])).toEqual([]); // une chaîne sans thématique, seulement des styles sans sujet
    // chaque sujet a au moins deux styles qui vont avec lui
    for (const s of SUJETS) expect(CH.CLAP_STYLES.filter(([st]) => CH.clapVaAvec(st, s)).length).toBeGreaterThanOrEqual(2);
  });

  it("convertit les quatre anciennes thématiques en styles préférés, sans rien perdre, une seule fois", () => {
    const d = fs.mkdtempSync(path.join(os.tmpdir(), "clap-migration-"));
    const f = path.join(d, "etat.json");
    const etat = {
      version_etat: 2, categories: ["histoire", "hypnotique", "jeux", "duels", "competitions"], styles: ["dessin", "quiz"],
      idees: [{ id: "i1", titre: "Course des pays", categorie: "competitions" }, { id: "i2", titre: "Le hoquet", categorie: "pourquoi", style: "bonhommes" }],
      plan: [{ jour: 1, heure: "18h30", titre: "Spirale", categorie: "hypnotique", style: "echappe" }], videos: {}, ordre_videos: [], demandes: [],
    };
    fs.writeFileSync(f, JSON.stringify(etat));
    const sortie = execFileSync("python3", [path.join(KIT, "outils/comptes.py"), "migrer", f], { encoding: "utf8" }).trim();
    expect(sortie).toBe("converti");
    const e = JSON.parse(fs.readFileSync(f, "utf8"));
    expect(e.categories).toEqual(["histoire"]);
    expect(e.styles).toEqual(["dessin", "quiz", "illusion", "echappe", "emojis", "preferes", "vraifaux", "duel", "avantapres", "chiffres", "course"]);
    expect(e.categories_avant_2_34).toEqual(["competitions", "duels", "hypnotique", "jeux"]);
    expect(e.idees[0]).toMatchObject({ categorie_avant: "competitions", style: "course" });
    expect(e.idees[0].categorie).toBeUndefined();
    expect(e.idees[1]).toMatchObject({ categorie: "pourquoi", style: "bonhommes" });
    expect(e.plan[0]).toMatchObject({ categorie_avant: "hypnotique", style: "echappe" });
    expect(fs.existsSync(path.join(d, "etat-avant-2.34.json"))).toBe(true);
    // les mêmes correspondances que la page (app/choix.js)
    const py = execFileSync("python3", ["-c", "import sys, json; sys.path.insert(0, sys.argv[1]); import comptes; print(json.dumps(comptes.ANCIENNES_CATEGORIES))", path.join(KIT, "outils")], { encoding: "utf8" });
    expect(JSON.parse(py)).toEqual(CH.CLAP_ANCIENNES);
    expect(execFileSync("python3", [path.join(KIT, "outils/comptes.py"), "migrer", f], { encoding: "utf8" }).trim()).toBe("rien à convertir");
  });
});

describe("Clap complet sur le téléphone, protégé par le code secret", () => {
  const req = (h: Record<string, string>, method = "GET") => ({ method, headers: h });
  const cle = "cle-de-cet-ordinateur", code = "AbCdEf123456";

  it("n'ouvre qu'avec le jeton du code actuel ; un nouveau code coupe les anciens téléphones", () => {
    const jeton = ACCES.jetonSession(cle, code);
    expect(jeton).not.toContain(code);
    expect(ACCES.sessionOk(req({ cookie: `autre=1; clap_tel=${jeton}` }), cle, code)).toBe(true);
    expect(ACCES.sessionOk(req({}), cle, code)).toBe(false);
    expect(ACCES.sessionOk(req({ cookie: "clap_tel=faux" }), cle, code)).toBe(false);
    expect(ACCES.sessionOk(req({ cookie: `clap_tel=${jeton}` }), cle, "NouveauCode99")).toBe(false);
    expect(ACCES.codeOk(code, code)).toBe(true);
    expect(ACCES.codeOk("AbCdEf123457", code)).toBe(false);
    expect(ACCES.codeOk(code, undefined)).toBe(false);
    const c = ACCES.poserCookie(cle, code);
    expect(c).toContain("HttpOnly");
    expect(c).toContain("SameSite=Strict");
    expect(c).toContain(`clap_tel=${jeton}`);
  });

  it("refuse les autres noms d'hôte et les actions venues d'un autre site", () => {
    const ips = ["127.0.0.1", "192.168.1.20"];
    expect(ACCES.hoteOk("192.168.1.20:4318", 4318, ips)).toBe(true);
    expect(ACCES.hoteOk("mon-mac.local:4318", 4318, ips)).toBe(true);
    expect(ACCES.hoteOk("site-piege.example:4318", 4318, ips)).toBe(false);
    expect(ACCES.hoteOk("192.168.1.20:4317", 4318, ips)).toBe(false);
    expect(ACCES.origineOk(req({ host: "192.168.1.20:4318", origin: "http://192.168.1.20:4318" }, "POST"))).toBe(true);
    expect(ACCES.origineOk(req({ host: "192.168.1.20:4318", origin: "http://site-piege.example" }, "POST"))).toBe(false);
    expect(ACCES.origineOk(req({ host: "192.168.1.20:4318", "sec-fetch-site": "cross-site" }, "POST"))).toBe(false);
    expect(ACCES.origineOk(req({ host: "192.168.1.20:4318", origin: "http://site-piege.example" }, "GET"))).toBe(true);
  });

  it("garde les clés, la licence, quitter et la mise à jour pour l'ordinateur, et fait confirmer les décisions", () => {
    for (const r of ["POST /api/cle", "POST /api/licence", "POST /api/licence/liberer", "POST /api/quitter", "POST /api/maj", "POST /api/telephone", "GET /api/recette", "POST /api/claude/code"])
      expect(ACCES.ORDINATEUR_SEULEMENT.has(r)).toBe(true);
    for (const r of ["GET /api/etat", "POST /api/demande", "POST /api/pilote", "POST /api/publiee"]) expect(ACCES.ORDINATEUR_SEULEMENT.has(r)).toBe(false);
    expect(ACCES.confirmationManquante("POST /api/demande", { type: "payer_voix", video: "v" })).toBe(true);
    expect(ACCES.confirmationManquante("POST /api/demande", { type: "payer_voix", video: "v", confirme: true })).toBe(false);
    expect(ACCES.confirmationManquante("POST /api/demande", { type: "publier", video: "v" })).toBe(true);
    expect(ACCES.confirmationManquante("POST /api/demande", { type: "message", message: "salut" })).toBe(false);
    expect(ACCES.confirmationManquante("POST /api/pilote", { actif: false })).toBe(true);
    expect(ACCES.confirmationManquante("POST /api/pilote", { actif: true, confirme: true })).toBe(false);
    // la page d'entrée et la page de refus ne montrent aucune donnée
    expect(ACCES.PAGE_REFUS).not.toMatch(/api\//);
    expect(ACCES.PAGE_ENTREE("/#plateau")).toContain('location.replace("/#plateau")');
  });
});
