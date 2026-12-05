// Clap 2.44 (fabrique-videos/kit) : les conditions de vente et d'utilisation, acceptées à l'activation (version et date gardées),
// redemandées une fois si elles changent, lisibles dans Clap même sans Internet.
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import crypto from "node:crypto";

const KIT = path.resolve(import.meta.dirname, "../fabrique-videos/kit");
const lire = (f: string) => fs.readFileSync(path.join(KIT, f), "utf8");

async function licence(L: object | null) {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), "clap-cgv-"));
  fs.mkdirSync(path.join(d, "app")); fs.mkdirSync(path.join(d, "donnees"));
  fs.writeFileSync(path.join(d, "app", "licence-config.json"), JSON.stringify({ paquet: "pilote", service: "https://licences.exemple" }));
  const mac = (() => { for (const l of Object.values(os.networkInterfaces())) for (const a of l || []) if (!a.internal && a.mac && a.mac !== "00:00:00:00:00:00") return a.mac; return ""; })();
  const emp = crypto.createHash("sha256").update([os.hostname(), os.platform(), os.arch(), (() => { try { return os.userInfo().username; } catch { return ""; } })(), mac].join("|")).digest("hex").slice(0, 24);
  if (L) fs.writeFileSync(path.join(d, "donnees", "licence.json"), JSON.stringify({ licence: "#1001", offre: "pilote", empreinte: emp, verifiee_le: new Date().toISOString(), ...L }));
  const m = await import(path.join(KIT, "app", "licence.mjs"));
  const json = (f: string, x: unknown) => { try { return JSON.parse(fs.readFileSync(f, "utf8")); } catch { return x; } };
  const ecrireJson = (f: string, o: unknown) => fs.writeFileSync(f, JSON.stringify(o));
  return { m, lic: m.creerLicence({ RACINE: d, D: path.join(d, "donnees"), json, ecrireJson, journal: () => {} }), d };
}

describe("les conditions de vente dans Clap", () => {
  it("une licence activée avant les conditions compte comme ayant accepté la première version", async () => {
    const { lic, m } = await licence({});
    expect(m.CONDITIONS).toBe(m.CONDITIONS_PREMIERE);
    expect(lic.etat().etat).toBe("ok");
  });
  it("des conditions changées bloquent Clap jusqu'à l'acceptation, qui est gardée avec sa date", async () => {
    const { lic, m, d } = await licence({ conditions: { version: "2025-01-01", date: "2025-01-01T00:00:00Z" } });
    expect(lic.etat().etat).toBe("conditions");
    expect(lic.accepterConditions("autre").erreur).toBeTruthy();
    expect(lic.accepterConditions(m.CONDITIONS).ok).toBe(true);
    expect(lic.etat().etat).toBe("ok");
    const L = JSON.parse(fs.readFileSync(path.join(d, "donnees", "licence.json"), "utf8"));
    expect(L.conditions.version).toBe(m.CONDITIONS);
    expect(Date.parse(L.conditions.date)).toBeGreaterThan(0);
  });
  it("l'activation refuse sans la case cochée (avant même de joindre le service de licence)", async () => {
    const { lic } = await licence(null);
    expect((await lic.activer("lea@exemple.fr", "1001", undefined)).erreur).toMatch(/conditions/);
  });
  it("la page propose la case, la page des conditions est servie sans licence, et un « À compléter » est signalé à l'emballage", () => {
    expect(lire("app/page.html")).toMatch(/J’ai lu et j’accepte les <a href="\/conditions"/);
    const s = lire("app/serveur.mjs");
    expect(s).toMatch(/u\.pathname === '\/conditions'/);
    expect(s).toMatch(/'POST \/api\/conditions'/);
    expect(fs.existsSync(path.join(KIT, "app", "conditions.html"))).toBe(true);
    expect(lire("emballer.sh")).toMatch(/Attention : app\/conditions\.html contient encore « À compléter »/);
    expect(lire("app/conditions.html")).toMatch(/édité par la société Clap/);
  });
});
