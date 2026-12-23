// Clap 3.21 (fabrique-videos/kit) : sur TikTok, le client choisit si sa vidéo part « publiée directement » ou « en brouillon dans
// ton TikTok » (demande du propriétaire, 12 décembre 2026 : « ça doit être le client qui choisit si ça part en brouillon ou en
// publié, avec l'explication »). En brouillon, Post for Me la dépose dans l'application TikTok (is_draft) : le client y ajoute
// le son conseillé et la publie lui-même. Avec un son conseillé, TikTok reçoit la version sans musique.
import { afterEach, describe, expect, it, vi } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const KIT = path.resolve(import.meta.dirname, "../fabrique-videos/kit");
const COMPTES = [{id: "yt1", platform: "youtube"}, {id: "tt1", platform: "tiktok"}];

function video(): any {
  return {id: "v1", titre: "Agatha", diffusion: {mode: "auto", reseaux: ["youtube", "tiktok"]},
    video: {fichier: "videos/v1/video.mp4", tiktok: "videos/v1/video-tiktok.mp4"}, publication: {titre: "Agatha", tiktok: "Agatha 3/3 ?", description: "Agatha"},
    son_tiktok: {titre: "Un son du moment"}};
}

async function monter(etat: any) {
  const D = fs.mkdtempSync(path.join(os.tmpdir(), "clap-tt-brouillon-"));
  fs.writeFileSync(path.join(D, "cle-postforme.txt"), "cle-essai-1234567890");
  fs.mkdirSync(path.join(D, "videos/v1"), {recursive: true});
  fs.writeFileSync(path.join(D, "videos/v1/video.mp4"), "avec-musique"); fs.writeFileSync(path.join(D, "videos/v1/video-tiktok.mp4"), "sans-musique");
  const routes: Record<string, any> = {}, envois: any[] = [], fichiers: string[] = [], appels: string[] = [];
  let n = 0;
  vi.stubGlobal("fetch", vi.fn(async (url: string, o: any = {}) => {
    const u = String(url), m = o.method || "GET"; appels.push(m + " " + u);
    if (m === "POST" && u.endsWith("/v1/media/create-upload-url")) { n++; return new Response(JSON.stringify({upload_url: "https://up/" + n, media_url: "https://m/" + n})); }
    if (m === "PUT") { fichiers.push(String(o.body)); return new Response(""); }
    if (m === "POST" && u.endsWith("/v1/social-posts")) { envois.push(JSON.parse(o.body)); return new Response(JSON.stringify({id: "sp_1"})); }
    if (u.includes("/v1/social-account-feeds/")) return new Response(JSON.stringify({data: [{social_post_id: "autre", metrics: {view_count: 999}}]}));
    return new Response(JSON.stringify({data: []}));
  }));
  const mod = await import(path.join(KIT, "app", "auto.mjs") + "?t=" + Math.random());
  const res: any = {};
  const A = mod.installer({fs, path, D, RACINE: KIT, PY: "python3", ENV_CLAUDE: {}, attendreOutil: async () => "", json: (_f: string, d: any) => d,
    lire: () => etat, modifier: (_c: string, f: any) => f(etat), liste: () => ({actif: "a", comptes: [{id: "a"}]}), dossier: () => D, compteDe: () => "a",
    journal: () => {}, nouvelId: () => "x", corpsJson: async (req: any) => req.corps, envoyer: (_r: any, code: number, corps: string) => { res.code = code; res.corps = JSON.parse(corps); },
    controleOk: () => true, routes, P: {}, executer: () => ({})});
  return {routes, res, envois, fichiers, appels, A};
}
afterEach(() => { vi.unstubAllGlobals(); });

