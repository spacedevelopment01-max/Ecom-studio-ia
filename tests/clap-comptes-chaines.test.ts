// Clap 2.58 (fabrique-videos/kit) : chaque compte de réseau (Post for Me) appartient à une seule chaîne. Un compte relié depuis
// une chaîne porte son étiquette (external_id « clap:<chaîne> ») et s'y coche tout seul ; un compte déjà pris par une autre
// chaîne est grisé et refusé à l'enregistrement.
import { afterEach, describe, expect, it, vi } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const KIT = path.resolve(import.meta.dirname, "../fabrique-videos/kit");

async function monter(etats: Record<string, any>, comptesPFM: any[]) {
  const D = fs.mkdtempSync(path.join(os.tmpdir(), "clap-chaines-"));
  fs.writeFileSync(path.join(D, "cle-postforme.txt"), "cle-essai-1234567890");
  const routes: Record<string, any> = {}, appels: any[] = [];
  vi.stubGlobal("fetch", vi.fn(async (url: string, o: any = {}) => {
    appels.push({url, method: o.method || "GET", corps: o.body ? JSON.parse(o.body) : null});
    const j = String(url).includes("/v1/social-accounts?") ? {data: comptesPFM} : String(url).includes("auth-url") ? {url: "https://exemple/relier"} : {};
    return new Response(JSON.stringify(j), {status: 200});
  }));
  const liste = () => ({actif: "a", comptes: Object.keys(etats).map((id) => ({id, nom: etats[id].nom}))});
  const m = await import(path.join(KIT, "app", "auto.mjs") + "?t=" + Math.random());
  const res: any = {};
  const envoyer = (_r: any, code: number, corps: string) => { res.code = code; res.corps = JSON.parse(corps); };
  const A = m.installer({fs, path, D, RACINE: KIT, PY: "python3", ENV_CLAUDE: {}, attendreOutil: async () => "", json: (_f: string, d: any) => d,
    lire: (c: string) => etats[c], modifier: (c: string, f: any) => f(etats[c]), liste, dossier: () => D, compteDe: (c: string) => (etats[c] ? c : "a"),
    journal: () => {}, nouvelId: () => "x", corpsJson: async (req: any) => req.corps, envoyer, controleOk: () => true, routes, P: {}, executer: () => ({})});
  return {routes, res, appels, A};
}
afterEach(() => { vi.unstubAllGlobals(); });

