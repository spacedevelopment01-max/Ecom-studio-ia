// Clap 2.37 (fabrique-videos/kit) : la fenêtre à elle de Clap sous Windows (Clap.exe), et plus jamais une page bloquée sur
// « Clap s'ouvre… » parce qu'une ancienne version de Clap est restée ouverte pendant une installation.
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync, spawnSync } from "node:child_process";

const KIT = path.resolve(import.meta.dirname, "../fabrique-videos/kit");
const lire = (f: string) => fs.readFileSync(path.join(KIT, f), "utf8");
const mcs = spawnSync("sh", ["-c", "command -v mcs"]).status === 0;

describe("la version que Clap fait vraiment tourner", () => {
  it("le serveur la lit à son démarrage et la donne à /api/ping (une installation par-dessus ne la change pas)", () => {
    const s = lire("app/serveur.mjs");
    expect(s).toMatch(/const VERSION_LANCEE = versionClap\(\);/);
    expect(s).toMatch(/'GET \/api\/ping'[^\n]*lancee: VERSION_LANCEE/);
  });

  it("le lanceur Windows arrête une autre version restée ouverte avant de démarrer la bonne", () => {
    const l = lire("lanceurs/lanceur.ps1");
    const etape3 = l.slice(l.indexOf("# 3. Clap tourne déjà"), l.indexOf("# 4. tout est-il installé"));
    expect(etape3).toMatch(/\$lancee = VersionLancee/);
    expect(etape3).toMatch(/\$lancee -eq \$attendue/);
    expect(etape3).toMatch(/ArreterClap/);
    expect(l).toMatch(/function ArreterClap[\s\S]*api\/quitter/);
    // jamais un autre programme : seulement le serveur de Clap
    expect(l).toMatch(/CommandLine -like "\*serveur\.mjs\*--chef\*"/);
  });

  it("l'installation ferme le Clap ouvert avant de copier la nouvelle version", () => {
    const i = lire("installer.ps1");
    const copie = i.indexOf('& robocopy.exe "$SRC" "$CLAP"');
    const fermer = i.indexOf("Je ferme le Clap ouvert");
    expect(fermer).toBeGreaterThan(0);
    expect(fermer).toBeLessThan(copie);
  });

  it("le lanceur Mac lit la version lancée dans la réponse de Clap", () => {
    const l = lire("lanceurs/lanceur.sh");
    const ligne = l.split("\n").find((x) => x.includes('lancee="$(curl'))!;
    const expr = ligne.match(/sed -n '([^']+)'/)![1];
    const lu = (json: string) => execFileSync("sed", ["-n", expr], { input: json }).toString().trim();
    expect(lu('{"clap":true,"version":"2.37","lancee":"2.37"}')).toBe("2.37");
    expect(lu('{"clap":true,"version":"2.37"}')).toBe("");   // un Clap d'avant 2.37 : à redémarrer
    execFileSync("bash", ["-n", path.join(KIT, "lanceurs/lanceur.sh")]);
  });
});

