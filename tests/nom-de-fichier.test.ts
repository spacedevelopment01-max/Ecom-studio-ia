/**
 * DES FICHIERS QU'ON RECONNAÎT (22 décembre 2026) : « planche-A-markDark.png » se lit « Planche A, symbole pour fond sombre », partout
 * pareil (écran, recherche, téléchargement, SINA) ; un fichier du client, ou renommé par lui, garde son nom mot pour mot.
 */
import fs from "node:fs";
import { describe, expect, it, vi } from "vitest";
import sharp from "sharp";
const jar = vi.hoisted(() => ({ token: "" }));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: (n: string) => (n === "ecs_session" ? { value: jar.token } : undefined), set: () => {}, delete: () => {} }) }));
import { now, run } from "@/lib/db";
import { nomAuTelechargement, nomDuRole, nomMontre } from "@/lib/nom-de-fichier";
import { sha256 } from "@/lib/secrets";
import { account, project } from "./conversation209-fixtures";

const cree = (name: string, role: string | null = null) => nomMontre({ name, role, origin: "generated" });

describe("le nom montré", () => {
  it("dit ce qu'est le fichier, jamais son nom de machine ni l'outil qui l'a dessiné", () => {
    expect(cree("planche-A-markDark.png", "brand-board")).toBe("Planche A, symbole pour fond sombre");
    expect(cree("planche-C-post1.png", "brand-board")).toBe("Planche C, publication 2");
    expect(cree("planche-de-marque-B-2.png", "brand-board")).toBe("Planche de marque B");
    expect(cree("recherche-2-gpt-image.png", "logo-recherche")).toBe("Planche de logos, recherche 2");
    expect(cree("esquisse-7.png", "logo-esquisse")).toBe("Esquisse de logo 7");
    expect(cree("logo-13-le-6-ameliore.png", "logo-esquisse")).toBe("Logo 13, d'après le 6");
    expect(cree("logo-esquisse-6-couleurs-sans-fond.png", "brand-board")).toBe("Logo 6, aux couleurs de la marque, sans fond");
    expect(cree("charte-planche-3.jpg", "brand-book-page")).toBe("Charte de marque, page 3");
    expect(cree("maquette-souple-home-mobile.jpg", "mockup")).toBe("Dessin du site");
    expect(cree("accueil-code-mobile.jpg", "dessin-capture")).toBe("Photo d'écran du site, sur téléphone");
    expect(cree("video-social_content-9x16-mxyvbcky.mp4", "video")).toBe("Vidéo pour les réseaux, en hauteur");
    expect(cree("pub-emotion-meta-1x1-essai-2.jpg", "ad")).toBe("Publicité Facebook et Instagram, carré");
    expect(cree("publication-instagram-ab12cd.jpg", "social")).toBe("Publication Instagram");
    expect(cree("bol-en-gres-detoure.png", "catalog-cutout")).toBe("Photo détourée, bol en gres");
    expect(cree("logo-principal-recadree.png", "logo")).toBe("Logo, recadrée");
    expect(cree("tasse-bleue-ambiance-mxyvbcky.jpg", null)).toBe("Tasse bleue ambiance");
    // Une phrase reste une phrase, sans son extension.
    expect(cree("Publicité Ce soir, on dîne au marché.jpg", "ad")).toBe("Publicité Ce soir, on dîne au marché");
    expect(nomMontre({ name: "planche-A-logo.png", role: "brand-board", origin: "generated" }, "en")).toBe("Board A, logo");
  });

  it("aucun mot de coulisse ne passe, quel que soit le rôle", () => {
    for (const [n, r] of [["maquette-3-fraise.png", "mockup"], ["planche-en-vrai-2-3-brut.png", "planche-en-vrai-brut"], ["planche-A-hero-brute.png", "brand-board"], ["site-home-hero-1.png", "site"], ["scene-2-image.png", "scene"], ["voix-1.wav", "voice"], ["plan-ia-mxyvbcky.mp4", "clip"]] as const)
      expect(cree(n, r), n).not.toMatch(/maquette|brute?\b|hero|\.png|\.mp4|-|_|mxyv|\bia\b/i);
  });

  it("chaque sorte de fichier créée par le Studio a son nom en français : aucune n'est oubliée", () => {
    // Lu dans le code : chaque fichier que le Studio enregistre porte un rôle, et ce rôle un nom (« publication-etape-native » se lisait dans la banque).
    const roles = new Set<string>();
    const lire = (d: string) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const c = `${d}/${e.name}`; if (e.isDirectory()) lire(c); else if (/\.tsx?$/.test(e.name)) for (const m of fs.readFileSync(c, "utf8").matchAll(/saveAsset\(\{([\s\S]{0,900}?)\}\)/g)) { const r = /\brole:\s*([^,\n]+)/.exec(m[1])?.[1] ?? ""; for (const x of r.matchAll(/"([a-z0-9-]+)"/g)) roles.add(x[1]); } } };
    lire("src");
    // Le client dépose ceux-là : ils gardent le nom de son fichier. La planche de marque se nomme d'après sa lettre.
    for (const r of ["original", "image", "import", "brand-board"]) roles.delete(r);
    expect(roles.size).toBeGreaterThan(40);
    expect([...roles].filter((r) => !nomDuRole(r))).toEqual([]);
    expect(nomMontre({ name: "publication-etape-native.png", role: "social-trial", origin: "generated" })).toBe("Publication, premier essai");
  });
  it("un fichier du client garde son nom ; le téléchargement a toujours son extension", () => {
    expect(nomMontre({ name: "planche-A-logo.png", role: "logo", origin: "upload" })).toBe("planche-A-logo.png");
    expect(nomMontre({ name: "planche-A-logo.png", role: "brand-board", origin: "generated", meta: '{"nomDuClient":true}' })).toBe("planche-A-logo.png");
    expect(nomAuTelechargement({ name: "planche-A-markDark.png", role: "brand-board", origin: "generated" })).toBe("Planche A, symbole pour fond sombre.png");
    expect(nomAuTelechargement({ name: "Mon beau logo", role: "logo", origin: "generated", meta: { nomDuClient: true } }, "fr", "u/p/abc.webp")).toBe("Mon beau logo.webp");
    expect(nomAuTelechargement({ name: "photo.jpg", origin: "upload" })).toBe("photo.jpg");
  });
});

