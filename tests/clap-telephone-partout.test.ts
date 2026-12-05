// Clap 2.84 : Clap sur le téléphone depuis n'importe où (4G). Un passage sécurisé gratuit de Cloudflare mène à la porte du
// téléphone (toujours gardée par le code secret), et le service des licences donne un lien fixe qui suit l'adresse du jour.
// Aussi : l'installeur Windows ne se met plus en pause quand on clique dans sa fenêtre (« Sélection »).
import { afterEach, describe, expect, it, vi } from "vitest";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";

const KIT = path.resolve(import.meta.dirname, "../fabrique-videos/kit");
const lire = (f: string) => fs.readFileSync(path.join(KIT, f), "utf8");
const P = () => import(path.join(KIT, "app/partout.mjs") + "?t=" + Math.random());
const A = () => import(path.join(KIT, "app/acces.mjs") + "?t=" + Math.random());
afterEach(() => vi.unstubAllGlobals());

describe("le passage (app/partout.mjs)", () => {
  it("télécharge une version fixée de cloudflared, la bonne pour chaque système", async () => {
    const m = await P();
    expect(m.VERSION_PASSAGE).toMatch(/^\d{4}\.\d+\.\d+$/);
    expect(m.fichierPassage("win32", "x64")).toEqual({ url: expect.stringMatching(new RegExp(`/download/${m.VERSION_PASSAGE}/cloudflared-windows-amd64\\.exe$`)), archive: false, nom: "cloudflared.exe" });
    expect(m.fichierPassage("darwin", "arm64").url).toMatch(/cloudflared-darwin-arm64\.tgz$/);
    expect(m.fichierPassage("darwin", "x64").url).toMatch(/cloudflared-darwin-amd64\.tgz$/);
    expect(m.fichierPassage("darwin", "x64").archive).toBe(true);
    expect(m.fichierPassage("linux", "x64").url).toMatch(/cloudflared-linux-amd64$/);
  });
  it("lit l'adresse du jour dans ce qu'écrit cloudflared, jamais celle de son service", async () => {
    const m = await P();
    const journal = "INF Requesting new quick Tunnel on trycloudflare.com...\nhttps://api.trycloudflare.com/tunnel\n|  https://douce-lune-42.trycloudflare.com  |";
    expect(m.lireAdresse(journal)).toBe("https://douce-lune-42.trycloudflare.com");
    expect(m.lireAdresse("rien encore")).toBe(null);
  });
  it("après le code secret, n'ouvre qu'une page de Clap lui-même", async () => {
    const m = await P();
    expect(m.suiteSure("/?compte=c1#montage/ma-video")).toBe("/?compte=c1#montage/ma-video");
    for (const x of ["//mechant.fr", "https://mechant.fr", "javascript:alert(1)", "/\\mechant", null, 3]) expect(m.suiteSure(x)).toBe("/#plateau");
    expect(m.lienSuite("https://lic/tel/abc", "/?compte=c1#plateau")).toBe("https://lic/tel/abc?suite=%2F%3Fcompte%3Dc1%23plateau");
    expect(m.lienSuite(null, "/x")).toBe(null);
    expect(m.nouvelleCle()).toMatch(/^[A-Za-z0-9_-]{24}$/);
  });
});

