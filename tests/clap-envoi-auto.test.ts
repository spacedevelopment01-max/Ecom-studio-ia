// Clap 2.72 (fabrique-videos/kit) : une vidéo décidée ne reste jamais bloquée en silence. Ce qui l'empêche de partir chez
// Post for Me est écrit sur elle (attente_envoi) et montré. Elle garde sa date et son heure de base (règle du propriétaire) ;
// si cette heure est passée (Clap fermé), elle part dès que possible, en le disant (diffusion.decalee).
// Une vidéo décidée pendant que la publication automatique était arrêtée peut « partir toute seule ».
import { afterEach, describe, expect, it, vi } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const KIT = path.resolve(import.meta.dirname, "../fabrique-videos/kit");

async function monter(etat: any, controle = true) {
  const D = fs.mkdtempSync(path.join(os.tmpdir(), "clap-envoi-"));
  fs.writeFileSync(path.join(D, "cle-postforme.txt"), "cle-essai-1234567890");
  const routes: Record<string, any> = {}, appels: any[] = [];
  vi.stubGlobal("fetch", vi.fn(async (url: string, o: any = {}) => { appels.push({url, method: o.method || "GET"}); return new Response("{}", {status: 200}); }));
  const m = await import(path.join(KIT, "app", "auto.mjs") + "?t=" + Math.random());
  const res: any = {};
  const creneauDe = () => ({jour: 3, heure: "18h30", t: new Date(Date.now() + 26 * 3600e3)});
  const A = m.installer({fs, path, D, RACINE: KIT, PY: "python3", ENV_CLAUDE: {}, attendreOutil: async () => "", json: (_f: string, d: any) => d,
    lire: () => etat, modifier: (_c: string, f: any) => f(etat), liste: () => ({actif: "a", comptes: [{id: "a"}]}), dossier: () => D, compteDe: () => "a",
    journal: () => {}, nouvelId: () => "x", corpsJson: async (req: any) => req.corps, envoyer: (_r: any, code: number, corps: string) => { res.code = code; res.corps = JSON.parse(corps); },
    controleOk: () => controle, routes, P: {}, executer: () => ({}), creneauDe, localIso: (d: Date) => d.toISOString().slice(0, 19), quandTxt: String});
  return {routes, res, appels, A};
}
afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });
const pa = {actif: true, service: "postforme", comptes: [{id: "spc_1", platform: "youtube"}]};
const hier = () => new Date(Date.now() - 20 * 3600e3).toISOString().slice(0, 19);

describe("une vidéo décidée ne reste jamais bloquée en silence", () => {
  it("son heure ratée (Clap fermé) : elle garde sa date de base et part dès que possible, en le disant", async () => {
    vi.useFakeTimers();
    const etat: any = {publication_auto: pa, videos: {v1: {id: "v1", publication: {titre: "t"}, publier: {jour: 1, heure: "16h30"}, video: {fichier: "v.mp4"}, diffusion: {mode: "auto", quand: "creneau", prevue: hier(), par: "toi"}}}};
    const {A} = await monter(etat);
    await vi.advanceTimersByTimeAsync(31000);
    expect(etat.videos.v1.diffusion.decalee.raison).toContain("Clap était fermé");
    expect(etat.videos.v1.publier).toEqual({jour: 1, heure: "16h30"});   // jamais déplacée à un autre créneau
    A.arreter();
  });
  it("ce qui la retient est écrit sur elle : publication automatique arrêtée, ou contrôle à refaire", async () => {
    vi.useFakeTimers();
    const etat: any = {publication_auto: {...pa, actif: false}, videos: {v1: {id: "v1", publication: {titre: "t"}, diffusion: {mode: "auto", quand: "creneau", prevue: hier()}}}};
    const {A} = await monter(etat);
    await vi.advanceTimersByTimeAsync(31000);
    expect(etat.videos.v1.attente_envoi).toContain("publication automatique est arrêtée");
    expect(etat.videos.v1.diffusion.decalee).toBeUndefined();
    A.arreter();
    const etat2: any = {publication_auto: pa, videos: {v1: {id: "v1", publication: {titre: "t"}, diffusion: {mode: "auto", quand: "creneau", prevue: hier()}}}};
    const m2 = await monter(etat2, false);
    await vi.advanceTimersByTimeAsync(31000);
    expect(etat2.videos.v1.attente_envoi).toContain("contrôleur doit la revalider");
    m2.A.arreter();
  });
  it("« Qu'elle parte toute seule » : une vidéo décidée pour le téléphone passe en automatique, seulement si l'automatique marche", async () => {
    vi.useFakeTimers();
    const etat: any = {publication_auto: pa, videos: {v1: {id: "v1", diffusion: {mode: "telephone"}}}};
    const {routes, res, A} = await monter(etat);
    await routes["POST /api/publier/auto"]({corps: {video: "v1"}}, {});
    expect(res.code).toBe(200); expect(etat.videos.v1.diffusion.mode).toBe("auto");
    etat.publication_auto = {...pa, actif: false}; etat.videos.v1.diffusion.mode = "telephone";
    await routes["POST /api/publier/auto"]({corps: {video: "v1"}}, {});
    expect(res.corps.erreur).toContain("Active d’abord");
    A.arreter();
  });
  it("la page montre ce qui la retient et le créneau remplacé", () => {
    const p = fs.readFileSync(path.join(KIT, "app/page.html"), "utf8");
    expect(p).toContain("Elle ne peut pas partir pour l’instant.");
    expect(p).toContain("Je l’ai envoyée dès que possible, en retard.");
    expect(p).toContain('data-a="publierAuto"');
    expect(p).toContain("st = 'programmée · bloquée'");
  });
});
