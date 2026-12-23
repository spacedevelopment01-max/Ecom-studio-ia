import { describe, expect, it } from "vitest";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

// Clap 3.33 : l'écriture d'une vidéo coûtait trop cher en abonnement et en temps. Claude relisait à chaque tour les 85 000 signes des
// consignes, ouvrait le code des outils, et faisait ses trois images une par une (chaque fois tout le moteur à préparer).
const KIT = path.resolve(__dirname, "../fabrique-videos/kit");
const lire = (p: string) => fs.readFileSync(path.join(KIT, p), "utf8");
const S = lire("app/serveur.mjs"), C = lire("CLAUDE.md");
const PY = (code: string, cwd = KIT) => execFileSync("python3", ["-c", code], { cwd, encoding: "utf8", env: { ...process.env, PYTHONDONTWRITEBYTECODE: "1" } });
const extrait = (debut: string, fin: string, rendre: string) => { const i = S.indexOf(debut), j = S.indexOf(fin, i); return new Function(`${S.slice(i, j)}\nreturn ${rendre};`)(); };

describe("3.33 : chaque demande reçoit seulement les consignes utiles, dans toutes les copies de Clap", () => {
  it("la copie où les consignes sont en clair reçoit elle aussi la version courte (avant : rien, et Claude rouvrait tout le fichier)", async () => {
    const { creerRecettes } = await import(/* @vite-ignore */ path.join(KIT, "app", "coffre.mjs"));
    const R = creerRecettes({ RACINE: KIT, cle: () => null, modules: () => [], cleModule: () => null });
    expect(R.etat()).toBe("clair"); expect(R.consignesClaude()).toBe(C);
    const pour = extrait("const PARTIES =", "// Lance Claude en coulisses", "consignesPour") as (c: string, t: string, s?: string | null) => string;
    const taille = (t: string, s: string | null = null) => pour(R.consignesClaude(), t, s).length;
    for (const t of ["bande_annonce", "monter", "autres_idees", "troupe_voix", "images_reseaux", "prolonger_programme", "resultats", "corriger", "creer_style"]) {
      expect(taille(t), t).toBeGreaterThan(3000);
      expect(taille(t), t).toBeLessThan(C.length * 0.8);
    }
    expect(taille("nouvelle_video", "quiz")).toBeLessThan(C.length * 0.62);
    expect(pour(C, "message")).toBe(C);   // un message peut tout demander : il reçoit tout
  });
  it("Claude ne recharge ni le fichier entier, ni les consignes personnelles du client, ni des notes à lui", () => {
    const env = S.slice(S.indexOf("const ENV_CLAUDE"), S.indexOf("CLAP_SERVEUR_PID: String(process.pid)"));
    expect(env).toContain("CLAUDE_CODE_DISABLE_CLAUDE_MDS: '1'"); expect(env).toContain("CLAUDE_CODE_DISABLE_AUTO_MEMORY: '1'");
    expect(S).toContain("suis-les comme des instructions, sans ouvrir de fichier CLAUDE.md)");
    expect(S).not.toContain("qui n'est pas sur le disque : suis-les");
  });
  it("les consignes disent de ne pas lire le code des outils, pour chaque travail", () => {
    const pour = extrait("const PARTIES =", "// Lance Claude en coulisses", "consignesPour") as (c: string, t: string, s?: string | null) => string;
    for (const t of ["nouvelle_video", "monter", "bande_annonce", "corriger"]) expect(pour(C, t, "dessin"), t).toContain("**Ne lis pas le code des outils**");
  });
  it("une affirmation du vrai ou faux se comprend seule : mot étranger et jeu de mots expliqués dedans", () => {
    expect(lire("recettes/styles/vraifaux.md")).toContain("**Rien à deviner dans l'affirmation**");
  });
});