describe("la porte du téléphone accepte l'adresse du jour, et seulement elle", () => {
  it("hôte et origine", async () => {
    const a = await A();
    const ici = ["192.168.1.20"];
    expect(a.hoteOk("192.168.1.20:4318", 4318, ici)).toBe(true);
    expect(a.hoteOk("douce-lune-42.trycloudflare.com", 4318, ici)).toBe(false);
    expect(a.hoteOk("douce-lune-42.trycloudflare.com", 4318, ici, "douce-lune-42.trycloudflare.com")).toBe(true);
    expect(a.hoteOk("autre-42.trycloudflare.com", 4318, ici, "douce-lune-42.trycloudflare.com")).toBe(false);
    const req = (origin: string, host: string) => ({ method: "POST", headers: { origin, host } });
    expect(a.origineOk(req("https://douce-lune-42.trycloudflare.com", "douce-lune-42.trycloudflare.com"), "douce-lune-42.trycloudflare.com")).toBe(true);
    expect(a.origineOk(req("https://douce-lune-42.trycloudflare.com", "127.0.0.1:4318"), "douce-lune-42.trycloudflare.com")).toBe(true);
    expect(a.origineOk(req("https://mechant.fr", "127.0.0.1:4318"), "douce-lune-42.trycloudflare.com")).toBe(false);
  });
  it("le serveur branche le passage sur la porte, et un nouveau code coupe aussi le lien fixe", () => {
    const s = lire("app/serveur.mjs");
    expect(s).toMatch(/ACCES\.hoteOk\(req\.headers\.host, PORT_TEL, adressesLocales\(\), PARTOUT\.hote\(\)\)/);
    expect(s).toMatch(/ACCES\.origineOk\(req, PARTOUT\.hote\(\)\)/);
    expect(s).toMatch(/ACCES\.PAGE_ENTREE\(suiteSure\(u\.searchParams\.get\('suite'\)\)\)/);
    expect(s).toMatch(/if \(nouveauCode\) \{ delete t\.jeton; delete t\.cle_partout; \}/);
    expect(s).toMatch(/if \(t\.partout\) PARTOUT\.demarrer\(\);/);
    // le passage va à la porte du téléphone (gardée par le code), jamais à celle de l'ordinateur
    expect(lire("app/partout.mjs")).toMatch(/'--url', `http:\/\/127\.0\.0\.1:\$\{PORT_TEL\}`/);
    // la licence donne son identité au lien fixe
    expect(lire("app/licence.mjs")).toMatch(/const identite = \(\) =>/);
  });
  it("la page : ouvrir, suivre l'installation, refermer", () => {
    const p = lire("app/page.html");
    expect(p).toMatch(/data-v="partout"/);
    expect(p).toMatch(/data-v="partout_non"/);
    expect(p).toMatch(/v === 'partout' \? \{partout: true\} : v === 'partout_non' \? \{partout: false\}/);
    expect(p).toMatch(/function partoutPanneau\(P\)/);
  });
});

// ——— le service des licences : le lien fixe ———
const SERVICE = path.join(KIT, "vendeur/licences/service.js");
function kv() {
  const m = new Map<string, string>();
  return { m, get: async (k: string, t?: string) => (m.has(k) ? (t === "json" ? JSON.parse(m.get(k)!) : m.get(k)) : null), put: async (k: string, v: string) => { m.set(k, v); }, delete: async (k: string) => { m.delete(k); } };
}
const MAITRE = "m".repeat(40);
async function service(vivant = true) {
  const m = await import(SERVICE + "?t=" + Math.random());
  const env = { LICENCES: kv(), SECRET_MAITRE: MAITRE };
  await env.LICENCES.put("lic:#1001", JSON.stringify({ base: "#1001", email: "lea@exemple.fr", ordinateurs: [{ id: "abcdef0123456789abcdef01" }], liees: [], connues: {} }));
  vi.stubGlobal("fetch", vi.fn(async () => (vivant ? new Response("png") : Promise.reject(new Error("éteint")))));
  const appel = async (chemin: string, corps?: object) => m.default.fetch(new Request("https://lic.exemple" + chemin, corps ? { method: "POST", body: JSON.stringify(corps) } : {}), env);
  return { m, env, appel };
}
const CLE = "c".repeat(24), CLE2 = "d".repeat(24);
const ADR = "https://douce-lune-42.trycloudflare.com/t/codeSecret9/";
const inscription = (x: object = {}) => ({ licence: "#1001", ordinateur: "abcdef0123456789abcdef01", cle: CLE, adresse: ADR, ...x });

