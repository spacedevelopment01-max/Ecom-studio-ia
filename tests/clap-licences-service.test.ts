// Clap 2.59 (fabrique-videos/kit/vendeur/licences/service.js) : le service des licences qui remplace Polar. La vente se fait
// sur la boutique Shopify ; le service lit les commandes et donne à Clap son offre, ses nouveautés et les secrets qui ouvrent
// les recettes, sur 2 ordinateurs au plus.
import { afterEach, describe, expect, it, vi } from "vitest";
import path from "node:path";
import crypto from "node:crypto";

const SERVICE = path.resolve(import.meta.dirname, "../fabrique-videos/kit/vendeur/licences/service.js");
const MAITRE = "m".repeat(40);
type Cmd = { name: string; email: string; status?: string; cancelled?: boolean; skus: [string, number][] };

function kv() {
  const m = new Map<string, string>();
  return { m, get: async (k: string, t?: string) => (m.has(k) ? (t === "json" ? JSON.parse(m.get(k)!) : m.get(k)) : null), put: async (k: string, v: string) => { m.set(k, v); } };
}
function boutique(cmds: Cmd[]) {
  const appels: string[] = [];
  vi.stubGlobal("fetch", vi.fn(async (url: string, o: any = {}) => {
    if (String(url).includes("/admin/oauth/access_token")) return new Response(JSON.stringify({ access_token: "jeton", expires_in: 86399 }));
    if (String(url).includes("graphql.json")) {
      const q = JSON.parse(o.body).variables.q as string; appels.push(q);
      const L = cmds.filter((c) => q.startsWith("name:") ? c.name === q.slice(5) : q.startsWith("email:") ? c.email.toLowerCase() === q.slice(7, -1).toLowerCase() : false);
      return new Response(JSON.stringify({ data: { orders: { nodes: L.map((c) => ({ name: c.name, email: c.email, cancelledAt: c.cancelled ? "2026-12-01" : null, displayFinancialStatus: c.status || "PAID",
        customer: { email: c.email, firstName: "Léa", lastName: "Martin" }, lineItems: { nodes: c.skus.map(([sku, n]) => ({ sku, currentQuantity: n })) } })) } } }));
    }
    if (String(url).includes("maj.json")) return new Response(JSON.stringify({ telechargements: { pilote: { windows: { url: "https://fichiers/clap-pilote-windows.zip" } }, createur: { windows: { url: "https://fichiers/clap-createur-windows.zip" } } } }));
    return new Response("{}", { status: 404 });
  }));
  return appels;
}
async function service() {
  const m = await import(SERVICE + "?t=" + Math.random());
  const env = { BOUTIQUE: "essai.myshopify.com", SHOPIFY_ID: "id", SHOPIFY_SECRET: "s", MAJ_URL: "https://fichiers/maj.json", LICENCES: kv() };
  await env.LICENCES.put("secret_maitre", MAITRE);
  const post = async (chemin: string, corps: object) => { const r = await m.default.fetch(new Request("https://lic.exemple" + chemin, { method: "POST", body: JSON.stringify(corps) }), env); return { code: r.status, j: await r.json() }; };
  return { m, env, post };
}
const ORDI = (n: number) => String(n).repeat(24).slice(0, 24).replace(/\d/g, (x) => "abcdef0123"[Number(x)]);
const hmac = (nom: string) => crypto.createHmac("sha256", MAITRE).update("clap|" + nom).digest("hex");
afterEach(() => vi.unstubAllGlobals());

describe("ce que les commandes donnent", () => {
  it("Créateur, Pilote, le passage, les nouveautés, et les remboursements", async () => {
    const { m } = await service();
    const C = (nom: string, skus: [string, number][], statut = "PAID") => ({ nom, statut, annulee: false, lignes: skus.map(([sku, quantite]) => ({ sku, quantite })) });
    expect(m.droits([C("#1001", [["CLAP-CREATEUR", 1]])])).toEqual({ offre: "createur", base: "#1001", nouveautes: [] });
    expect(m.droits([C("#1001", [["CLAP-CREATEUR", 1]]), C("#1005", [["CLAP-PASSAGE-PILOTE", 1], ["CLAP-NOUVEAUTE-3D", 1]])]).offre).toBe("pilote");
    expect(m.droits([C("#1001", [["CLAP-CREATEUR", 1]]), C("#1005", [["CLAP-NOUVEAUTE-3D", 1]])]).nouveautes).toEqual(["3d"]);
    expect(m.droits([C("#1001", [["CLAP-CREATEUR", 1]], "REFUNDED")]).offre).toBe(null);
    expect(m.droits([C("#1001", [["CLAP-CREATEUR", 0]], "PARTIALLY_REFUNDED")]).offre).toBe(null);
    expect(m.droits([C("#1002", [["CLAP-PASSAGE-PILOTE", 1]])]).offre).toBe(null);
    expect(m.droits([C("#1003", [["CLAP-NOUVEAUTE-3D", 1]])]).nouveautes).toEqual([]);
  });
  it("le secret d'une offre est le même que celui des paquets (HMAC du secret maître)", async () => {
    const { m } = await service();
    expect(await m.secretDe(MAITRE, "offre:pilote")).toBe(hmac("offre:pilote"));
  });
});