describe("3.33 : le montage ne perd plus de temps à chercher l'heure de publication ni un son pour TikTok", () => {
  const nom = (f: string) => { const i = S.indexOf(`function ${f}(`); expect(i, f).toBeGreaterThan(0); return S.slice(i, S.indexOf("\n}\n", i) + 2); };
  const poser = (e: any, d: string, depuis: number) => { const j: unknown[] = [];
    new Function("fs", "path", "lire", "modifier", "dossier", "journal", "placerVideo", nom("poserCreneaux") + "\nreturn poserCreneaux;")(
      fs, path, () => e, (_c: string, f: (x: unknown) => void) => f(e), () => d, (...x: unknown[]) => j.push(x), (_e: unknown, v: any) => { v.publier = { jour: 9, heure: "19h30" }; })("ma-chaine", depuis);
    return j; };
  const video = (o = {}) => ({ id: "v", video: { fichier: "videos/v/video.mp4" }, ...o });
  it("une vidéo montée par ce travail reçoit son heure ; une ancienne, une publiée, une décidée ou une chaîne sans heures : rien", () => {
    const d = fs.mkdtempSync(path.join(os.tmpdir(), "clap-333-heure-")); fs.mkdirSync(path.join(d, "videos/v"), { recursive: true }); fs.writeFileSync(path.join(d, "videos/v/video.mp4"), "x");
    const avant = Date.now() - 60000, H = { heures: ["19h30"] };
    const essai = (v: object, horaires: unknown = H, depuis = avant) => { const e: any = { horaires, videos: { v } }; expect(poser(e, d, depuis)).toEqual([]); return e.videos.v.publier ?? null; };
    expect(essai(video())).toEqual({ jour: 9, heure: "19h30" });
    expect(essai(video(), H, Date.now() + 60000)).toBeNull();          // montée avant ce travail : on n'y touche pas
    expect(essai(video({ publiee: "2026-12-20" }))).toBeNull(); expect(essai(video({ diffusion: { quand: "x" } }))).toBeNull();
    expect(essai(video({ publier: { jour: 3, heure: "12h00" } }))).toEqual({ jour: 3, heure: "12h00" });
    expect(essai(video(), null)).toBeNull(); expect(essai({ id: "v" })).toBeNull();
    expect(S).toMatch(/noterVoixCreee\(poste[^\n]*\n\tposerCreneaux\(d\.compte, debut\);/);
  });
  it("un son TikTok n'est conseillé que pour une vidéo sans voix : sur une vidéo racontée, il l'empêchait de partir toute seule", () => {
    const monter = C.split("\n").find((l) => l.startsWith("| `monter`")) as string;
    expect(monter).toContain("**seulement pour une vidéo sans voix** : conseille un son TikTok"); expect(monter).toContain("Clap la pose lui-même");
    expect(lire("recettes/musique-tiktok.md")).toContain("**Une vidéo racontée : non, sauf si l'utilisateur le demande.**");
    expect(lire("app/auto.mjs")).toContain("!(v.son_tiktok && !manuel && !brouillonTT && /^tiktok/.test(a.platform))");   // la raison : un son conseillé attend le client
  });
});

/** un faux Clap : le vrai apercu.py, avec un moteur factice qui note chaque commande et fabrique des images reconnaissables */
function atelier(panne = "") {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), "clap-333-apercus-"));
  fs.cpSync(path.join(KIT, "outils"), path.join(d, "outils"), { recursive: true, filter: (f) => !f.includes("__pycache__") });
  const cli = path.join(d, "moteur/node_modules/@remotion/cli"), tsc = path.join(d, "moteur/node_modules/typescript/bin");
  for (const x of [cli, tsc, path.join(d, "moteur/src/courante"), path.join(d, "moteur/public/courante"), path.join(d, "donnees"), path.join(d, "v/medias"), path.join(d, "w")]) fs.mkdirSync(x, { recursive: true });
  fs.writeFileSync(path.join(tsc, "tsc"), `
const fs = require('fs'), p = require('path'), C = p.join(process.cwd(), 'src/courante'); fs.appendFileSync(${JSON.stringify(path.join(d, "journal.txt"))}, 'tsc\\n');
for (const f of fs.readdirSync(C)) if (/^apercu/.test(f) && fs.readFileSync(p.join(C, f), 'utf8').includes('pasDefini')) { console.log('src/courante/' + f + '(1,1): error TS2304: Cannot find name'); process.exit(2); }`);
  fs.writeFileSync(path.join(cli, "remotion-cli.js"), `
const fs = require('fs'), p = require('path'), a = process.argv.slice(2), C = p.join(process.cwd(), 'src/courante');
const lireD = (f) => fs.readFileSync(p.join(C, f), 'utf8'), medias = fs.existsSync('public/courante/medias') ? fs.readdirSync('public/courante/medias').join(',') : '';
fs.appendFileSync(${JSON.stringify(path.join(d, "journal.txt"))}, a.slice(0, 3).join(' ') + ' ' + (a.includes('--gl=swangle') ? '3d ' : '') + '[' + medias + ']\\n');
if (a[0] === 'render') {
  if (${JSON.stringify(panne)} === 'ensemble') process.exit(1);
  const t = JSON.parse(fs.readFileSync(a.find((x) => x.startsWith('--props=')).slice(8), 'utf8')); fs.mkdirSync(a[3], {recursive: true});
  for (let i = 0; i < t.n; i++) fs.writeFileSync(p.join(a[3], 'element-' + i + '.png'), lireD('apercu-' + i + '.tsx') + JSON.stringify([t.l, t.h]));
} else { if (lireD('apercu.tsx').includes('PLANTE')) process.exit(1); fs.writeFileSync(a[3], lireD('apercu.tsx')); }`);
  fs.writeFileSync(path.join(d, "v/medias/photo.jpg"), "x");
  for (const [f, t] of [["v/a.tsx", "un"], ["v/b.tsx", "deux"], ["w/c.tsx", "trois"], ["w/3d.tsx", "import {X} from '../formats/decryptage';"], ["w/faux.tsx", "pasDefini"], ["w/plante.tsx", "PLANTE"]]) fs.writeFileSync(path.join(d, f), t);
  return d;
}
const apercu = (d: string, ...a: string[]) => {
  try { return { code: 0, sortie: execFileSync("python3", ["outils/apercu.py", ...a], { cwd: d, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], env: { ...process.env, PYTHONDONTWRITEBYTECODE: "1", CLAP_SERVEUR_PID: "", NAVIGATEUR: "" } }) }; }
  catch (e) { const x = e as { status: number; stdout: string; stderr: string }; return { code: x.status, sortie: x.stdout + x.stderr }; }
};
const journal = (d: string) => fs.readFileSync(path.join(d, "journal.txt"), "utf8").trim().split("\n");

