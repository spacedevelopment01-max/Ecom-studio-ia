// Clap 2.70 (fabrique-videos/kit) : « Ne plus la publier ». Une vidéo programmée chez Post for Me y est supprimée, puis revient
// « À publier » ; jamais une vidéo déjà partie ni une qui part dans les 2 minutes ; Pilote ne la reprogramme plus tout seul.
// « Annuler la décision » marche aussi pour une vidéo qui devait partir toute seule (pas encore chez Post for Me).
import { afterEach, describe, expect, it, vi } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const KIT = path.resolve(import.meta.dirname, "../fabrique-videos/kit");

async function monter(etat: any, statutDelete = 200) {
  const D = fs.mkdtempSync(path.join(os.tmpdir(), "clap-annuler-"));
  fs.writeFileSync(path.join(D, "cle-postforme.txt"), "cle-essai-1234567890");
  const routes: Record<string, any> = {}, appels: any[] = [];
  vi.stubGlobal("fetch", vi.fn(async (url: string, o: any = {}) => { appels.push({url, method: o.method || "GET"}); return new Response("{}", {status: o.method === "DELETE" ? statutDelete : 200}); }));
  const m = await import(path.join(KIT, "app", "auto.mjs") + "?t=" + Math.random());
  const res: any = {};
  const A = m.installer({fs, path, D, RACINE: KIT, PY: "python3", ENV_CLAUDE: {}, attendreOutil: async () => "", json: (_f: string, d: any) => d,
    lire: () => etat, modifier: (_c: string, f: any) => f(etat), liste: () => ({actif: "a", comptes: [{id: "a"}]}), dossier: () => D, compteDe: () => "a",
    journal: () => {}, nouvelId: () => "x", corpsJson: async (req: any) => req.corps, envoyer: (_r: any, code: number, corps: string) => { res.code = code; res.corps = JSON.parse(corps); },
    controleOk: () => true, routes, P: {}, executer: () => ({})});
  return {routes, res, appels, A};
}
afterEach(() => { vi.unstubAllGlobals(); });

describe("ne plus publier une vidéo programmée", () => {
  it("supprimée chez Post for Me, elle revient « À publier », et Pilote ne la reprogramme plus", async () => {
    vi.useFakeTimers();
    const dans1h = new Date(Date.now() + 3600e3).toISOString();
    const etat: any = {videos: {v1: {id: "v1", diffusion: {mode: "auto"}, publication_auto: {statut: "programmee", post_id: "sp_42", prevue: dans1h, essais: 2}}}};
    const {routes, res, appels, A} = await monter(etat);
    await routes["POST /api/publier/annuler"]({corps: {compte: "a", video: "v1"}}, {});
    expect(res.code).toBe(200);
    expect(appels.find((x) => x.method === "DELETE").url).toContain("/v1/social-posts/sp_42");
    expect(etat.videos.v1.publication_auto).toBeUndefined(); expect(etat.videos.v1.diffusion).toBeUndefined();
    expect(etat.videos.v1.pas_par_pilote).toBe(true); expect(etat.videos.v1.publication_essais).toBe(2);
    A.arreter(); vi.useRealTimers();
  });
  it("jamais une vidéo partie, ni une qui part dans un instant, ni si Post for Me refuse", async () => {
    vi.useFakeTimers();
    const etat: any = {videos: {p: {id: "p", publication_auto: {statut: "publiee"}}, e: {id: "e", publication_auto: {statut: "envoyee"}},
      bientot: {id: "bientot", diffusion: {}, publication_auto: {statut: "programmee", post_id: "sp_1", prevue: new Date(Date.now() + 30e3).toISOString()}},
      refus: {id: "refus", diffusion: {}, publication_auto: {statut: "programmee", post_id: "sp_2", prevue: new Date(Date.now() + 3600e3).toISOString()}}}};
    const {routes, res, A} = await monter(etat, 400);
    for (const v of ["p", "e"]) { await routes["POST /api/publier/annuler"]({corps: {video: v}}, {}); expect(res.corps.erreur).toContain("déjà partie"); }
    await routes["POST /api/publier/annuler"]({corps: {video: "bientot"}}, {}); expect(res.corps.erreur).toContain("dans un instant");
    await routes["POST /api/publier/annuler"]({corps: {video: "refus"}}, {}); expect(res.corps.erreur).toContain("Post for Me n’a pas voulu");
    expect(etat.videos.refus.publication_auto.statut).toBe("programmee");
    A.arreter(); vi.useRealTimers();
  });
  it("Pilote saute une vidéo retirée ; « Annuler la décision » marche pour une vidéo qui devait partir toute seule ; la page a le bouton", () => {
    const a = fs.readFileSync(path.join(KIT, "app/auto.mjs"), "utf8"), s = fs.readFileSync(path.join(KIT, "app/serveur.mjs"), "utf8"), p = fs.readFileSync(path.join(KIT, "app/page.html"), "utf8");
    expect(a).toContain("if (e.videos?.[id]?.pas_par_pilote) continue;");
    const f = new Function(s.slice(s.indexOf("function marquerPubliee"), s.indexOf("// ——— le chef d'orchestre")) + "\nreturn marquerPubliee;")();
    const v: any = {diffusion: {mode: "auto"}}; f(v, false); expect(v.diffusion).toBeUndefined(); expect(v.pas_par_pilote).toBe(true);
    expect(s).toContain("if (d.source !== 'pilote') delete v.pas_par_pilote;");
    expect(p).toContain('data-a="nePlusPublier"');
  });
});
