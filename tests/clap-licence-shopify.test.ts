// Clap 2.59 (fabrique-videos/kit/app/licence.mjs) : Clap s'active avec l'adresse e-mail et le numéro de commande Shopify, auprès
// du service des licences ; il range le secret de son offre et de ses nouveautés scellé à l'ordinateur, voit tout seul un
// passage à Pilote ou une nouveauté achetés plus tard, et ouvre la boutique avec l'adresse e-mail déjà remplie.
import { afterEach, describe, expect, it, vi } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import crypto from "node:crypto";

const KIT = path.resolve(import.meta.dirname, "../fabrique-videos/kit");
const sec = (n: string) => crypto.createHmac("sha256", "m".repeat(40)).update("clap|" + n).digest("hex");
afterEach(() => vi.unstubAllGlobals());

async function monter(reponses: Record<string, any>) {
  const coffre = await import(path.join(KIT, "app", "coffre.mjs"));
  const d = fs.mkdtempSync(path.join(os.tmpdir(), "clap-lic-"));
  fs.mkdirSync(path.join(d, "app")); fs.mkdirSync(path.join(d, "donnees"));
  fs.writeFileSync(path.join(d, "app", "licence-config.json"), JSON.stringify({ paquet: "createur", service: "https://licences.exemple", boutique: "https://boutique.exemple",
    variantes: { passage: "4455667788" }, offres: { createur: coffre.empreinteOffre(sec("offre:createur")), pilote: coffre.empreinteOffre(sec("offre:pilote")) } }));
  const appels: any[] = [];
  vi.stubGlobal("fetch", vi.fn(async (url: string, o: any) => { const a = String(url).split("/").pop()!; appels.push({ a, corps: JSON.parse(o.body) });
    const r = typeof reponses[a] === "function" ? reponses[a]() : reponses[a]; return new Response(JSON.stringify(r.j), { status: r.code || 200 }); }));
  const m = await import(path.join(KIT, "app", "licence.mjs") + "?t=" + Math.random());
  const json = (f: string, x: unknown) => { try { return JSON.parse(fs.readFileSync(f, "utf8")); } catch { return x; } };
  const lic = m.creerLicence({ RACINE: d, D: path.join(d, "donnees"), json, ecrireJson: (f: string, o: unknown) => fs.writeFileSync(f, JSON.stringify(o)), journal: () => {} });
  return { m, lic, d, appels, coffre };
}
const OK = (offre: string, nouveautes: Record<string, string> = {}) => ({ j: { ok: true, licence: "#1001", offre, secret: sec("offre:" + offre), nouveautes, email: "lea@exemple.fr", nom: "Léa Martin" } });

