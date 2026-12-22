import { describe, it, expect } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

// 3.20 : « Les vidéos que j'ai regardées » dans la salle de montage (le client voit si Clap a pu regarder les Shorts
// les plus vus de son sujet, ou seulement lire leurs titres)
const KIT = path.join(__dirname, "..", "fabrique-videos", "kit");
const SERVEUR = fs.readFileSync(path.join(KIT, "app", "serveur.mjs"), "utf8");
const PAGE = fs.readFileSync(path.join(KIT, "app", "page.html"), "utf8");

function extraire(src: string, debut: string): string {
  const i = src.indexOf(debut);
  if (i < 0) throw new Error("introuvable : " + debut);
  let j = src.indexOf("{", i), n = 0;
  for (; j < src.length; j++) { if (src[j] === "{") n++; else if (src[j] === "}" && --n === 0) break; }
  return src.slice(i, j + 1);
}

const regardeesServeur = (base: string) => new Function("path", "dossier", "json",
  extraire(SERVEUR, "function regardees(c, id, v)") + "\nreturn regardees;")(path, () => base,
  (p: string, d: unknown) => { try { return JSON.parse(fs.readFileSync(p, "utf8")); } catch { return d; } });

const h = (s: unknown) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" } as Record<string, string>)[c]);
const ligneVues = PAGE.split("\n").find((l) => l.startsWith("const vuesTxt = "))!;
const regardeesPage = new Function("h", ligneVues + "\n" + extraire(PAGE, "function regardees(v)") + "\nreturn regardees;")(h);

function compte(dc: unknown, calque = true) {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), "clap-regardees-"));
  fs.mkdirSync(path.join(base, "decortique", "golden"), { recursive: true });
  fs.writeFileSync(path.join(base, "decortique", "golden", "decortique.json"), JSON.stringify(dc));
  fs.mkdirSync(path.join(base, "videos", "v1"), { recursive: true });
  if (calque) fs.writeFileSync(path.join(base, "videos", "v1", "calque.json"), JSON.stringify({ preuve: { decortique: "decortique/golden/decortique.json" } }));
  return base;
}

const cinq = (lu: string) => [1, 2, 3, 4, 5, 6].map((i) => ({ rang: i, titre: `Short ${i} <b>`, vues: 289000 - i, url: i === 2 ? "javascript:alert(1)" : `https://www.youtube.com/shorts/x${i}`, lu }));

describe("Les vidéos que j'ai regardées", () => {
  it("le serveur lit le décorticage relié par le calque : 5 vidéos au plus, liens sûrs seulement", () => {
    const base = compte({ date: "2026-12-12", videos: cinq("video"), repli: false });
    const r = regardeesServeur(base)("c", "v1", {});
    expect(r.videos).toHaveLength(5);
    expect(r.videos[0]).toEqual({ titre: "Short 1 <b>", vues: 288999, url: "https://www.youtube.com/shorts/x1", lu: "video" });
    expect(r.videos[1].url).toBeNull();
    expect(r.repli).toBe(false);
  });

  it("sans calque, il prend le décorticage noté dans la vidéo (la roue de secours), et refuse un chemin hors du compte", () => {
    const base = compte({ videos: [], aucune_video: true, raison_aucune: "YouTube ne répond pas" }, false);
    const r = regardeesServeur(base)("c", "v1", { decortique: "decortique/golden" });
    expect(r.aucune_video).toBe(true);
    expect(r.raison_aucune).toBe("YouTube ne répond pas");
    expect(regardeesServeur(base)("c", "v1", { decortique: "../../etc/passwd" })).toBeNull();
    expect(regardeesServeur(base)("c", "v1", {})).toBeNull();
  });

  it("la page montre les titres, les vues et un lien, sans laisser passer de code", () => {
    const s = regardeesPage({ regardees: { videos: cinq("video").slice(0, 2).map((x) => ({ ...x, url: x.url.startsWith("https") ? x.url : null })) } });
    expect(s).toContain("Les vidéos que j’ai regardées");
    expect(s).toContain("Short 1 &lt;b&gt;");
    expect(s).toMatch(/288.999 vues · regardée · <a href="https:\/\/www\.youtube\.com\/shorts\/x1"/);
    expect(s).not.toContain("javascript:");
    expect(s).not.toContain("message err");
  });

  it("titres seulement : un avertissement clair, sans alarme (rien n'est bloqué, 3.33), avec la raison", () => {
    const s = regardeesPage({ regardees: { videos: cinq("titre").slice(0, 5), repli: true, raison_repli: "YouTube refuse le téléchargement" } });
    expect(s).toContain('<p class="message"><b>Je n’ai pas pu regarder ces vidéos');
    expect(s).toContain("seulement lire leurs titres");
    expect(s).toContain("YouTube refuse le téléchargement");
    expect(s).toContain("titre seulement");
  });

  it("rien regardé : un avertissement à la même place ; une vidéo sans décorticage n'affiche rien", () => {
    const s = regardeesPage({ regardees: { videos: [], aucune_video: true, raison_aucune: "aucun Short trouvé" } });
    expect(s).toContain("Je n’ai pu regarder aucune vidéo sur ce sujet.");
    expect(s).toContain("aucun Short trouvé");
    expect(regardeesPage({})).toBe("");
  });

  it("les vues s'écrivent simplement", () => {
    expect(regardeesPage({ regardees: { videos: [{ titre: "a", vues: 2400000, url: null, lu: "video" }] } })).toContain("2,4 millions de vues");
    expect(regardeesPage({ regardees: { videos: [{ titre: "a", vues: null, url: null, lu: "video" }] } })).toContain("vues inconnues");
  });

  it("la salle de montage l'affiche pour chaque vidéo, et /api/etat le prépare", () => {
    expect(PAGE).toContain("plus + faits(v) + regardees(v)");   // 3.33 : dans « Comment je l’ai faite », que chaque salle montre
    expect(SERVEUR).toMatch(/const r = regardees\(c, id, v\); if \(r\) v\.regardees = r;/);
  });
});
