// Clap 2.35 (fabrique-videos/kit) : 50 sujets (thématiques) en 7 familles, une recherche sans accent ni majuscule, 8 sujets
// au plus par chaîne, des règles propres à certains sujets (œuvres protégées, santé, argent, batailles…) que Clap et son
// contrôleur font respecter, et les 13 anciens identifiants toujours valables (aucune conversion).
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";

const KIT = path.resolve(import.meta.dirname, "../fabrique-videos/kit");
type Choix = {
  CLAP_SUJETS: string[][]; CLAP_FAMILLES: string[][]; CLAP_STYLES: string[][]; CLAP_COMPAT: Record<string, string[]>;
  CLAP_MOTS_CLES: Record<string, string>; CLAP_REGLES_SUJET: Record<string, string>; CLAP_SUJETS_MAX: number;
  clapChercherSujets: (q: string) => string[]; clapSansAccent: (s: string) => string; clapFamille: (s: string) => string | null;
  clapVaAvec: (st: string, su: string) => boolean; clapStyleEstompe: (st: string, su: string[]) => boolean;
  clapEstLibre: (s: string) => boolean; clapNettoyerLibre: (s: unknown) => string; CLAP_LIBRES_MAX: number;
};
const CH = new Function(fs.readFileSync(path.join(KIT, "app/choix.js"), "utf8") +
  "\nreturn {CLAP_SUJETS, CLAP_FAMILLES, CLAP_STYLES, CLAP_COMPAT, CLAP_MOTS_CLES, CLAP_REGLES_SUJET, CLAP_SUJETS_MAX, CLAP_LIBRES_MAX, clapChercherSujets, clapSansAccent, clapFamille, clapVaAvec, clapStyleEstompe, clapEstLibre, clapNettoyerLibre};")() as Choix;
const ANCIENS = ["humour", "histoire", "pourquoi", "etsi", "science", "animaux", "mysteres", "marques", "sketchs", "savais", "astuces", "explique", "peur"];
const PROTEGES = ["cinema", "musique", "jeuxvideo", "livres"];
const py = (code: string, ...args: string[]) => execFileSync("python3", ["-c", code, path.join(KIT, "outils"), ...args], { encoding: "utf8" });