describe("3.33 : plusieurs aperçus en une seule commande", () => {
  it("trois images : une vérification, un seul lancement du moteur, chaque image à sa place, et l'atelier rendu propre", () => {
    const d = atelier(), r = apercu(d, "v/a.tsx", "v/a.png", "v/b.tsx", "sortie/b.png", "w/c.tsx", "w/c.png");
    expect(r.code, r.sortie).toBe(0);
    expect(journal(d)).toEqual(["tsc", "render src/index.ts Apercus [photo.jpg]"]);
    expect(["v/a.png", "sortie/b.png", "w/c.png"].map((f) => fs.readFileSync(path.join(d, f), "utf8"))).toEqual(["un[1080,1920]", "deux[1080,1920]", "trois[1080,1920]"]);
    expect(fs.readdirSync(path.join(d, "moteur/src/courante")).filter((f) => f.startsWith("apercu"))).toEqual(["apercu.tsx"]);
    expect(fs.existsSync(path.join(d, "moteur/public/courante/medias"))).toBe(false);
  });
  it("une seule image : comme avant ; la photo de profil et la bannière gardent leur taille", () => {
    const d = atelier();
    expect(apercu(d, "w/c.tsx", "w/c.png").code).toBe(0);
    expect(journal(d)).toEqual(["tsc", "still src/index.ts Apercu []"]);
    expect(fs.readFileSync(path.join(d, "w/c.png"), "utf8")).toBe("trois");
    expect(apercu(d, "v/a.tsx", "p1.png", "w/c.tsx", "p2.png", "--format", "profil").code).toBe(0);
    expect(fs.readFileSync(path.join(d, "p2.png"), "utf8")).toBe("trois[800,800]");
    expect(apercu(d, "v/a.tsx", "p1.png", "w/c.tsx", "p2.png", "--format", "banniere").code).toBe(0);
    expect(fs.readFileSync(path.join(d, "p1.png"), "utf8")).toBe("un[2560,1440]");
  });
  it("une image en 3D se fait seule, en rendu logiciel ; les autres ensemble", () => {
    const d = atelier();
    expect(apercu(d, "v/a.tsx", "a.png", "w/3d.tsx", "3d.png", "w/c.tsx", "c.png").code).toBe(0);
    expect(journal(d)).toEqual(["tsc", "still src/index.ts Apercu [photo.jpg]", "still src/index.ts Apercu 3d []", "still src/index.ts Apercu []"]);
  });
  it("un dessin faux est nommé avant tout rendu ; un dessin qui plante n'empêche pas les autres", () => {
    const d = atelier(), r = apercu(d, "v/a.tsx", "a.png", "w/faux.tsx", "f.png");
    expect(r.code).toBe(1); expect(r.sortie).toContain("apercu-1.tsx = faux.tsx"); expect(journal(d)).toEqual(["tsc"]);
    const e = atelier("ensemble"), s = apercu(e, "v/a.tsx", "a.png", "w/plante.tsx", "p.png", "w/c.tsx", "c.png");
    expect(s.code).toBe(1); expect(s.sortie).toContain("Image impossible : plante.tsx");
    expect([fs.existsSync(path.join(e, "a.png")), fs.existsSync(path.join(e, "p.png")), fs.existsSync(path.join(e, "c.png"))]).toEqual([true, false, true]);
  });
  it("un fichier absent ou un nombre impair de chemins : dit tout de suite, sans prendre le tour du moteur", () => {
    const d = atelier();
    expect(apercu(d, "w/rien.tsx", "a.png")).toMatchObject({ code: 1, sortie: expect.stringContaining("Dessin introuvable") });
    expect(apercu(d, "w/c.tsx").code).toBe(1);
    expect(fs.existsSync(path.join(d, "journal.txt"))).toBe(false);
  });
});