describe("activer, vérifier, libérer", () => {
  it("il faut le numéro ET l'adresse e-mail de la commande", async () => {
    boutique([{ name: "#1001", email: "lea@exemple.fr", skus: [["CLAP-CREATEUR", 1]] }]);
    const { post } = await service();
    expect((await post("/activer", { email: "autre@exemple.fr", commande: "1001", ordinateur: ORDI(1) })).code).toBe(404);
    const r = await post("/activer", { email: " Lea@Exemple.fr ", commande: "#1001", ordinateur: ORDI(1), nom_ordinateur: "PC salon" });
    expect(r.code).toBe(200);
    expect(r.j).toMatchObject({ ok: true, licence: "#1001", offre: "createur", nom: "Léa Martin", secret: hmac("offre:createur") });
  });
  it("2 ordinateurs au plus ; une place inutilisée depuis 30 jours est reprise", async () => {
    boutique([{ name: "#1001", email: "lea@exemple.fr", skus: [["CLAP-PILOTE", 1]] }]);
    const { post, env } = await service();
    for (const n of [1, 2]) expect((await post("/activer", { email: "lea@exemple.fr", commande: "1001", ordinateur: ORDI(n) })).code).toBe(200);
    expect((await post("/activer", { email: "lea@exemple.fr", commande: "1001", ordinateur: ORDI(1) })).code).toBe(200);   // le même : pas de place en plus
    const r3 = await post("/activer", { email: "lea@exemple.fr", commande: "1001", ordinateur: ORDI(3) });
    expect(r3.code).toBe(403); expect(r3.j.erreur).toContain("déjà activé sur 2 ordinateurs");
    const L = JSON.parse(env.LICENCES.m.get("lic:#1001")!); L.ordinateurs[0].vu = Date.now() - 31 * 864e5; env.LICENCES.m.set("lic:#1001", JSON.stringify(L));
    expect((await post("/activer", { email: "lea@exemple.fr", commande: "1001", ordinateur: ORDI(3) })).code).toBe(200);
    expect((await post("/verifier", { licence: "#1001", ordinateur: ORDI(1) })).j.retiree).toBe(true);
    await post("/liberer", { licence: "#1001", ordinateur: ORDI(2) });
    expect((await post("/verifier", { licence: "#1001", ordinateur: ORDI(2) })).j.retiree).toBe(true);
    expect((await post("/verifier", { licence: "#1001", ordinateur: ORDI(3) })).j.ok).toBe(true);
  });
  it("le passage à Pilote et une nouveauté achetés plus tard arrivent à la vérification ; un remboursement retire la licence", async () => {
    const cmds: Cmd[] = [{ name: "#1001", email: "lea@exemple.fr", skus: [["CLAP-CREATEUR", 1]] }];
    boutique(cmds);
    const { post } = await service();
    await post("/activer", { email: "lea@exemple.fr", commande: "1001", ordinateur: ORDI(1) });
    cmds.push({ name: "#1007", email: "lea@exemple.fr", skus: [["CLAP-PASSAGE-PILOTE", 1]] }, { name: "#1008", email: "LEA@exemple.fr", skus: [["CLAP-NOUVEAUTE-3D", 1]] });
    const v = await post("/verifier", { licence: "#1001", ordinateur: ORDI(1) });
    expect(v.j).toMatchObject({ offre: "pilote", secret: hmac("offre:pilote"), nouveautes: { "3d": hmac("nouveaute:3d") } });
    cmds[0].status = "REFUNDED";
    expect((await post("/verifier", { licence: "#1001", ordinateur: ORDI(1) })).j.retiree).toBe(true);
  });
  it("une commande faite avec une autre adresse e-mail s'ajoute à la licence", async () => {
    const cmds: Cmd[] = [{ name: "#1001", email: "lea@exemple.fr", skus: [["CLAP-CREATEUR", 1]] }, { name: "#1010", email: "pro@exemple.fr", skus: [["CLAP-NOUVEAUTE-3D", 1]] }];
    boutique(cmds);
    const { post } = await service();
    await post("/activer", { email: "lea@exemple.fr", commande: "1001", ordinateur: ORDI(1) });
    expect((await post("/ajouter", { licence: "#1001", ordinateur: ORDI(1), commande: "1010", email: "lea@exemple.fr" })).code).toBe(404);
    const r = await post("/ajouter", { licence: "#1001", ordinateur: ORDI(1), commande: "1010", email: "pro@exemple.fr" });
    expect(Object.keys(r.j.nouveautes)).toEqual(["3d"]);
  });
  it("une commande qui ne contient pas Clap n'active rien ; Shopify absent = réessayer plus tard", async () => {
    boutique([{ name: "#1003", email: "lea@exemple.fr", skus: [["CLAP-NOUVEAUTE-3D", 1]] }]);
    const { post } = await service();
    const r = await post("/activer", { email: "lea@exemple.fr", commande: "1003", ordinateur: ORDI(1) });
    expect(r.code).toBe(403); expect(r.j.erreur).toContain("ne contient pas Clap");
    vi.stubGlobal("fetch", vi.fn(async () => { throw new Error("réseau"); }));
    expect((await post("/activer", { email: "lea@exemple.fr", commande: "1003", ordinateur: ORDI(1) })).code).toBe(503);
  });
  it("le téléchargement donne le paquet de l'offre achetée, seulement à l'acheteur", async () => {
    boutique([{ name: "#1001", email: "lea@exemple.fr", skus: [["CLAP-PILOTE", 1]] }]);
    const { m, env } = await service();
    const get = (q: string) => m.default.fetch(new Request("https://lic.exemple/telecharger?" + q), env);
    const r = await get("commande=%231001&email=lea%40exemple.fr&systeme=windows");
    expect(r.status).toBe(302); expect(r.headers.get("Location")).toBe("https://fichiers/clap-pilote-windows.zip");
    expect((await get("commande=1001&email=x%40y.fr")).status).toBe(404);
  });
});