describe("la page ne reste jamais sur « Clap s'ouvre… »", () => {
  const p = lire("app/page.html");
  it("un garde-fou indépendant du reste de la page prend le relais au bout de 20 secondes", () => {
    const debut = p.indexOf('<main id="contenu">');
    const garde = p.slice(debut, p.indexOf("</script>", debut));
    expect(garde).toMatch(/querySelector\('\[data-ouverture\]'\)/);   // 3.33 : son repère à elle (rejoué dans clap-333-refonte)
    expect(garde).toMatch(/20000/);
    expect(garde).toMatch(/location\.reload\(\)/);
  });
  it("la demande de l'état a un délai, et la page se recharge quand une autre version répond", () => {
    expect(p).toMatch(/fetch\('\/api\/etat\?video='[^\n]*AbortSignal\.timeout/);
    expect(p).toMatch(/qui = E\.lancee \|\| E\.version; if \(qui && versionVue && qui !== versionVue\) \{ location\.reload\(\)/);
  });
});

describe("la fenêtre de Clap sous Windows (Clap.exe)", () => {
  it("le serveur l'ouvre quand elle existe, et garde Edge sinon", () => {
    const s = lire("app/serveur.mjs");
    expect(s).toMatch(/path\.join\(RACINE, 'systeme', 'fenetre-clap', 'Clap\.exe'\)/);
    expect(s).toMatch(/function ouvrirEdge\(\)/);
  });

  it("les raccourcis la visent, et ne touchent jamais un autre programme nommé Clap", () => {
    const r = lire("lanceurs/raccourcis.ps1");
    expect(r).toMatch(/lanceurs\\fenetre\.ps1/);
    expect(r).toMatch(/function EstAClap/);
    expect(r).toMatch(/\$s\.TargetPath = \$cible/);
  });

  it("les fichiers PowerShell gardent leur marque UTF-8 (Windows PowerShell lit mal les accents sans elle)", () => {
    for (const f of ["lanceurs/fenetre.ps1", "lanceurs/raccourcis.ps1", "lanceurs/lanceur.ps1", "installer.ps1"]) {
      const b = fs.readFileSync(path.join(KIT, f));
      expect([b[0], b[1], b[2]], f).toEqual([0xef, 0xbb, 0xbf]);
    }
  });

  it("dit au moteur d'affichage où est son fichier de liaison (sans quoi il ne le trouve pas : vu sur un vrai Windows)", () => {
    const c = lire("lanceurs/fenetre/Clap.cs");
    const ici = c.indexOf("CoreWebView2Environment.SetLoaderDllFolderPath(loader)");
    expect(ici).toBeGreaterThan(0);
    expect(ici).toBeLessThan(c.indexOf("CoreWebView2Environment.CreateAsync"));
    expect(lire("lanceurs/fenetre.ps1")).toMatch(/runtimes\\win-\$a\\native/);
  });

  it("les fichiers du moteur d'affichage sont livrés pour les trois sortes de processeurs", () => {
    for (const f of ["Microsoft.Web.WebView2.Core.dll", "Microsoft.Web.WebView2.WinForms.dll", "x64/WebView2Loader.dll", "x86/WebView2Loader.dll", "arm64/WebView2Loader.dll", "LICENCE-WebView2.txt"])
      expect(fs.existsSync(path.join(KIT, "lanceurs/fenetre/lib", f)), f).toBe(true);
  });

  it.skipIf(!mcs)("se compile avec le C# 5 du compilateur livré avec Windows", () => {
    const d = fs.mkdtempSync(path.join(os.tmpdir(), "clap-fenetre-"));
    const lib = path.join(KIT, "lanceurs/fenetre/lib");
    execFileSync("mcs", ["-langversion:5", "-target:winexe", `-out:${path.join(d, "Clap.exe")}`, "-r:System.Windows.Forms.dll", "-r:System.Drawing.dll",
      `-r:${path.join(lib, "Microsoft.Web.WebView2.Core.dll")}`, `-r:${path.join(lib, "Microsoft.Web.WebView2.WinForms.dll")}`,
      `-win32icon:${path.join(KIT, "app/images/clap.ico")}`, path.join(KIT, "lanceurs/fenetre/Clap.cs")], { stdio: "pipe" });
    expect(fs.statSync(path.join(d, "Clap.exe")).size).toBeGreaterThan(5000);
    fs.rmSync(d, { recursive: true, force: true });
  });
});

describe("le thème clair et sombre", () => {
  const p = lire("app/page.html");
  it("est posé avant le premier affichage, retenu, et suit l'ordinateur en automatique", () => {
    const tete = p.slice(0, p.indexOf("<style>"));
    expect(tete).toMatch(/localStorage\.getItem\('clap-theme'\)/);
    expect(tete).toMatch(/prefers-color-scheme: dark/);
    expect(tete).toMatch(/dataset\.theme = effectif/);
    expect(p).toMatch(/:root\[data-theme="clair"\] \{/);
    expect(p).toMatch(/function panneauApparence\(\)/);
  });
  it("la fenêtre Windows reçoit le thème pour colorer sa barre de titre (plus jamais la barre blanche)", () => {
    expect(p).toMatch(/chrome\.webview\.postMessage\('theme:' \+ effectif\)/);
    const c = lire("lanceurs/fenetre/Clap.cs");
    expect(c).toMatch(/DwmSetWindowAttribute\(Handle, 35, ref fond, 4\)/);
    expect(c).toMatch(/t == "theme:clair" \|\| t == "theme:sombre"/);
  });
});

describe("la bande-annonce : 3 vidéos proposées, le client en tourne une, deux ou trois", () => {
  const p = lire("app/page.html"), s = lire("app/serveur.mjs");
  it("chaque vidéo proposée a son bouton, toutes gardées au départ, jamais aucune", () => {
    expect(p).toMatch(/data-a="garderPremiere"/);
    expect(p).toMatch(/function gardees\(ba\)/);
    expect(p).toMatch(/Garde au moins une vidéo pour lancer ta chaîne\./);
    expect(p).toMatch(/demander\('tourner_chaine', \{premieres: gardees\(ba\)/);
  });
  it("le serveur ne tourne que celles-là, refuse aucune, et garde les autres dans les idées", () => {
    const f = s.slice(s.indexOf("tourner_chaine(c, d)"), s.indexOf("tourner_chaine(c, d)") + 4000);
    expect(f).toMatch(/d\.premieres\.includes\(k\)/);
    expect(f).toMatch(/!P3\.length/);
    expect(f).toMatch(/reserve: true/);
  });
  it("en thème clair, la bande de tournage et la bande-annonce deviennent claires", () => {
    expect(p).not.toMatch(/\[data-theme="clair"\] \.bande, \[data-theme="clair"\] \.annonce \{ --craie-texte: var\(--craie\); --texte/);
    expect(p).toMatch(/\[data-theme="clair"\] \{ --film: #ebe7dd \}/);
    expect(p).toMatch(/\.plaque\.emoji::after \{ content: "image à venir"/);
  });
});

describe("le story-board d'une vidéo montée montre ses vraies images", () => {
  it("chaque plan trouve son moment dans le minutage, même si un nombre s'écrit en chiffres", () => {
    const code = [
      "import sys, json; sys.path.insert(0, 'outils'); import apercus_plans as a",
      "m = {'mots': [{'w': w, 's': s} for w, s in [('Bonsoir', 0.0), ('à', 0.4), ('tous,', 0.6), ('20', 1.5), ('personnes', 1.8), ('regardent.', 2.1), ('C’est', 3.0), ('fini.', 3.3)]]}",
      "print(json.dumps(a.debuts(['Bonsoir à tous,', 'Vingt personnes regardent.', 'C’est fini.'], m, 4.0)))",
    ].join("\n");
    const r = execFileSync("python3", ["-c", code], { cwd: KIT }).toString().trim();
    expect(JSON.parse(r)).toEqual([0, 1.5, 3]);
  });
  it("le serveur pose les images après le montage, une vidéo à la fois, et les refait si la vidéo est remontée", () => {
    const s = lire("app/serveur.mjs");
    expect(s).toMatch(/async function apercusPlans\(\)/);
    expect(s).toMatch(/outils', 'apercus_plans\.py'/);
    expect(s).toMatch(/vv\.apercus_plans = sig/);
  });
});

describe("nouvelle prise sans sujet, et noms de chaîne jamais déjà pris", () => {
  it("le sujet est facultatif : sans lui, Clap le choisit dans les thématiques", () => {
    const p = lire("app/page.html");
    expect(p).not.toMatch(/Écris d’abord ton sujet\./);
    expect(p).toMatch(/sujet: s \|\| null, choisi_par_clap: !s/);
    expect(lire("CLAUDE.md")).toMatch(/\*\*Sans idée ni sujet\*\* \(`sujet` = null, `choisi_par_clap` = true/);
  });
  it("chaque nom proposé est vérifié libre (YouTube, TikTok, chaînes de l'ordinateur)", () => {
    const c = lire("CLAUDE.md");
    expect(c).toMatch(/\*\*jamais un nom déjà pris\*\* : avant de les écrire, lance `python3 outils\/noms\.py/);
    const r = execFileSync("python3", ["-c", "import sys; sys.path.insert(0, 'outils'); import noms; print(noms.simple('Minuit Moins-Une !'))"], { cwd: KIT }).toString().trim();
    expect(r).toBe("minuitmoinsune");
  });
});

