// Clap 2.42 (fabrique-videos/kit) : « Créer mes réseaux » : les comptes se créent à la main (les réseaux l'exigent), mais Clap
// prépare tout (liens, étapes, nom, pseudo, présentations à copier) et dessine gratuitement la photo de profil et la bannière.
import { afterAll, describe, expect, it } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { guetter, lueurs, navigateur, ouvrirMoteur } from "./clap-navigateur";

const KIT = path.resolve(import.meta.dirname, "../fabrique-videos/kit");
const lire = (f: string) => fs.readFileSync(path.join(KIT, f), "utf8");

describe("Créer mes réseaux", () => {
  it("le moteur sait faire une photo de profil 800 × 800 et une bannière YouTube 2560 × 1440", () => {
    const r = lire("moteur/src/Root.tsx");
    expect(r).toMatch(/<Still id="Profil" component=\{Apercu\} width=\{800\} height=\{800\} \/>/);
    expect(r).toMatch(/<Still id="Banniere" component=\{Apercu\} width=\{2560\} height=\{1440\} \/>/);
    expect(lire("outils/apercu.py")).toMatch(/\{'profil': 'Profil', 'banniere': 'Banniere'\}/);
  });
  it("Clap a sa consigne (gratuite, zone visible de la bannière, images regardées) et la page son guide", () => {
    const c = lire("CLAUDE.md");
    expect(c).toMatch(/\| `images_reseaux` \| \*\*La photo de profil et la bannière YouTube de la chaîne, gratuites\*\*/);
    expect(c).toMatch(/1546 × 423 au centre/);
    const p = lire("app/page.html");
    expect(p).toMatch(/function panneauReseaux\(\)/);
    for (const u of ["https://www.youtube.com/create_channel", "https://www.tiktok.com/signup", "https://www.instagram.com/accounts/emailsignup/"]) expect(p).toContain(u);
    expect(p).toMatch(/data-a="imagesReseaux"/);
    expect(lire("app/serveur.mjs")).toMatch(/'POST \/api\/reseau-cree'/);
  });
});

describe("des images belles, pas de simples dessins", () => {
  it("les polices d'une identité sont chargées, les exemples de niveau existent, et Clap note ses images (8 sur 10 au moins)", () => {
    expect(lire("moteur/src/Root.tsx")).toMatch(/const POLICES_MARQUE/);
    expect(fs.existsSync(path.join(KIT, "exemples/reseaux/profil-exemple.tsx"))).toBe(true);
    expect(fs.existsSync(path.join(KIT, "exemples/reseaux/banniere-exemple.tsx"))).toBe(true);
    const c = lire("CLAUDE.md");
    expect(c).toMatch(/\*\*Elles doivent être belles\*\*/);
    expect(c).toMatch(/jamais pour les recopier/);
    expect(c).toMatch(/ne garde que celles notées 8 ou plus/);
  });
});

// 3.34 : « Amélioration ne veux pas dire juste mettre des halo lumineux en arrière plan » : les deux exemples étaient des dessins plats avec halo et lueur
describe("les exemples d'images de réseaux : de la vraie matière, sans halo", () => {
  it("la consigne donne la matière et ne met pas un halo, une lueur ou un rayon par habitude", () => {
    const ligne = lire("CLAUDE.md").split("\n").find((l) => l.startsWith("- **Elles doivent être belles**"))!, partie = lire("CLAUDE.md").split("## Demande `images_reseaux`")[1].split("\n## ")[0], fichier = partie.match(/n'importe que ([^)]+)\)/)![1];
    expect(ligne).toMatch(/<Argile matiere="papier" fixe>/); expect(ligne).toMatch(/pas de halo, de lueur ni de rayon par habitude/);
    expect(ligne).not.toMatch(/\(dégradés, halo/);
    // chaque matière nommée existe dans le sculpteur
    const matieres = lire("moteur/src/argile.js").match(/^export const MATIERES = \{([\s\S]*?)^\};/m)![1].match(/^\t(\w+): \{/gm)!.map((x) => x.trim().split(":")[0]);
    for (const m of ligne.match(/matières : ([^;]+);/)![1].match(/`(\w+)`/g)!.map((x) => x.slice(1, -1))) expect(matieres).toContain(m);
    // un exemple n'importe que ce que la consigne permet
    for (const n of ["profil", "banniere"]) for (const [, u] of lire(`exemples/reseaux/${n}-exemple.tsx`).matchAll(/from '([^']+)'/g)) { expect(["react", "remotion", "../pate"]).toContain(u); expect(fichier).toContain("`" + u + "`"); }
  });
});

describe.skipIf(!navigateur)("les exemples d'images de réseaux, dans un vrai navigateur", () => {
  const dossiers: string[] = [], ouverts: any[] = [];
  const ouvrir = async (n: string, l: number, h: number) => {
    const d = fs.mkdtempSync(path.join(os.tmpdir(), "clap-reseaux-")); dossiers.push(d);
    const o = await ouvrirMoteur(d, `import React from 'react'; import {createRoot} from 'react-dom/client'; import {Apercu} from './Root';
      window.monter = () => { document.getElementById('r')?.remove(); const e = document.createElement('div'); e.id = 'r'; e.setAttribute('data-film', '1'); e.style.cssText = 'position:relative;overflow:hidden;width:${l}px;height:${h}px'; document.body.append(e); createRoot(e).render(React.createElement(Apercu)); };
      const lire = () => { const c = document.querySelector('canvas'); return c.getContext('2d').getImageData(0, 0, c.width, c.height).data; }; let gardee = null; window.garder = () => { gardee = lire(); return gardee.length; };
      window.ecart = () => { const d = lire(); if (d.length !== gardee.length) return 'taille'; let m = 0; for (let i = 0; i < d.length; i++) { const e = Math.abs(d[i] - gardee[i]); if (e > m) m = e; } return m; };`,
    { courante: { apercu: lire(`exemples/reseaux/${n}-exemple.tsx`) } });
    ouverts.push(o); await o.p.setViewportSize({ width: l, height: h }); return o;
  };
  const photo = async (o: any) => { await o.p.evaluate(() => (window as any).monter()); await o.p.waitForFunction(() => document.querySelector("canvas") && (window as any).__attend() === 0, null, { timeout: 60000 }); };
  afterAll(async () => { for (const o of ouverts) await o.b.close(); for (const d of dossiers) fs.rmSync(d, { recursive: true, force: true }); });

  for (const [n, l, h] of [["profil", 800, 800], ["banniere", 2560, 1440]] as const)
    it(`${n} : aucune lueur, et la première image prise a déjà les bonnes polices`, async () => {
      const o = await ouvrir(n, l, h); await o.p.reload(); await o.p.evaluate(guetter); await o.p.addScriptTag({ content: o.js });
      await photo(o); expect(await o.p.evaluate(() => (window as any).garder())).toBe(l * h * 4);
      expect(await o.p.evaluate(() => [...(window as any).__lueurs])).toEqual([]); expect(await o.p.evaluate(lueurs)).toEqual([]); expect(await o.p.evaluate(() => (window as any).__faute || "")).toBe("");
      // une deuxième, polices déjà là : la même à l'œil (un mot modelé trop tôt gardait une police de secours : des points passaient du blanc au bleu)
      await photo(o); expect(await o.p.evaluate(() => (window as any).ecart())).toBeLessThan(16);
    }, 120000);
});
