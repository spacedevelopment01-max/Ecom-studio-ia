// Le propriétaire, 1er janvier 2027 : « Impossible de lire cette vidéo et il y a trop de noir à côté des vidéos qui défilent ».
// Les vraies sections du thème, dans un vrai navigateur : le mur mesuré point par point, et le film ouvert comme le ferait un client.
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const T = path.join(process.cwd(), "fabrique-videos", "theme-shopify"), R = createRequire(path.join(process.cwd(), "package.json"));
const lire = (f: string) => fs.readFileSync(path.join(T, f), "utf8");
const nav = (() => { try { const { chromium } = R("playwright"), f = [chromium.executablePath(), "/opt/pw-browsers/chromium"].find((x: string) => x && fs.existsSync(x) && fs.statSync(x).isFile()); return f ? { chromium, f } : null; } catch { return null; } })();
const ICI = "https://clap.essai/";

/** une section du thème, avec ses réglages de l'accueil, dans une page qui a la vraie feuille de style et le vrai script */
async function page(type: string, id: string, settings: Record<string, unknown> = {}) {
  const { Liquid } = R("liquidjs"), e = new Liquid({ root: [path.join(T, "snippets")], extname: ".liquid", lenientIf: true });
  e.registerTag("schema", { parse(_t: any, r: any) { const s = this.liquid.parser.parseStream(r); s.on("tag:endschema", () => s.stop()).on("end", () => {}); s.start(); }, render() { return ""; } } as any);
  e.registerFilter("asset_url", (x: string) => ICI + x); e.registerFilter("money", (x: number) => "€" + x / 100); e.registerFilter("image_url", (x: string) => x);
  const src = lire(`sections/${type}.liquid`), s = JSON.parse(src.match(/{%-?\s*schema\s*-?%}([\s\S]*?){%-?\s*endschema/)![1]);
  const defaut = Object.fromEntries((s.settings || []).filter((x: any) => x.id && x.default !== undefined).map((x: any) => [x.id, x.default]));
  const regle = JSON.parse(lire("templates/index.json").replace(/^\/\*[\s\S]*?\*\//, "")).sections[id]?.settings || {};
  const corps = await e.parseAndRender(src, { section: { id, settings: { ...defaut, ...regle, ...settings }, blocks: [] }, settings: {}, all_products: {}, routes: { root_url: "/" }, request: {} });
  return `<!doctype html><html lang="fr"><head><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="${ICI}clap.css"></head><body>${corps}<script src="${ICI}clap.js"></script></body></html>`;
}

describe.skipIf(!nav)("l'ouverture du site, mesurée dans un vrai navigateur", () => {
  let b: any; const d = fs.mkdtempSync(path.join(os.tmpdir(), "clap-site-"));
  const ouvre = async (html: string, largeur: number, hauteur: number, servir: (nom: string) => string | null = () => null) => {
    const c = await b.newContext({ viewport: { width: largeur, height: hauteur } }), p = await c.newPage();
    await p.route("**/*", (r: any) => { const u = new URL(r.request().url()), nom = path.basename(u.pathname); if (u.href === ICI) return r.fulfill({ contentType: "text/html; charset=utf-8", body: html });
      const f = servir(nom) || path.join(T, "assets", nom); return fs.existsSync(f) ? r.fulfill({ path: f, headers: { "accept-ranges": "none" } }) : r.abort(); });
    await p.goto(ICI, { waitUntil: "domcontentloaded" }); return p;
  };
  beforeAll(async () => { b = await nav!.chromium.launch({ executablePath: nav!.f }); }, 30000);
  afterAll(async () => { await b?.close(); fs.rmSync(d, { recursive: true, force: true }); });

  it("aucun trou noir dans le mur : du petit téléphone au grand écran, à tous les moments, même quand l'ouverture est très haute", async () => {
    const html = await page("clap-ouverture", "ouverture");
    const mesures = await Promise.all([[320, 1900], [360, 1700], [412, 1600], [768, 1300], [1000, 1100], [1440, 950], [1920, 1050], [2560, 1300]].map(async ([l, h]) => {
      const p = await ouvre(html, l, h);
      const r = await p.evaluate((h: number) => {
        const s = document.createElement("style"); s.textContent = `.mur, .tuile { pointer-events: auto !important } .ouverture-mur .ouverture, .mur::after { display: none !important } .ouverture-mur { position: fixed !important; left: 0; top: 0; width: 100vw; height: ${h}px; z-index: 9 }`; document.head.append(s);
        const g = parseFloat(getComputedStyle(document.querySelector(".mur-scene")!).columnGap), A = [...document.querySelectorAll(".mur-col")].flatMap((c) => c.getAnimations()), L = innerWidth, voisins = [[0, 0], [g + 2, 0], [-g - 2, 0], [0, g + 2], [0, -g - 2], [g, g], [-g, -g], [g, -g], [-g, g]];
        let trous = 0, pts = 0;
        for (let k = 0; k < 6; k++) { A.forEach((a) => { a.pause(); a.currentTime = Number(a.effect!.getTiming().duration) * (k + 0.5) / 6; });
          for (let y = 2; y < h; y += 30) for (let x = 2; x < L; x += 30) { pts++; if (!voisins.some(([a, c]) => document.elementFromPoint(Math.min(L - 1, Math.max(0, x + a)), Math.min(h - 1, Math.max(0, y + c)))?.closest(".tuile"))) trous++; } }
        return { pts, trous, colonnes: A.length };
      }, h);
      await p.close(); return { l, ...r };
    }));
    for (const m of mesures) { expect(m.colonnes, String(m.l)).toBeGreaterThanOrEqual(5); expect(m.pts).toBeGreaterThan(1000); expect(m.trous, `${m.l} de large`).toBe(0); }
  }, 60000);

  // un petit film, et le même abîmé (son milieu effacé : illisible dès l'ouverture), comme celui que j'avais mis en ligne
  const bon = path.join(d, "bon.webm"), casse = path.join(d, "casse.mp4");
  beforeAll(() => { execFileSync("ffmpeg", ["-v", "error", "-y", "-f", "lavfi", "-i", "testsrc=s=90x160:d=3:r=12", "-c:v", "libvpx", bon]); fs.writeFileSync(casse, Buffer.alloc(4000, 7)); }, 30000);
  const jouer = async (l: number, h: number, abimes: string[]) => {
    const p = await ouvre(await page("clap-film", "film"), l, h, (n) => /\.mp4$/.test(n) ? (abimes.some((a) => n === a) ? casse : bon) : null);
    await p.click("[data-film]"); await p.waitForFunction(() => { const v = document.querySelector("#lecteur_film video") as HTMLVideoElement; return v.currentTime > 0.1 && !v.error; }, null, { timeout: 15000 });
    const r = await p.evaluate(() => { const v = document.querySelector("#lecteur_film video") as HTMLVideoElement; return { fichier: v.src.split("/").pop()!.split("?")[0], lit: !v.paused, ouvert: (document.getElementById("lecteur_film") as HTMLDialogElement).open }; });
    await p.click("#lecteur_film .l-fermer"); const apres = await p.waitForFunction(() => (document.querySelector("#lecteur_film video") as HTMLVideoElement).paused, null, { timeout: 3000 }).then(() => true, () => false); await p.close(); return { ...r, arrete: apres };
  };
  it("le film s'ouvre et joue : debout sur un téléphone, couché sur un ordinateur, et il s'arrête quand on le ferme", async () => {
    const [tel, ordi] = await Promise.all([jouer(412, 800, []), jouer(1280, 800, [])]);
    expect(tel).toEqual({ fichier: "film-clap-vertical.mp4", lit: true, ouvert: true, arrete: true }); expect(ordi).toEqual({ fichier: "film-clap.mp4", lit: true, ouvert: true, arrete: true });
  }, 60000);
  it("un fichier illisible n'arrête jamais le client : le suivant prend la place", async () => {
    const [a, c] = await Promise.all([jouer(412, 800, ["film-clap-vertical.mp4"]), jouer(1280, 800, ["film-clap.mp4"])]);
    expect(a.fichier).toBe("film-clap.mp4"); expect(c.fichier).toBe("film-palace-boucle.mp4"); expect(a.lit && c.lit).toBe(true);
  }, 60000);
});

describe("les vidéos du thème", () => {
  it("le film a son affiche debout, et son fichier en ligne porte un nom neuf (un téléphone qui a gardé l'ancien ne le relit pas)", () => {
    expect(fs.existsSync(path.join(T, "assets", "film-clap-vertical.jpg"))).toBe(true); const s = lire("sections/clap-film.liquid"); expect(s).toContain("nom: 'film-clap'"); expect(s).not.toContain("nom: 'film-palace'");
  });
});