describe("les 52 sujets, en 7 familles (Affaires criminelles depuis 2.98, Politique et institutions depuis 3.29)", () => {
  it("7 familles de 9, 8, 6, 8, 9, 5 et 6 sujets, chacun avec un symbole, un nom, une phrase et des mots-clés", () => {
    expect(CH.CLAP_FAMILLES.map((f) => f[0])).toEqual(["passe", "nature", "monde", "quotidien", "culture", "techno", "rire"]);
    expect(CH.CLAP_FAMILLES.map((f) => CH.CLAP_SUJETS.filter((s) => s[4] === f[0]).length)).toEqual([9, 8, 7, 8, 9, 5, 6]);
    expect(CH.CLAP_SUJETS).toHaveLength(52);
    const ids = CH.CLAP_SUJETS.map((s) => s[0]);
    expect(new Set(ids).size).toBe(52);
    expect(new Set(CH.CLAP_SUJETS.map((s) => s[1])).size).toBe(52);   // jamais deux fois le même symbole
    for (const [id, emoji, nom, phrase, fam] of CH.CLAP_SUJETS) {
      expect(id).toMatch(/^[a-z]+$/);
      expect(emoji.length).toBeGreaterThan(0);
      expect(nom.length).toBeGreaterThan(2);
      expect(phrase.length).toBeGreaterThan(15);
      expect(phrase.length).toBeLessThanOrEqual(80);
      expect(CH.clapFamille(id)).toBe(fam);
      expect(CH.CLAP_MOTS_CLES[id], id).toBeTruthy();
    }
    expect(Object.keys(CH.CLAP_MOTS_CLES).sort()).toEqual([...ids].sort());
    for (const a of ANCIENS) expect(ids).toContain(a);   // les 13 d'avant gardent leur identifiant
    expect(CH.CLAP_SUJETS_MAX).toBe(8);
  });

  it("la recherche ne tient compte ni des accents ni des majuscules, et trouve par le nom, la phrase et les mots-clés", () => {
    expect(CH.clapSansAccent("Égypte, CHÂTEAUX et chefs-d’œuvre")).toBe("egypte chateaux et chefs d oeuvre");
    expect(CH.clapChercherSujets("foot")).toEqual(["sport"]);
    expect(CH.clapChercherSujets("Égypte")).toEqual(["antiquite"]);
    expect(CH.clapChercherSujets("EGYPTE")).toEqual(["antiquite"]);
    expect(CH.clapChercherSujets("égy")).toEqual(["antiquite"]);
    expect(CH.clapChercherSujets("chats")).toEqual(["compagnie"]);   // pas les châteaux du Moyen Âge
    expect(CH.clapChercherSujets("trou noir")).toEqual(["espace"]);
    expect(CH.clapChercherSujets("années 80")).toEqual(["nostalgie"]);
    expect(CH.clapChercherSujets("dieux")).toEqual(["mythes"]);
    expect(CH.clapChercherSujets("Fantômes")).toEqual(["peur"]);
    expect(CH.clapChercherSujets("lois")).toContain("lois");             // par le nom
    expect(CH.clapChercherSujets("grands fonds")).toEqual(["oceans"]);  // par la phrase
    expect(CH.clapChercherSujets("zzzz")).toEqual([]);
    expect(CH.clapChercherSujets("  ")).toHaveLength(52);
  });

  it("chaque sujet va avec au moins deux styles ; les œuvres protégées ne vont avec aucun style en images réelles", () => {
    const ids = CH.CLAP_SUJETS.map((s) => s[0]);
    for (const s of ids) expect(CH.CLAP_STYLES.filter(([st]) => CH.clapVaAvec(st, s)).length, s).toBeGreaterThanOrEqual(2);
    for (const L of Object.values(CH.CLAP_COMPAT)) for (const s of L) expect(ids).toContain(s);
    for (const st of ["reel", "histoire_ecran", "avantapres", "expression", "pov"]) for (const s of PROTEGES) expect(CH.clapVaAvec(st, s), `${st} + ${s}`).toBe(false);
    for (const s of PROTEGES) { expect(CH.clapVaAvec("dessin", s)).toBe(true); expect(CH.clapVaAvec("emojis", s)).toBe(true); }
    // les couples d'avant 2.35 n'ont pas changé
    expect(CH.CLAP_COMPAT.sms).toEqual(["couple", "humour", "sketchs", "peur", "mysteres", "mythes", "contes", "animaux", "espace", "moyenage", "antiquite", "nostalgie", "metiers", "cuisine", "sport", "internet", "etsi"]);   // 3.14 : élargi à la demande du propriétaire
    expect(CH.CLAP_COMPAT.astuce).toEqual(["astuces"]);
    expect(CH.clapVaAvec("avantapres", "humour")).toBe(false);
  });
});

