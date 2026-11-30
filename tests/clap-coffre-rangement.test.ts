// Clap 2.32 (fabrique-videos/kit) : le coffre des recettes (chiffrées, ouvertes en mémoire avec la clé d'une offre) et le
// rangement d'une installation d'avant 2.32 dans le dossier caché « .clap », sans rien perdre.
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
// @ts-expect-error module JavaScript du kit, sans types
import { sceller, ouvrir, cleOffre, empreinteOffre, sceller1, desceller1, creerRecettes } from "../fabrique-videos/kit/app/coffre.mjs";

const KIT = path.resolve(import.meta.dirname, "../fabrique-videos/kit");
const dossierNeuf = () => fs.mkdtempSync(path.join(os.tmpdir(), "clap-essai-"));

describe("le coffre des recettes", () => {
  const textes = { "CLAUDE.md": "# Consignes\nTu fais tourner Clap.", "recettes/ecriture.md": "# Écrire\nUne accroche.", "recettes/styles/peur.md": "# Peur" };

  it("ne s'ouvre qu'avec la clé d'une offre qui y a droit", () => {
    const f: Buffer = sceller(textes, ["offre-createur", "offre-pilote"]);
    expect(ouvrir(f, cleOffre("offre-createur"))).toEqual(textes);
    expect(ouvrir(f, cleOffre("offre-pilote"))).toEqual(textes);
    expect(ouvrir(f, cleOffre(""))).toBeNull();
    expect(ouvrir(f, cleOffre("autre"))).toBeNull();
    expect(f.toString("latin1")).not.toContain("Tu fais tourner");
  });

  it("range l'empreinte d'une offre, jamais son identifiant, et scelle l'identifiant à un ordinateur", () => {
    expect(empreinteOffre("offre-pilote")).toMatch(/^[0-9a-f]{64}$/);
    expect(empreinteOffre("offre-pilote")).not.toContain("offre-pilote");
    const s = sceller1("offre-pilote", "ordinateur-1");
    expect(desceller1(s, "ordinateur-1")).toBe("offre-pilote");
    expect(desceller1(s, "ordinateur-2")).toBeNull();
  });

  it("donne les recettes par leur nom, seulement avec la licence active", () => {
    const d = dossierNeuf();
    fs.writeFileSync(path.join(d, "recettes.clap"), sceller(textes, ["offre-pilote"]));
    let cle: Buffer | null = null;
    const R = creerRecettes({ RACINE: d, cle: () => cle, modules: () => [], cleModule: () => null });
    expect(R.etat()).toBe("fermees");
    expect(R.texte("recettes/ecriture.md")).toBeNull();
    cle = cleOffre("offre-pilote");
    expect(R.etat()).toBe("ok");
    expect(R.texte("ecriture")).toBe(textes["recettes/ecriture.md"]);
    expect(R.texte("styles/peur")).toBe(textes["recettes/styles/peur.md"]);
    expect(R.texte("../../etc/passwd")).toBeNull();
    expect(R.consignesClaude()).toBe(textes["CLAUDE.md"]);
    expect(R.noms()).toContain("recettes/styles/peur.md");
  });

  it("lit les recettes en clair dans la copie du vendeur, mais pas un dossier recettes vidé par une mise à jour", () => {
    const d = dossierNeuf();
    fs.mkdirSync(path.join(d, "recettes"));
    fs.writeFileSync(path.join(d, "recettes.clap"), sceller(textes, [""]));
    const R = creerRecettes({ RACINE: d, cle: () => cleOffre(""), modules: () => [], cleModule: () => null });
    expect(R.etat()).toBe("ok");
    fs.writeFileSync(path.join(d, "recettes", "tons.md"), "# Tons");
    expect(R.etat()).toBe("clair");
    expect(R.texte("tons")).toBe("# Tons");
  });
});

describe("le rangement d'une installation 2.31 dans « .clap »", () => {
  it("garde les données et les outils installés, et prend le nouveau code", () => {
    const c = dossierNeuf();
    const ecrire = (r: string, t: string) => { fs.mkdirSync(path.dirname(path.join(c, r)), { recursive: true }); fs.writeFileSync(path.join(c, r), t); };
    // l'ancienne installation, tout à la racine
    ecrire("app/serveur.mjs", "ancien code"); ecrire("VERSION", "2.31");
    ecrire("donnees/reglages.json", "mes réglages"); ecrire("donnees/cle-elevenlabs.txt", "ma clé");
    ecrire("donnees/comptes/ma-chaine/videos/v1/voix.mp3", "voix payée"); ecrire("donnees/etat-depart.json", "ancien modèle");
    ecrire("systeme/python/pyvenv.cfg", `home = ${path.join(c, "systeme", "pythons", "bin")}\n`);
    ecrire("moteur/node_modules/remotion/index.js", "module installé"); ecrire("moteur/src/scene.tsx", "ancienne scène");
    ecrire("Lis-moi.txt", "à moi"); ecrire("mes-notes.txt", "à moi aussi");
    // la nouvelle version déjà décompressée dans .clap
    ecrire(".clap/app/serveur.mjs", "nouveau code"); ecrire(".clap/VERSION", "2.32");
    ecrire(".clap/donnees/reglages.json", "réglages par défaut"); ecrire(".clap/donnees/etat-depart.json", "nouveau modèle");
    ecrire(".clap/moteur/src/scene.tsx", "nouvelle scène");
    execFileSync("python3", [path.join(KIT, "outils", "mise_a_jour.py"), "--migrer", c]);
    const lire = (r: string) => fs.readFileSync(path.join(c, ".clap", r), "utf8");
    expect(lire("app/serveur.mjs")).toBe("nouveau code");
    expect(lire("VERSION")).toBe("2.32");
    expect(lire("donnees/reglages.json")).toBe("mes réglages");
    expect(lire("donnees/cle-elevenlabs.txt")).toBe("ma clé");
    expect(lire("donnees/comptes/ma-chaine/videos/v1/voix.mp3")).toBe("voix payée");
    expect(lire("donnees/etat-depart.json")).toBe("nouveau modèle");
    expect(lire("moteur/node_modules/remotion/index.js")).toBe("module installé");
    expect(lire("moteur/src/scene.tsx")).toBe("nouvelle scène");
    expect(lire("systeme/python/pyvenv.cfg")).toContain(path.join(c, ".clap", "systeme", "pythons"));
    for (const n of ["app", "donnees", "systeme", "moteur", "VERSION"]) expect(fs.existsSync(path.join(c, n))).toBe(false);
    // jamais un fichier de l'utilisateur
    expect(fs.readFileSync(path.join(c, "mes-notes.txt"), "utf8")).toBe("à moi aussi");
    // relancé : rien ne bouge
    execFileSync("python3", [path.join(KIT, "outils", "mise_a_jour.py"), "--migrer", c]);
    expect(lire("donnees/reglages.json")).toBe("mes réglages");
  });
});