it("dans ses fichiers : il lit, cherche, renomme et télécharge sous le même nom", async () => {
  const user = await account(), pid = project(user) as string, { saveAsset } = await import("@/lib/library");
  jar.token = "session-des-noms";
  run("INSERT INTO sessions (id, user_id, expires_at, created_at) VALUES (?,?,?,?)", sha256(jar.token), user.id, now() + 3_600_000, now());
  const png = await sharp({ create: { width: 8, height: 8, channels: 3, background: "#123456" } }).png().toBuffer();
  const a = await saveAsset({ projectId: pid, userId: user.id, data: png, name: "planche-A-markDark.png", mime: "image/png", role: "brand-board", origin: "generated" });
  const liste = await import("@/app/api/projects/[id]/files/route"), un = await import("@/app/api/files/[fid]/route"), ctx = { params: Promise.resolve({ id: pid, fid: a.id }) } as any;
  const cherche = async (q: string) => ((await (await liste.GET(new Request(`http://x/api?q=${encodeURIComponent(q)}`), ctx)).json()) as { assets: { name: string; fileName: string }[] }).assets;
  expect(await cherche("symbole sombre")).toEqual([expect.objectContaining({ name: "Planche A, symbole pour fond sombre", fileName: "planche-A-markDark.png" })]);
  expect(await cherche("tournevis")).toEqual([]);
  const telecharge = async () => decodeURIComponent((await un.GET(new Request("http://x/api?download=1"), ctx)).headers.get("content-disposition")!.split("''")[1]);
  expect(await telecharge()).toBe("Planche A, symbole pour fond sombre.png");
  await un.PATCH(new Request("http://x/api", { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ name: "notre-signe" }) }), ctx);
  expect((await cherche("signe"))[0].name).toBe("notre-signe");
  expect(await telecharge()).toBe("notre-signe.png");
});