describe("les règles propres à certains sujets", () => {
  it("sont écrites dans la page, dans les recettes, et dans les consignes de Clap", () => {
    for (const s of PROTEGES) expect(CH.CLAP_REGLES_SUJET[s]).toMatch(/Œuvres protégées/);
    expect(CH.CLAP_REGLES_SUJET.corps).toMatch(/jamais de conseil de santé ni de diagnostic/);
    expect(CH.CLAP_REGLES_SUJET.argent).toMatch(/jamais de conseil pour investir.*jamais de promesse de gain/);
    expect(CH.CLAP_REGLES_SUJET.psycho).toMatch(/jamais de conseil médical ou psychologique/);
    expect(CH.CLAP_REGLES_SUJET.couple).toMatch(/jamais de conseil médical ou psychologique/);
    expect(CH.CLAP_REGLES_SUJET.batailles).toMatch(/sans glorifier la violence.*rien de sanglant.*aucune moquerie des victimes/);
    expect(CH.CLAP_REGLES_SUJET.vies).toMatch(/avec respect.*faits vérifiés.*rien d’humiliant/);
    const cat = fs.readFileSync(path.join(KIT, "recettes/categories.md"), "utf8");
    expect(cat).toMatch(/Aucun sujet ne permet un fait divers criminel récent/);
    expect(cat).toMatch(/des dessins faits par Clap et des mots uniquement/);
    expect(cat).toMatch(/8 au plus/);
    const claude = fs.readFileSync(path.join(KIT, "CLAUDE.md"), "utf8");
    expect(claude).toMatch(/52, en 7 familles/);
    expect(claude).not.toMatch(/\(13 : humour/);
    // le serveur donne la règle avec la mise en route et au contrôleur
    const serveur = fs.readFileSync(path.join(KIT, "app/serveur.mjs"), "utf8");
    expect(serveur).toMatch(/regle: CH\.CLAP_REGLES_SUJET\[id\]/);
    expect(serveur).toMatch(/Règle propre à son sujet/);
  });

  it("la relecture du texte avant la voix bloque un conseil (santé, argent) et la violence glorifiée", () => {
    const code = "import sys, json; sys.path.insert(0, sys.argv[1]); import ecriture; print(json.dumps([len(ecriture.regles_sujet(c, t)) for c, t in json.loads(sys.argv[2])]))";
    const cas: [string, string][] = [
      ["argent", "Il a perdu sa fortune en une nuit. Investis maintenant et tu vas gagner gros."],
      ["argent", "En 1923, un pain coûtait des milliards de marks. Il avait choisi d'investir dans le rail."],
      ["corps", "Ton cœur bat cent mille fois par jour. Consulte un médecin si le tien ralentit."],
      ["corps", "Ton nez peut retenir plus de mille odeurs."],
      ["psycho", "Si tu oublies ça, tu es peut-être dépressif."],
      ["batailles", "Le sang giclait partout sur le champ de bataille."],
      ["batailles", "Une armée entière a fui à cause d'un troupeau de chèvres."],
      ["humour", "Investis tout dans les chaussettes."],
    ];
    expect(JSON.parse(py(code, JSON.stringify(cas)))).toEqual([1, 0, 1, 0, 1, 1, 0, 0]);
  });

  it("le contrôle automatique bloque une image réelle dans une vidéo d'œuvres protégées", () => {
    const d = fs.mkdtempSync(path.join(os.tmpdir(), "clap-sujet-"));
    fs.mkdirSync(path.join(d, "medias"));
    fs.writeFileSync(path.join(d, "plans.tsx"), "<Media src=\"medias/affiche.jpg\" />");
    fs.writeFileSync(path.join(d, "medias", "affiche.jpg"), "x");
    const code = "import sys, json, pathlib; sys.path.insert(0, sys.argv[1]); import verifier; d = pathlib.Path(sys.argv[2]); R = []\n" +
      "for c in ('cinema', 'jeuxvideo', 'histoire', None):\n P = []; verifier.verifier_sujet({'categorie': c}, d, P); R.append([p['gravite'] for p in P])\n" +
      "(d / 'medias' / 'affiche.jpg').unlink(); (d / 'plans.tsx').write_text('<Dessin />'); P = []; verifier.verifier_sujet({'categorie': 'livres'}, d, P); R.append(len(P)); print(json.dumps(R))";
    expect(JSON.parse(py(code, d))).toEqual([["bloquant"], ["bloquant"], [], [], 0]);
  });
});

describe("« Mon sujet à moi » : un sujet écrit par le client", () => {
  it("se nettoie (sans balise, 60 caractères au plus), se reconnaît et va avec tous les styles qui racontent", () => {
    expect(CH.CLAP_LIBRES_MAX).toBe(3);
    expect(CH.clapNettoyerLibre("  la pêche   en mer ")).toBe("la pêche en mer");
    expect(CH.clapNettoyerLibre("<b>les trains</b> anciens")).toBe("les trains anciens");
    expect(CH.clapNettoyerLibre("<script>x</script>")).not.toMatch(/[<>]/);
    expect(CH.clapNettoyerLibre("a")).toBe("");
    expect(CH.clapNettoyerLibre(null)).toBe("");
    expect(CH.clapNettoyerLibre("le e-sport et les grands tournois de jeux vidéo dans le monde entier depuis 1990").length).toBeLessThanOrEqual(60);
    expect(CH.clapEstLibre("libre:ab12")).toBe(true);
    expect(CH.clapEstLibre("libre:")).toBe(false);
    expect(CH.clapEstLibre("histoire")).toBe(false);
    for (const [st] of CH.CLAP_STYLES) expect(CH.clapVaAvec(st, "libre:ab12")).toBe(!["illusion", "echappe", "course", "descente", "decoupe", "combat"].includes(st));
    expect(CH.clapStyleEstompe("sms", ["libre:ab12", "histoire"])).toBe(false);   // aucun style estompé à cause de lui
  });

  it("le serveur range les sujets libres à part, 3 au plus, et les compte dans les 8", () => {
    const serveur = fs.readFileSync(path.join(KIT, "app/serveur.mjs"), "utf8");
    expect(serveur).toMatch(/function sujetsLibresValides/);
    expect(serveur).toMatch(/e\.sujets_libres = sujetsLibresValides\(sujets_libres\)/);
    expect(serveur).toMatch(/'libre:' \+ l\.id === x/);
    const page = fs.readFileSync(path.join(KIT, "app/page.html"), "utf8");
    expect(page).toContain("Mon sujet à moi");
    expect(page).toContain("Rien ne correspond ? Écris ton sujet");
    const cat = fs.readFileSync(path.join(KIT, "recettes/categories.md"), "utf8");
    expect(cat).toMatch(/## Les sujets libres/);
    expect(cat).toMatch(/`categorie` = `"libre:<id>"`/);
    expect(cat).toMatch(/ne fabrique rien dessus/);
    expect(fs.readFileSync(path.join(KIT, "CLAUDE.md"), "utf8")).toMatch(/Les sujets libres/);
  });
});

describe("la page et les comptes existants", () => {
  it("l'écran de départ et Coulisses rangent les sujets en familles, avec la recherche et la ligne des choix", () => {
    const page = fs.readFileSync(path.join(KIT, "app/page.html"), "utf8");
    expect(page).toContain("Tape un mot : foot, Égypte, chats…");
    expect(page).toContain("choixSujets('depart')");
    expect(page).toContain("choixSujets('coulisses')");
    expect(page).toMatch(/clapChercherSujets\(q\)/);
    expect(page).toMatch(/L\.size >= CLAP_SUJETS_MAX/);   // 8 au plus, dit à l'utilisateur
    expect(page).not.toContain("pucesCategories");
  });

  it("un compte de 2.34 garde ses thématiques : les 13 anciens identifiants restent valables, rien à convertir", () => {
    const d = fs.mkdtempSync(path.join(os.tmpdir(), "clap-235-"));
    const f = path.join(d, "etat.json");
    const etat = { version_etat: 2, categories: ANCIENS, styles: ["dessin", "quiz"], categories_avant_2_34: ["jeux"],
      idees: [{ id: "i1", titre: "Le hoquet", categorie: "pourquoi", style: "bonhommes" }], plan: [], videos: {}, ordre_videos: [], demandes: [] };
    fs.writeFileSync(f, JSON.stringify(etat));
    expect(execFileSync("python3", [path.join(KIT, "outils/comptes.py"), "migrer", f], { encoding: "utf8" }).trim()).toBe("rien à convertir");
    const e = JSON.parse(fs.readFileSync(f, "utf8"));
    expect(e.categories).toEqual(ANCIENS);
    const ids = new Set(CH.CLAP_SUJETS.map((s) => s[0]));
    for (const c of e.categories) expect(ids.has(c)).toBe(true);
    expect(e.idees[0]).toMatchObject({ categorie: "pourquoi", style: "bonhommes" });
  });

  it("le territoire tiré au hasard reste le même pour un compte existant, et vit à l'intérieur des thématiques", () => {
    // 3.17 : le territoire ne retire plus un sujet, il donne seulement un angle (recettes/demande.md)
    const dem = fs.readFileSync(path.join(KIT, "recettes/demande.md"), "utf8");
    expect(dem).toMatch(/ne retire jamais un sujet : il peut seulement donner un angle/);
    const out = py("import sys, json; sys.path.insert(0, sys.argv[1]); import comptes; print(json.dumps([len(comptes.REGIONS), len(comptes.EPOQUES), len(comptes.DOMAINES), len(set(comptes.DOMAINES))]))");
    const [r, e, dom, uniques] = JSON.parse(out);
    expect(r).toBeGreaterThanOrEqual(4); expect(e).toBeGreaterThanOrEqual(3); expect(dom).toBe(uniques); expect(dom).toBeGreaterThanOrEqual(30);
  });
});