describe("le lien fixe /tel/<clé> (service des licences)", () => {
  it("seul un ordinateur activé inscrit une adresse, et seulement une adresse de passage avec son code", async () => {
    const { appel, env } = await service();
    expect((await appel("/tel", inscription({ ordinateur: "0000000000000000aaaaaaaa" }))).status).toBe(404);
    expect((await appel("/tel", inscription({ adresse: "https://mechant.fr/t/abc123/" }))).status).toBe(400);
    expect((await appel("/tel", inscription({ cle: "court" }))).status).toBe(400);
    const r = await appel("/tel", inscription());
    expect(r.status).toBe(200);
    // la clé n'est jamais rangée telle quelle
    expect([...env.LICENCES.m.keys()].some((k) => k.includes(CLE))).toBe(false);
  });
  it("mène à l'adresse du jour, avec la page à ouvrir ensuite", async () => {
    const { appel } = await service();
    await appel("/tel", inscription());
    const r = await appel(`/tel/${CLE}?suite=${encodeURIComponent("/?compte=c1#montage/v1")}`);
    expect(r.status).toBe(302);
    expect(r.headers.get("Location")).toBe(ADR + "?suite=" + encodeURIComponent("/?compte=c1#montage/v1"));
    const r2 = await appel(`/tel/${CLE}?suite=${encodeURIComponent("//mechant.fr")}`);
    expect(r2.headers.get("Location")).toBe(ADR);
  });
  it("« ajouter » explique l'écran d'accueil ; un ordinateur éteint le dit ; un lien inconnu aussi", async () => {
    const { appel } = await service();
    await appel("/tel", inscription());
    const a = await appel(`/tel/${CLE}?ajouter=1`);
    expect(a.status).toBe(200);
    const t = await a.text();
    expect(t).toMatch(/Sur l’écran d’accueil/);
    expect(t).toMatch(/Ajouter à l’écran d’accueil/);
    expect(t).toMatch(/Ouvrir Clap/);
    expect((await appel(`/tel/${"z".repeat(24)}`)).status).toBe(404);
    const { appel: appel2 } = await service(false);
    await appel2("/tel", inscription());
    const e = await appel2(`/tel/${CLE}`);
    expect(e.status).toBe(503);
    expect(await e.text()).toMatch(/Ton ordinateur ne répond pas/);
  });
  it("une nouvelle clé (nouveau code secret) efface l'ancien lien", async () => {
    const { appel } = await service();
    await appel("/tel", inscription());
    await appel("/tel", inscription({ cle: CLE2 }));
    expect((await appel(`/tel/${CLE}`)).status).toBe(404);
    expect((await appel(`/tel/${CLE2}`)).status).toBe(302);
  });
});

describe("la copie personnelle du vendeur a aussi le lien fixe (clé de propriétaire)", () => {
  it("le service l'accepte avec la bonne clé, et seulement elle", async () => {
    const { m, appel } = await service();
    const cle = await m.secretDe(MAITRE, "proprio");
    const proprio = (x: object = {}) => ({ licence: "proprio", ordinateur: "0123456789abcdef01234567", cle: CLE, adresse: ADR, proprio: cle, ...x });
    expect((await appel("/tel", proprio({ proprio: "f".repeat(64) }))).status).toBe(404);
    expect((await appel("/tel", proprio({ ordinateur: "pas-bon" }))).status).toBe(404);
    expect((await appel("/tel", proprio())).status).toBe(200);
    expect((await appel(`/tel/${CLE}`)).status).toBe(302);
  });
  it("la copie lit sa clé dans app/proprio.json ; une copie vendue (avec licence) ne s'en sert jamais", async () => {
    const m = await P();
    const d = fs.mkdtempSync(path.join(os.tmpdir(), "proprio-"));
    expect(m.identiteProprio(d)).toBe(null);
    fs.mkdirSync(path.join(d, "app"));
    fs.writeFileSync(path.join(d, "app/proprio.json"), JSON.stringify({ api: "https://lic.exemple/", proprio: "a".repeat(64) }));
    const id = m.identiteProprio(d);
    expect(id).toMatchObject({ api: "https://lic.exemple", licence: "proprio", proprio: "a".repeat(64) });
    expect(id.ordinateur).toMatch(/^[a-f0-9]{24}$/);
    expect(lire("app/serveur.mjs")).toMatch(/LIC\.CONFIG \? LIC\.identite\(\) : identiteProprio\(RACINE\)/);
    // seulement dans la copie personnelle, jamais posé sur le disque du dépôt
    const e = lire("emballer.sh");
    expect(e.indexOf("extras_perso['app/proprio.json']")).toBeGreaterThan(e.indexOf("if os.environ.get('PERSO') == '1':"));
    expect(e.indexOf("extras_perso['app/proprio.json']")).toBeLessThan(e.indexOf("raise SystemExit", e.indexOf("if os.environ.get('PERSO') == '1':")));
    expect(fs.existsSync(path.join(KIT, "app/proprio.json"))).toBe(false);
  });
});

describe("l'installeur Windows ne se met plus en pause sur un clic", () => {
  it("coupe la « Modification rapide » de sa fenêtre", () => {
    const s = lire("installer.ps1");
    expect(s).toMatch(/SetConsoleMode\(\$entree, \[uint32\]\(\(\$m -band \(-bnot 0x40\)\) -bor 0x80\)\)/);
  });
});
