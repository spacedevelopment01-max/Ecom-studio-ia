// Clap 3.08 (fabrique-videos/kit) : trois styles cartes, avec la vraie Terre vue du ciel (« Tu montes tout ce que je t'ai
// envoyé tu mets tout dans clap et tout dans l'accueil pour que les clients puisse voir », propriétaire, décembre 2026) :
// - « De chaque pays » (chaquepays), « Et si c'était chez toi ? » (cheztoi), « Le dossier d'enquête » (dossier) ;
// - ses règles : aucune présentation, un titre permanent en haut qui dit le sujet, de vrais logos détourés (jamais de photo
//   de gâteau ou de produit) ;
// - une vidéo de démonstration de chacun sur l'accueil du site.
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";

const KIT = path.resolve(import.meta.dirname, "../fabrique-videos/kit");
const THEME = path.resolve(import.meta.dirname, "../fabrique-videos/theme-shopify");
const lire = (f: string) => fs.readFileSync(path.join(KIT, f), "utf8");
type Choix = { CLAP_STYLES: string[][]; CLAP_COMPAT: Record<string, string[]>; CLAP_SUJETS: string[][]; clapVaAvec: (st: string, su: string) => boolean };
const CH = new Function(lire("app/choix.js") + "\nreturn {CLAP_STYLES, CLAP_COMPAT, CLAP_SUJETS, clapVaAvec};")() as Choix;
const NOUVEAUX = ["chaquepays", "cheztoi", "dossier"];
const PY = (code: string) => execFileSync("python3", ["-c", code], { cwd: KIT, encoding: "utf8" });

describe("1. les trois styles cartes", () => {
  it("sont dans la liste, avec leur image, leur recette, leur exemple et leurs briques", () => {
    const ids = CH.CLAP_STYLES.map((x) => x[0]);
    for (const id of NOUVEAUX) {
      expect(ids, id).toContain(id);
      expect(fs.statSync(path.join(KIT, "app/images/styles", `${id}.jpg`)).size, id).toBeGreaterThan(3000);
      expect(fs.existsSync(path.join(KIT, "recettes/styles", `${id}.md`)), id).toBe(true);
      expect(fs.existsSync(path.join(KIT, "exemples/styles", `${id}.tsx`)), id).toBe(true);
    }
    const index = lire("moteur/src/formats/index.ts");
    expect(index).toContain("export * from './satellite'");
    expect(index).toContain("export * from './dossier'");
    expect(lire("exemples/styles/chaquepays.tsx")).toContain("<VoyageSat etapes={ETAPES}");
    expect(lire("exemples/styles/cheztoi.tsx")).toContain("<ChezToi");
    expect(lire("exemples/styles/dossier.tsx")).toContain("<CarteDossier");
    expect(fs.existsSync(path.join(KIT, "moteur/public/cartes/departements.geojson"))).toBe(true);
    for (const f of ["SpecialElite-400.ttf", "LICENCE-SpecialElite.txt", "Oswald-variable.ttf", "OFL-Oswald.txt"]) expect(fs.existsSync(path.join(KIT, "moteur/public/polices", f)), f).toBe(true);
  });
  it("ne se marient qu'aux sujets qui vont avec eux", () => {
    const sujets = new Set(CH.CLAP_SUJETS.map((x) => x[0]));
    for (const id of NOUVEAUX) {
      expect(CH.CLAP_COMPAT[id]?.length, id).toBeGreaterThan(8);
      for (const s of CH.CLAP_COMPAT[id]) expect(sujets.has(s), `${id} : ${s}`).toBe(true);
      expect(lire("recettes/styles.md"), id).toContain(`| \`${id}\` |`);
    }
    expect(CH.clapVaAvec("chaquepays", "cuisine")).toBe(true);
    expect(CH.clapVaAvec("chaquepays", "sport")).toBe(false);   // jamais de logo de club
    expect(CH.clapVaAvec("cheztoi", "etsi")).toBe(true);
    expect(CH.clapVaAvec("dossier", "crimes")).toBe(true);
    expect(CH.clapVaAvec("dossier", "humour")).toBe(false);
  });
  it("les consignes disent les trois règles du propriétaire : pas de présentation, un titre permanent, des images vraies et détourées", () => {
    const c = lire("CLAUDE.md");
    expect(c).toMatch(/chaquepays, cheztoi, dossier[,)]/);
    expect(c).toContain("(`chaquepays`, `cheztoi`, `dossier`)");
    expect(c).toContain("**aucune présentation**");
    expect(c).toContain("**un titre permanent en haut de l'écran**");
    expect(c).toContain("outils/autocollant.py");
    expect(c).toContain("outils/carte.py");
    for (const id of NOUVEAUX) {
      const r = lire(`recettes/styles/${id}.md`);
      expect(r, id).toMatch(/[Aa]ucune présentation/);
      expect(r, id).toMatch(/titre permanent/);
    }
    expect(lire("recettes/styles/chaquepays.md")).toMatch(/Jamais une photo\s+de produit, de paquet, de gâteau/);
    expect(lire("recettes/categories.md")).toContain("seule exception, style `chaquepays` : le vrai logo");
  });
  it("le relecteur reçoit une consigne pour chacun", () => {
    const s = lire("app/serveur.mjs");
    for (const id of NOUVEAUX) expect(s, id).toContain(`if (style === '${id}') return \`Pour `);
  });
});