describe("la licence de Clap par la boutique", () => {
  it("s'active avec l'adresse e-mail et le numéro de commande ; la clé des recettes s'ouvre", async () => {
    const { lic, m, appels, coffre, d } = await monter({ activer: OK("createur") });
    expect((await lic.activer("pas-une-adresse", "1001", m.CONDITIONS)).erreur).toContain("adresse e-mail");
    expect((await lic.activer("lea@exemple.fr", "", m.CONDITIONS)).erreur).toContain("numéro de commande");
    expect((await lic.activer("lea@exemple.fr", "#1001", m.CONDITIONS)).ok).toBe(true);
    expect(appels[0]).toMatchObject({ a: "activer", corps: { email: "lea@exemple.fr", commande: "#1001" } });
    expect(lic.etat()).toMatchObject({ etat: "ok", offre: "createur", commande: "#1001", nom: "Léa Martin" });
    expect(lic.cleRecettes()?.equals(coffre.cleOffre(sec("offre:createur")))).toBe(true);
    expect(fs.readFileSync(path.join(d, "donnees", "licence.json"), "utf8")).not.toContain(sec("offre:createur"));   // scellé, jamais en clair
  });
  it("le refus du service est dit au client", async () => {
    const { lic, m } = await monter({ activer: { code: 403, j: { erreur: "Clap est déjà activé sur 2 ordinateurs avec cette commande." } } });
    expect((await lic.activer("lea@exemple.fr", "1001", m.CONDITIONS)).erreur).toContain("déjà activé sur 2 ordinateurs");
  });
  it("le passage à Pilote et une nouveauté arrivent à la vérification ; un remboursement retire la licence", async () => {
    let r: any = OK("createur");
    const { lic, m, coffre } = await monter({ activer: OK("createur"), verifier: () => r });
    await lic.activer("lea@exemple.fr", "1001", m.CONDITIONS);
    expect(lic.modulesActifs(["3d"])).toEqual([]);
    r = OK("pilote", { "3d": sec("nouveaute:3d") });
    expect(await lic.verifier(true)).toMatchObject({ change: true, offre_avant: "createur", offre: "pilote" });
    expect(lic.etat().offre).toBe("pilote");
    expect(lic.modulesActifs(["3d", "autre"])).toEqual(["3d"]);
    expect(lic.cleModule("3d")?.equals(coffre.cleOffre(sec("nouveaute:3d")))).toBe(true);
    r = { code: 404, j: { retiree: true, message: "Cette licence n’est plus valable : la commande a été remboursée ou annulée." } };
    await lic.verifier(true);
    expect(lic.etat().etat).toBe("refusee");
    expect(lic.cleRecettes()).toBe(null);
    expect(lic.modulesActifs(["3d"])).toEqual([]);
  });
  it("sans Internet, la licence reste valable (21 jours)", async () => {
    const { lic, m } = await monter({ activer: OK("createur") });
    await lic.activer("lea@exemple.fr", "1001", m.CONDITIONS);
    vi.stubGlobal("fetch", vi.fn(async () => { throw new Error("hors ligne"); }));
    await lic.verifier(true);
    expect(lic.etat().etat).toBe("ok");
  });
  it("le passage à Pilote ouvre la boutique avec l'adresse e-mail déjà remplie", async () => {
    const { lic, m } = await monter({ activer: OK("createur") });
    await lic.activer("lea@exemple.fr", "1001", m.CONDITIONS);
    const u = new URL(lic.urlAchat("passage"));
    expect(u.origin + u.pathname).toBe("https://boutique.exemple/cart/4455667788:1");
    expect(u.searchParams.get("checkout[email]")).toBe("lea@exemple.fr");
    expect(lic.urlAchat("nouveaute", "A_REMPLIR")).toBe(null);
  });
});

describe("les écrans de Clap pour la boutique", () => {
  const p = fs.readFileSync(path.join(KIT, "app/page.html"), "utf8"), s = fs.readFileSync(path.join(KIT, "app/serveur.mjs"), "utf8");
  it("l'activation demande l'adresse e-mail et le numéro de commande, jamais une clé", () => {
    expect(p).toContain('id="lic_email"'); expect(p).toContain('id="lic_commande"');
    expect(p).toContain("body: JSON.stringify({email, commande, accord: E.licence?.conditions_version})");
    expect(p).not.toContain('id="cle_lic"'); expect(p).not.toContain("url_espace");
  });
  it("le passage à Pilote et les nouveautés s'achètent depuis Clap, qui guette le paiement et installe tout seul", () => {
    expect(p.match(/data-a="acheter" data-v="passage"/g)?.length).toBe(3);
    expect(p).toContain('data-a="acheter" data-v="nouveaute"');
    expect(s).toContain("async 'POST /api/acheter'(req, res)");
    expect(s).toContain("surveillerAchat();");
    expect(s).toMatch(/if \(licenceOk\(\)\) for \(const n of catalogue\(\)\) if \(n\.achetee && !n\.installee/);
    expect(s).not.toContain("nouveautes/activer");
  });
  it("une commande faite avec une autre adresse e-mail peut rejoindre la licence", () => {
    expect(p).toContain('data-a="ajouterCommande"');
    expect(s).toContain("async 'POST /api/licence/commande'(req, res)");
  });
  it("une nouvelle version s'annonce dans une fenêtre au démarrage ; « Plus tard » la renvoie au lendemain", () => {
    expect(p).toContain("proposerMaj();");
    expect(p).toContain("if (G.dialogue === 'maj' && E?.maj)");
    expect(p).toContain("lu('clap_maj_plus_tard') === new Date().toISOString().slice(0, 10)");
    expect(p).toContain('data-a="majPlusTard">Plus tard</button>');
  });
});