describe("TikTok : publiée directement ou en brouillon", () => {
  it("le choix du client se range sur la chaîne, et se reprend", async () => {
    const etat: any = {publication_auto: {actif: true, service: "postforme", comptes: COMPTES}, videos: {}};
    const {routes, res, A} = await monter(etat);
    await routes["POST /api/publication-auto/tiktok"]({corps: {compte: "a", brouillon: true}}, {});
    expect(res.code).toBe(200);
    expect(etat.publication_auto.tiktok_brouillon).toBe(true);
    expect(etat.publication_auto.comptes).toEqual(COMPTES);   // rien d'autre ne change
    await routes["POST /api/publication-auto/tiktok"]({corps: {compte: "a", brouillon: "oui"}}, {});
    expect(etat.publication_auto.tiktok_brouillon).toBe(false);   // seul un vrai oui met en brouillon
    A.arreter();
  });

  it("en brouillon : TikTok la reçoit aussi, en brouillon, dans sa version sans musique", async () => {
    const etat: any = {publication_auto: {actif: true, service: "postforme", comptes: COMPTES, tiktok_brouillon: true}, videos: {v1: video()}};
    const {envois, fichiers, A} = await monter(etat);
    const r = await A.publierVideo("a", "v1", {maintenant: true});
    expect(r.statut).toBe("envoyee");
    expect(envois).toHaveLength(1);
    expect(envois[0].social_accounts).toEqual(["yt1", "tt1"]);
    expect(envois[0].platform_configurations.tiktok.is_draft).toBe(true);
    expect(envois[0].platform_configurations.tiktok_business.is_draft).toBe(true);
    expect(envois[0].media).toEqual([{url: "https://m/1", thumbnail_timestamp_ms: 1000}]);   // YouTube : avec la musique
    expect(envois[0].platform_configurations.tiktok.media).toEqual([{url: "https://m/2"}]);   // TikTok : sans musique
    expect(fichiers).toEqual(["avec-musique", "sans-musique"]);
    expect(etat.videos.v1.publication_auto.brouillon_tiktok).toBe(true);
    A.arreter();
  });

  it("publiée directement (le réglage d'avant) : une vidéo avec un son conseillé attend toujours le client sur TikTok", async () => {
    const etat: any = {publication_auto: {actif: true, service: "postforme", comptes: COMPTES}, videos: {v1: video()}};
    const {envois, fichiers, A} = await monter(etat);
    await A.publierVideo("a", "v1", {maintenant: true});
    expect(envois[0].social_accounts).toEqual(["yt1"]);
    expect(envois[0].platform_configurations.tiktok.is_draft).toBe(false);
    expect(fichiers).toEqual(["avec-musique"]);
    expect(etat.videos.v1.publication_auto.brouillon_tiktok).toBeUndefined();
    // seulement TikTok relié : elle attend le client, rien ne part
    etat.publication_auto.comptes = [COMPTES[1]]; delete etat.videos.v1.publication_auto;
    expect(await A.publierVideo("a", "v1", {maintenant: true})).toEqual({attente: "tiktok"});
    expect(envois).toHaveLength(1);
    A.arreter();
  });

  it("sans son conseillé, en brouillon, TikTok reçoit la même vidéo que les autres", async () => {
    const v = video(); delete v.son_tiktok;
    const etat: any = {publication_auto: {actif: true, service: "postforme", comptes: COMPTES, tiktok_brouillon: true}, videos: {v1: v}};
    const {envois, fichiers, A} = await monter(etat);
    await A.publierVideo("a", "v1", {maintenant: true});
    expect(envois[0].platform_configurations.tiktok.is_draft).toBe(true);
    expect(envois[0].platform_configurations.tiktok.media).toEqual([{url: "https://m/1"}]);
    expect(fichiers).toEqual(["avec-musique"]);
    A.arreter();
  });

  it("les chiffres d'un brouillon TikTok ne sont jamais lus (le flux du compte rendrait ceux d'une autre vidéo)", async () => {
    const v = video();
    v.publiee = new Date().toISOString();
    v.publication_auto = {statut: "publiee", post_id: "sp_1", comptes: COMPTES, brouillon_tiktok: true,
      resultats: [{reseau: "youtube", ok: true, post_id: "sp_1"}, {reseau: "tiktok", ok: true, post_id: "sp_1"}]};
    const etat: any = {publication_auto: {actif: true, service: "postforme", comptes: COMPTES, tiktok_brouillon: true}, videos: {v1: v}};
    const {appels, A} = await monter(etat);
    await A.suivreStats();
    expect(appels.some((x) => x.includes("social-account-feeds/yt1"))).toBe(true);
    expect(appels.some((x) => x.includes("social-account-feeds/tt1"))).toBe(false);
    A.arreter();
  });

  it("la page explique les deux choix, et les dit partout où la vidéo se publie", () => {
    const page = fs.readFileSync(path.join(KIT, "app", "page.html"), "utf8");
    expect(page).toContain("tiktokBrouillon: (b) => poster('/api/publication-auto/tiktok', {brouillon: b.dataset.v === 'oui'})");
    expect(page).toContain("${choixTiktok(Z)}");
    expect(page).toContain("<b>Publiée directement</b>");
    expect(page).toContain("<b>En brouillon dans ton TikTok</b>");
    expect(page).toContain("Elle n’est en ligne qu’après ton geste.");
    expect(page).toContain("Seul TikTok sait garder une vidéo en brouillon : YouTube et Instagram la publient toujours directement.");
    expect(page).toContain("Sur TikTok, elle t’attend en brouillon dans l’application.");
    expect(page).toContain("!v.publication_auto?.brouillon_tiktok;");
  });
});