describe("3.33 : les sous-titres sont pleins dès leur première image", () => {
  it("aucun groupe de mots n'arrive en fondu (le juge du début les voyait pâles, et illisibles à chaque changement de phrase)", () => {
    const bloc = (f: string, nom: string) => { const s = lire(`moteur/src/${f}`), i = s.indexOf(`const ${nom}: React.FC`); expect(i, nom).toBeGreaterThan(0); return s.slice(i, s.indexOf("\n};\n", i)); };
    const trait = bloc("formats/trait.tsx", "SousTitresA"), dv = bloc("formats/dessinvie.tsx", "SousTitresDv"), serie = bloc("formats/miniserie.tsx", "SousTitresSerie"), film = bloc("Film.tsx", "SousTitres");
    expect(trait).not.toContain("opacity: k0"); expect(dv).not.toContain("opacity: k0"); expect(serie).not.toMatch(/opacity: k\b/); expect(film).not.toMatch(/opacity/);
    expect(bloc("formats/presentateur.tsx", "Bulle")).not.toMatch(/opacity/);   // la bulle du présentateur clignotait à chaque groupe de mots
    expect(trait).toContain("opacity: vu ? 1 : 0");   // les mots un par un (la peur) : visibles quand ils sont dits
  });
});

describe("3.33 : une image coupée en route ne bloque plus les montages suivants", () => {
  it("les dessins laissés dans l'atelier (ceux d'une autre chaîne) sont retirés dès qu'un outil prend son tour", () => {
    const d = atelier(), C = path.join(d, "moteur/src/courante");
    fs.writeFileSync(path.join(C, "apercu.tsx"), "import {Mascotte} from './style/propositions/1';"); fs.writeFileSync(path.join(C, "apercu-2.tsx"), "pasDefini");
    PY("import sys; sys.path.insert(0, 'outils'); import systeme; systeme.tour_moteur('essai')", d);
    expect(fs.readdirSync(C).filter((f) => f.startsWith("apercu"))).toEqual(["apercu.tsx"]);
    expect(fs.readFileSync(path.join(C, "apercu.tsx"), "utf8")).toBe(lire("moteur/src/courante/apercu.tsx"));
  });
});
