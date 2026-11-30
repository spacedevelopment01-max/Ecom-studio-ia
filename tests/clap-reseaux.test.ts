// Clap 2.42 (fabrique-videos/kit) : « Créer mes réseaux » : les comptes se créent à la main (les réseaux l'exigent), mais Clap
// prépare tout (liens, étapes, nom, pseudo, présentations à copier) et dessine gratuitement la photo de profil et la bannière.
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";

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