describe("2. le contrôleur refuse un autocollant qui n'est pas détouré", () => {
  it("un PNG plein (photo carrée) est signalé, un PNG détouré passe", () => {
    const D = fs.mkdtempSync(path.join(os.tmpdir(), "clap-308-"));
    try {
      const sortie = PY(`
import sys, json, pathlib
sys.path.insert(0, 'outils')
from PIL import Image
import verifier
d = pathlib.Path(${JSON.stringify(D)})
(d / 'medias' / 'logos').mkdir(parents=True)
Image.new('RGB', (200, 120), (200, 30, 30)).save(d / 'medias' / 'logos' / 'carre.png')
im = Image.new('RGBA', (200, 120), (0, 0, 0, 0)); im.paste((30, 200, 30, 255), (40, 20, 160, 100)); im.save(d / 'medias' / 'logos' / 'detoure.png')
Image.new('RGB', (50, 50)).save(d / 'medias' / 'logos' / 'photo.jpg')
(d / 'config.json').write_text(json.dumps({'sousTitres': 'bas'}))
P = []
verifier.verifier_style('c', {}, d, 'chaquepays', P)
print(json.dumps(P, ensure_ascii=False))`);
      const P = JSON.parse(sortie.trim().split("\n").pop()!) as { quoi: string }[];
      const quoi = P.map((p) => p.quoi).join(" | ");
      expect(quoi).toContain("carre.png n’est pas détouré");
      expect(quoi).not.toContain("detoure.png");
      expect(quoi).toContain("photo.jpg : les autocollants sont des PNG détourés");
    } finally { fs.rmSync(D, { recursive: true, force: true }); }
  });
});

describe("2 bis. un bâtiment au pied caché se coupe d'un trait droit (--bas-net)", () => {
  it("le bas déchiqueté par des arbres devient une ligne droite, le haut du bâtiment reste entier", () => {
    const r = PY(`
import sys, numpy as np
sys.path.insert(0, 'outils')
import autocollant as A
from PIL import Image
h, w = 400, 600
a = np.zeros((h, w, 4), np.uint8); a[..., :3] = 128
a[100:330, 50:550, 3] = 255            # le bâtiment
for x in range(50, 550, 40): a[260:330, x:x + 18, 3] = 0   # des arbres qui mangent le pied
a[30:100, 280:300, 3] = 255            # la cheminée
out = np.asarray(A.bas_net(Image.fromarray(a)))[..., 3]
bas = out[-1] > 128
print(out.shape[0], round(float(bas[50:550].mean()), 2), int(out[40, 290]), int(out[60, 100]))`).trim().split(" ");
    expect(Number(r[0])).toBeLessThanOrEqual(331);     // coupé au-dessus des arbres ou juste à leur pied
    expect(Number(r[1])).toBeGreaterThan(0.97);       // la dernière ligne est pleine : un trait droit
    expect(Number(r[2])).toBe(255);                   // la cheminée est gardée
    expect(Number(r[3])).toBe(0);                     // le ciel reste transparent
  });
  it("les recettes des trois styles cartes et CLAUDE.md le demandent", () => {
    for (const f of ["recettes/styles/cheztoi.md", "recettes/styles/dossier.md", "recettes/styles/chaquepays.md", "CLAUDE.md"])
      expect(lire(f)).toContain("--bas-net");
    expect(lire("outils/autocollant.py")).toContain("--cadre");
  });
});

