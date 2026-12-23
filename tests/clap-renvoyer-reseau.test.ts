// Clap 2.75 (fabrique-videos/kit) : une vidéo publiée sur YouTube et Instagram mais refusée par TikTok (3 décembre 2026)
// était marquée « publiée » en vert, avec un petit ✗ perdu dans la ligne, sans bouton ni alerte. Désormais : le refus est dit
// en rouge et par une alerte, et « La renvoyer sur TikTok » ne la renvoie qu'aux réseaux qui ne l'ont pas reçue, en gardant
// les résultats des autres. Jamais de renvoi tout seul.
import { afterEach, describe, expect, it, vi } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const KIT = path.resolve(import.meta.dirname, "../fabrique-videos/kit");
const COMPTES = [{id: "yt1", platform: "youtube"}, {id: "ig1", platform: "instagram"}, {id: "tt1", platform: "tiktok"}];

function publiee(): any {
  return {id: "v1", titre: "Agatha", diffusion: {mode: "auto", reseaux: ["youtube", "instagram", "tiktok"]}, publiee: "2026-12-03T18:30:00Z",
    video: {fichier: "videos/v1/video.mp4"}, publication: {titre: "Agatha", tiktok: "Agatha 3/3 ?", description: "Agatha"},
    publication_auto: {statut: "publiee", post_id: "sp_1", essais: 1, reseaux: ["youtube", "instagram", "tiktok"], comptes: COMPTES,
      resultats: [{reseau: "youtube", ok: true, message: "", lien: "https://youtu.be/x"}, {reseau: "instagram", ok: true, message: "", lien: "https://ig/x"},
        {reseau: "tiktok", ok: false, message: "spam risk", lien: null}]}};
}

async function monter(etat: any, {refusPost = false} = {}) {
  const D = fs.mkdtempSync(path.join(os.tmpdir(), "clap-renvoi-"));
  fs.writeFileSync(path.join(D, "cle-postforme.txt"), "cle-essai-1234567890");
  fs.mkdirSync(path.join(D, "videos/v1"), {recursive: true}); fs.writeFileSync(path.join(D, "videos/v1/video.mp4"), "mp4");
  const routes: Record<string, any> = {}, envois: any[] = [];
  vi.stubGlobal("fetch", vi.fn(async (url: string, o: any = {}) => {
    const u = String(url), m = o.method || "GET";
    if (m === "POST" && u.endsWith("/v1/media/create-upload-url")) return new Response(JSON.stringify({upload_url: "https://up/x", media_url: "https://m/x"}));
    if (m === "POST" && u.endsWith("/v1/social-posts")) { envois.push(JSON.parse(o.body)); return refusPost ? new Response("{}", {status: 500}) : new Response(JSON.stringify({id: "sp_2"})); }
    if (u.includes("/v1/social-posts/sp_2")) return new Response(JSON.stringify({status: "processed"}));
    if (u.includes("/v1/social-post-results")) return new Response(JSON.stringify({data: [{social_account_id: "tt1", success: true, platform_data: {url: "https://tiktok/x"}}]}));
    return new Response("{}");
  }));
  const m = await import(path.join(KIT, "app", "auto.mjs") + "?t=" + Math.random());
  const res: any = {};
  const A = m.installer({fs, path, D, RACINE: KIT, PY: "python3", ENV_CLAUDE: {}, attendreOutil: async () => "", json: (_f: string, d: any) => d,
    lire: () => etat, modifier: (_c: string, f: any) => f(etat), liste: () => ({actif: "a", comptes: [{id: "a"}]}), dossier: () => D, compteDe: () => "a",
    journal: () => {}, nouvelId: () => "x", corpsJson: async (req: any) => req.corps, envoyer: (_r: any, code: number, corps: string) => { res.code = code; res.corps = JSON.parse(corps); },
    controleOk: () => true, routes, P: {}, executer: () => ({})});
  return {routes, res, envois, A};
}
afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });

describe("un réseau qui refuse la vidéo", () => {
  it("« La renvoyer » ne l'envoie qu'à TikTok, puis le suivi garde YouTube et Instagram", async () => {
    vi.useFakeTimers();
    const etat: any = {publication_auto: {actif: true, service: "postforme", comptes: COMPTES}, videos: {v1: publiee()}};
    const {routes, res, envois, A} = await monter(etat);
    await routes["POST /api/publier/renvoyer"]({corps: {compte: "a", video: "v1"}}, {});
    expect(res.code).toBe(200);
    expect(envois).toHaveLength(1);
    expect(envois[0].social_accounts).toEqual(["tt1"]);
    expect(envois[0].external_id).toBe("clap/a/v1/2");
    expect(envois[0].platform_configurations.tiktok.media).toEqual([{url: "https://m/x"}]);
    expect(envois[0].media[0].thumbnail_timestamp_ms).toBe(1000);
    const p = etat.videos.v1.publication_auto;
    expect(p.statut).toBe("envoyee");
    expect(p.precedents.map((x: any) => [x.reseau, x.post_id])).toEqual([["youtube", "sp_1"], ["instagram", "sp_1"]]);
    expect(p.comptes.map((a: any) => a.id).sort()).toEqual(["ig1", "tt1", "yt1"]);
    // le suivi (toutes les 30 s) lit le résultat du renvoi et garde les autres réseaux
    await vi.advanceTimersByTimeAsync(31000);
    const q = etat.videos.v1.publication_auto;
    expect(q.statut).toBe("publiee");
    expect(q.resultats.map((x: any) => [x.reseau, x.ok, x.post_id])).toEqual([["youtube", true, "sp_1"], ["instagram", true, "sp_1"], ["tiktok", true, "sp_2"]]);
    A.arreter();
  });
  it("un renvoi raté n'efface pas les réseaux déjà publiés ; rien à renvoyer quand tout est passé", async () => {
    vi.useFakeTimers();
    const etat: any = {publication_auto: {actif: true, service: "postforme", comptes: COMPTES}, videos: {v1: publiee(), v2: {...publiee(), id: "v2"}}};
    etat.videos.v2.publication_auto.resultats = etat.videos.v2.publication_auto.resultats.map((x: any) => ({...x, ok: true}));
    const {routes, res, A} = await monter(etat, {refusPost: true});
    await routes["POST /api/publier/renvoyer"]({corps: {video: "v1"}}, {});
    expect(res.code).toBe(400);
    const p = etat.videos.v1.publication_auto;
    expect(p.statut).toBe("publiee"); expect(p.resultats).toHaveLength(3); expect(p.renvoi_erreur).toBeTruthy();
    await routes["POST /api/publier/renvoyer"]({corps: {video: "v2"}}, {});
    expect(res.corps.erreur).toContain("Rien à renvoyer");
    A.arreter();
  });
  it("la page le dit en rouge avec le bouton, le téléphone doit confirmer, une alerte part", async () => {
    const page = fs.readFileSync(path.join(KIT, "app/page.html"), "utf8"), notif = fs.readFileSync(path.join(KIT, "app/notifier.mjs"), "utf8");
    expect(page).toContain('data-a="renvoyerEnvoi"');
    expect(page).toContain("ne l’a pas reçue.");
    expect(notif).toContain("pub-refus:");
    const acces = await import(path.join(KIT, "app", "acces.mjs"));
    expect(acces.confirmationManquante("POST /api/publier/renvoyer", {})).toBe(true);
    expect(acces.confirmationManquante("POST /api/publier/renvoyer", {confirme: true})).toBe(false);
  });
});
