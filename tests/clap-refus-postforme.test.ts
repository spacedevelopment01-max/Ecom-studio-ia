// Clap 2.81 (fabrique-videos/kit) : Post for Me refusait une publication avec « Invalid Request » seulement ; la vraie raison
// était dans sa liste `errors` (4 décembre 2026). Désormais : la raison est dite en français, l'heure prévue est revue juste
// avant l'envoi (si elle est passée pendant l'envoi du fichier, la vidéo part tout de suite) et un compte coché deux fois
// n'est envoyé qu'une fois.
import { afterEach, describe, expect, it, vi } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const KIT = path.resolve(import.meta.dirname, "../fabrique-videos/kit");

function video(prevue: string | null): any {
  return {id: "v1", titre: "Agatha", diffusion: {mode: "auto", reseaux: ["youtube", "tiktok"], ...(prevue ? {prevue} : {})},
    video: {fichier: "videos/v1/video.mp4"}, publication: {titre: "Agatha", tiktok: "Agatha ?", description: "Agatha"}};
}

async function monter(etat: any, refus: any = null, {pendantEnvoi}: {pendantEnvoi?: () => void} = {}) {
  const D = fs.mkdtempSync(path.join(os.tmpdir(), "clap-refus-"));
  fs.writeFileSync(path.join(D, "cle-postforme.txt"), "cle-essai-1234567890");
  fs.mkdirSync(path.join(D, "videos/v1"), {recursive: true}); fs.writeFileSync(path.join(D, "videos/v1/video.mp4"), "mp4");
  const envois: any[] = [];
  vi.stubGlobal("fetch", vi.fn(async (url: string, o: any = {}) => {
    const u = String(url), m = o.method || "GET";
    if (m === "POST" && u.endsWith("/v1/media/create-upload-url")) return new Response(JSON.stringify({upload_url: "https://up/x", media_url: "https://m/x"}));
    if (m === "PUT") { pendantEnvoi?.(); return new Response(""); }
    if (m === "POST" && u.endsWith("/v1/social-posts")) { envois.push(JSON.parse(o.body)); return refus ? new Response(JSON.stringify(refus), {status: 400}) : new Response(JSON.stringify({id: "sp_2"})); }
    return new Response("{}");
  }));
  const m = await import(path.join(KIT, "app", "auto.mjs") + "?t=" + Math.random());
  const A = m.installer({fs, path, D, RACINE: KIT, PY: "python3", ENV_CLAUDE: {}, attendreOutil: async () => "", json: (_f: string, d: any) => d,
    lire: () => etat, modifier: (_c: string, f: any) => f(etat), liste: () => ({actif: "a", comptes: [{id: "a"}]}), dossier: () => D, compteDe: () => "a",
    journal: () => {}, nouvelId: () => "x", corpsJson: async (req: any) => req.corps, envoyer: () => {}, controleOk: () => true, routes: {}, P: {}, executer: () => ({})});
  return {A, envois};
}
afterEach(() => { vi.unstubAllGlobals(); });

const COMPTES = [{id: "yt1", platform: "youtube"}, {id: "tt1", platform: "tiktok"}];

describe("un refus de Post for Me se dit en français, avec sa vraie raison", () => {
  it("un réseau qui n'existe plus chez Post for Me", async () => {
    const etat: any = {publication_auto: {actif: true, service: "postforme", comptes: COMPTES}, videos: {v1: video(null)}};
    const {A} = await monter(etat, {message: "Invalid Request", errors: ["invalid social accounts, not owned by user"]});
    await expect(A.publierVideo("a", "v1", {maintenant: true})).rejects.toThrow(/Un des réseaux cochés n’existe plus chez Post for Me/);
    expect(etat.videos.v1.publication_auto.message).toMatch(/coche de nouveau tes réseaux/);
    expect(etat.videos.v1.publication_auto.message).not.toMatch(/Invalid Request/);
  });
  it("une raison inconnue est montrée telle quelle, jamais « Invalid Request » seul", async () => {
    const etat: any = {publication_auto: {actif: true, service: "postforme", comptes: COMPTES}, videos: {v1: video(null)}};
    const {A} = await monter(etat, {message: "Invalid Request", errors: [{message: "something odd happened"}]});
    await expect(A.publierVideo("a", "v1", {maintenant: true})).rejects.toThrow(/something odd happened/);
  });
});

describe("l'envoi lui-même", () => {
  it("un compte coché deux fois n'est envoyé qu'une fois", async () => {
    const etat: any = {publication_auto: {actif: true, service: "postforme", comptes: [...COMPTES, {id: "tt1", platform: "tiktok"}]}, videos: {v1: video(null)}};
    const {A, envois} = await monter(etat);
    await A.publierVideo("a", "v1", {maintenant: true});
    expect(envois[0].social_accounts).toEqual(["yt1", "tt1"]);
  });
  it("une heure prévue passée pendant l'envoi du fichier : la vidéo part tout de suite, sans heure", async () => {
    const dans = (min: number) => { const d = new Date(Date.now() + min * 60000); const z = (n: number) => String(n).padStart(2, "0");
      return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}T${z(d.getHours())}:${z(d.getMinutes())}:00`; };
    const etat: any = {publication_auto: {actif: true, service: "postforme", comptes: COMPTES}, videos: {v1: video(dans(5))}};
    const {A, envois} = await monter(etat, null, {pendantEnvoi: () => { etat.videos.v1.diffusion.prevue = dans(5); vi.setSystemTime(Date.now() + 10 * 60000); }});
    vi.useFakeTimers({toFake: ["Date"]});
    try {
      const r = await A.publierVideo("a", "v1");
      expect(envois[0].scheduled_at).toBeNull();
      expect(r.statut).toBe("envoyee");
    } finally { vi.useRealTimers(); }
  });
  it("une heure prévue encore loin reste programmée", async () => {
    const etat: any = {publication_auto: {actif: true, service: "postforme", comptes: COMPTES}, videos: {v1: video("2099-01-01T10:00:00")}};
    const {A, envois} = await monter(etat);
    const r = await A.publierVideo("a", "v1");
    expect(envois[0].scheduled_at).toBe(new Date("2099-01-01T10:00:00").toISOString());
    expect(r.statut).toBe("programmee");
  });
});