describe("3. l'outil des cartes", () => {
  it("refuse une couche trop grande ou une source inconnue, sans rien télécharger", () => {
    const essai = (spec: string) => PY(`
import sys
sys.path.insert(0, 'outils')
import carte
try:
    carte.verifier('x', ${spec}); print('ok')
except SystemExit as e:
    print(e)`).trim();
    expect(essai(`["eox", 13, -5, 9, 51, 42]`)).toContain("trop grande");
    expect(essai(`["google", 5, 0, 10, 50, 40]`)).toContain("source inconnue");
    expect(essai(`["eox", 16, 0, 1, 50, 49]`)).toContain("zoom 16 impossible");
    expect(essai(`["ign", 12, 1.9, 2.9, 49.1, 48.6]`)).toBe("ok");
  });
  it("met les crédits des images libres à côté de la carte", () => {
    const c = lire("outils/carte.py");
    expect(c).toContain("CC BY 4.0");
    expect(c).toContain("Licence Ouverte");
    expect(c).toContain("CREDITS.txt");
  });
});

describe("4. les vidéos sur l'accueil du site", () => {
  const index = JSON.parse(fs.readFileSync(path.join(THEME, "templates/index.json"), "utf8").replace(/^\/\*[\s\S]*?\*\/\s*/, ""));
  const styles = index.sections.styles;
  it("trois cartes dans la galerie des styles, chacune avec son affiche et son aperçu", () => {
    // depuis le 1er janvier 2027, la galerie est rangée par familles : ces trois cartes y sont, sans ordre imposé
    const tete = styles.block_order.map((b: string) => styles.blocks[b].settings).filter((s: { fichier: string }) => /chaquepays|cheztoi|dossier/.test(s.fichier));
    expect(tete.map((s: { fichier: string }) => s.fichier).sort()).toEqual(["v-chaquepays", "v-cheztoi", "v-dossier"]);
    for (const s of tete) {
      expect(s.voix, s.fichier).toContain("(gratuite)");
      expect(fs.existsSync(path.join(THEME, "assets", `${s.fichier}.jpg`)), s.fichier).toBe(true);
      expect(fs.existsSync(path.join(THEME, "assets", `${s.fichier}-apercu.mp4`)), s.fichier).toBe(true);
    }
    expect(styles.settings.etiquette).toMatch(new RegExp(`^\\d+ styles, ${styles.block_order.length} vraies vidéos$`));
  });
  it("aucun sujet des démonstrations ne peut être repris pour un client", () => {
    const sortie = PY(`
import sys
sys.path.insert(0, 'outils')
import etat
for t in ['Les bonbons de chaque pays', 'Et si Tchernobyl était à Paris ?', 'La bête du Gévaudan', 'Le petit-déjeuner de chaque pays']:
    print(etat.sujet_pris(t))`).trim().split("\n");
    expect(sortie).toEqual(["Les bonbons et gâteaux de chaque pays", "Tchernobyl posé sur Paris", "La Bête du Gévaudan", "None"]);
  });
});

describe("5. la version", () => {
  it("Clap passe en 3.08, avec sa note pour le bouton « Mettre à jour »", () => {
    expect(Number(lire("VERSION").trim())).toBeGreaterThanOrEqual(3.08);
    expect(lire("vendeur/notes.txt")).toMatch(/^3\.08 — .*De chaque pays.*Et si c'était chez toi.*Le dossier d'enquête/m);
  });
});