describe("un compte de réseau par chaîne", () => {
  it("les comptes sont rangés : ceux de la chaîne, les libres, puis ceux d'une autre chaîne", async () => {
    vi.useFakeTimers();
    const etats = {a: {nom: "Histoires", publication_auto: {comptes: [{id: "spc_1", platform: "tiktok"}]}}, b: {nom: "Quiz", publication_auto: {comptes: [{id: "spc_2", platform: "youtube"}]}}};
    const {routes, res, A} = await monter(etats, [
      {id: "spc_2", platform: "youtube", username: "QuizTube"}, {id: "spc_3", platform: "instagram", username: "libre"},
      {id: "spc_1", platform: "tiktok", username: "@histoires"}, {id: "spc_4", platform: "facebook", username: "Page Histoires", external_id: "clap:a"},
      {id: "spc_5", platform: "threads", username: "relie_ailleurs", external_id: "clap:b:threads-x1"}, {id: "spc_6", platform: "youtube", username: "Histoires TV", external_id: "clap:a:spc_6"}]);
    await routes["GET /api/postforme/comptes"]({}, {}, new URL("http://x/api/postforme/comptes?compte=a"));
    const L = res.corps.comptes;
    expect(L.map((x: any) => x.id)).toEqual(["spc_1", "spc_4", "spc_6", "spc_3", "spc_2", "spc_5"]);
    expect(L.find((x: any) => x.id === "spc_6")).toMatchObject({ici: true, nouveau: true});
    expect(L.find((x: any) => x.id === "spc_4")).toMatchObject({ici: true, nouveau: true});
    expect(L.find((x: any) => x.id === "spc_2")).toMatchObject({ailleurs: true, chaine: {id: "b", nom: "Quiz"}});
    // relié depuis une autre chaîne, même pas encore enregistré là-bas : il est à elle, jamais « libre » ici (2.69)
    expect(L.find((x: any) => x.id === "spc_5")).toMatchObject({ailleurs: true, relie_depuis: {id: "b", nom: "Quiz"}, chaine: {id: "b", nom: "Quiz"}});
    expect(JSON.stringify(L)).not.toContain("etiquette");
    // où publie chaque chaîne : ses comptes cochés, pour voir qu'aucune ne partage un compte
    expect(res.corps.chaines).toEqual([{id: "a", nom: "Histoires", actif: false, comptes: [{id: "spc_1", platform: "tiktok", nom: ""}]}, {id: "b", nom: "Quiz", actif: false, comptes: [{id: "spc_2", platform: "youtube", nom: ""}]}]);
    A.arreter(); vi.useRealTimers();
  });
  it("relier n'envoie aucune étiquette : Post for Me refuse de relier de nouveau un compte connu sous une autre étiquette", async () => {
    vi.useFakeTimers();
    const {routes, appels, A} = await monter({a: {nom: "Histoires"}, b: {nom: "Quiz"}}, []);
    await routes["POST /api/postforme/relier"]({corps: {platform: "tiktok", compte: "b"}}, {});
    const corps = appels.find((x) => x.url.includes("auth-url")).corps;
    expect(corps).toMatchObject({platform: "tiktok", force_reauth: true});
    expect(corps.external_id).toBeUndefined();
    A.arreter(); vi.useRealTimers();
  });
  it("un compte relié depuis une chaîne s'y coche tout seul à son retour (2.69), sans jamais prendre celui d'une autre chaîne", async () => {
    vi.useFakeTimers();
    const etats: any = {a: {nom: "Histoires"}, b: {nom: "Quiz", publication_auto: {comptes: [{id: "spc_8", platform: "youtube"}]}}};
    const L: any[] = [{id: "spc_1", platform: "instagram", username: "insta"}];
    const {routes, res, appels, A} = await monter(etats, L);
    await routes["POST /api/postforme/relier"]({corps: {platform: "youtube", compte: "a"}}, {});
    expect(etats.a.postforme_relier).toMatchObject({platform: "youtube", avant: ["spc_1"]});
    L.push({id: "spc_9", platform: "youtube", username: "Ma chaîne YT"}, {id: "spc_8", platform: "youtube", username: "QuizTube"});
    await routes["GET /api/postforme/comptes"]({}, {}, new URL("http://x/api/postforme/comptes?compte=a"));
    const C = res.corps.comptes;
    expect(C.find((x: any) => x.id === "spc_9")).toMatchObject({ici: true, nouveau: true});
    // il reçoit tout de suite l'étiquette de sa chaîne : les autres chaînes le voient pris
    expect(appels.find((x) => x.method === "PATCH" && x.url.includes("spc_9")).corps).toEqual({external_id: "clap:a"});
    expect(C.find((x: any) => x.id === "spc_8")).toMatchObject({ailleurs: true});
    expect(C.find((x: any) => x.id === "spc_1").ici).toBeFalsy();
    await routes["POST /api/publication-auto"]({corps: {compte: "a", actif: true, comptes: [{id: "spc_9", platform: "youtube", nom: "Ma chaîne YT"}]}}, {});
    expect(etats.a.postforme_relier).toBeUndefined();
    A.arreter(); vi.useRealTimers();
  });
  it("« Le prendre ici » : un compte relié depuis une autre chaîne change de chaîne, jamais un compte qui y publie déjà", async () => {
    vi.useFakeTimers();
    const etats: any = {a: {nom: "Histoires"}, b: {nom: "Quiz", publication_auto: {comptes: [{id: "spc_2", platform: "youtube"}]}}};
    const {routes, res, appels, A} = await monter(etats, []);
    await routes["POST /api/postforme/prendre"]({corps: {compte: "a", id: "spc_2"}}, {});
    expect(res.code).toBe(400); expect(res.corps.erreur).toContain("publie déjà pour la chaîne « Quiz »");
    await routes["POST /api/postforme/prendre"]({corps: {compte: "a", id: "spc_7"}}, {});
    expect(res.code).toBe(200);
    expect(appels.find((x) => x.method === "PATCH" && x.url.includes("spc_7")).corps).toEqual({external_id: "clap:a"});
    A.arreter(); vi.useRealTimers();
  });
  it("un compte déjà pris par une autre chaîne est refusé ; un compte gardé reçoit l'étiquette de sa chaîne", async () => {
    vi.useFakeTimers();
    const etats: any = {a: {nom: "Histoires"}, b: {nom: "Quiz", publication_auto: {comptes: [{id: "spc_2", platform: "youtube"}]}}};
    const {routes, res, appels, A} = await monter(etats, []);
    await routes["POST /api/publication-auto"]({corps: {compte: "a", actif: true, comptes: [{id: "spc_2", platform: "youtube", nom: "QuizTube"}]}}, {});
    expect(res.code).toBe(400);
    expect(res.corps.erreur).toContain("publie déjà pour la chaîne « Quiz »");
    expect(etats.a.publication_auto).toBeUndefined();
    await routes["POST /api/publication-auto"]({corps: {compte: "a", actif: true, comptes: [{id: "spc_9", platform: "tiktok", nom: "@histoires"}]}}, {});
    expect(res.code).toBe(200);
    expect(etats.a.publication_auto.comptes.map((x: any) => x.id)).toEqual(["spc_9"]);
    const patch = appels.find((x) => x.method === "PATCH");
    expect(patch.url).toContain("/v1/social-accounts/spc_9");
    expect(patch.corps).toEqual({external_id: "clap:a"});
    A.arreter(); vi.useRealTimers();
  });
  it("la page range les comptes par chaîne, coche ceux reliés ici et ne coche jamais ceux d'une autre chaîne", () => {
    const p = fs.readFileSync(path.join(KIT, "app/page.html"), "utf8");
    expect(p).toContain("function caseComptes(L)");
    expect(p).toContain("Déjà pris par une autre chaîne");
    expect(p).toContain("function recapChaines(Z)");
    expect(p).toContain("window.addEventListener('focus', () => { if (G.relierEnCours");
    expect(p).toContain("'cette chaîne' : 'à enregistrer'");
    expect(p).toContain("Où publie chacune de tes chaînes");
    expect(p).toContain("il a été relié dans un autre projet Post for Me que celui de ta clé");
    expect(p).toContain("filter((a) => a.nouveau && a.pris && !G.choixF.has(a.id))");
    expect(p).toContain("a.pris && !a.ailleurs && G.choixF?.has(a.id)");
    expect(p).toContain("body: JSON.stringify({platform, compte: E.compte})");
    expect(p).toContain("choisis bien le compte de la chaîne");
  });
});

describe("relier un réseau depuis la fenêtre de Clap (Windows)", () => {
  it("la page n'ouvre jamais de fenêtre vide d'avance et ne remplace jamais la page de Clap", () => {
    const p = fs.readFileSync(path.join(KIT, "app/page.html"), "utf8");
    expect(p).not.toContain("window.open(''");
    expect(p).not.toMatch(/location\.href = j\.url/);
    expect(p).toContain("function ouvrirDehors(url) { try { window.open(url, '_blank', 'noopener'); } catch {} }");
  });
  it("la fenêtre n'envoie à Windows que de vraies adresses, et un lien parti au navigateur n'est pas un arrêt de Clap", () => {
    const c = fs.readFileSync(path.join(KIT, "lanceurs/fenetre/Clap.cs"), "utf8");
    expect(c.match(/if \(!\(a\.Uri\.StartsWith\("http:\/\/"\) \|\| a\.Uri\.StartsWith\("https:\/\/"\) \|\| a\.Uri\.StartsWith\("mailto:"\)\)\) return;/g)?.length).toBe(2);
    expect(c).toContain("if (!a.IsSuccess && a.WebErrorStatus == CoreWebView2WebErrorStatus.OperationCanceled) return;");
  });
});
