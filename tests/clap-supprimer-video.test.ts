// Clap 2.65 (fabrique-videos/kit) : « Supprimer cette vidéo » dans la salle de montage. La vidéo disparaît de Clap et de
// l'ordinateur, ce qui attendait de la faire est annulé, son créneau du programme n'est pas refait ; jamais pendant que Clap
// travaille dessus, ni une vidéo programmée ou partie.
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const KIT = path.resolve(import.meta.dirname, "../fabrique-videos/kit");
const s = fs.readFileSync(path.join(KIT, "app/serveur.mjs"), "utf8"), p = fs.readFileSync(path.join(KIT, "app/page.html"), "utf8");
const pendante = (d: any) => ["en_attente", "en_cours", "attente_moteur"].includes(d.statut);

function monter(etat: any) {
  const racine = fs.mkdtempSync(path.join(os.tmpdir(), "clap-suppr-video-"));
  const debut = s.indexOf("async 'POST /api/supprimer-video'"), fin = s.indexOf("async 'POST /api/preference'");
  const musiquesEnCours = new Map(), chef = {postes: new Map()};
  const obj = new Function("corpsJson", "compteDe", "modifier", "envoyer", "fs", "path", "dossier", "journal", "P", "musiquesEnCours", "chef", `return {${s.slice(debut, fin)}};`)(
    async (r: any) => r.corps, (x: string) => x, (_c: string, f: any) => f(etat),
    (_r: any, code: number, corps: string) => { res.code = code; res.corps = JSON.parse(corps); },
    fs, path, () => racine, () => {}, {clapPendante: pendante}, musiquesEnCours, chef);
  const res: any = {};
  const appeler = async (video: string) => { await obj["POST /api/supprimer-video"]({corps: {compte: "c", video}}, {}); return {...res}; };
  return {appeler, racine, musiquesEnCours, chef};
}

describe("supprimer une vidéo", () => {
  it("efface la vidéo, annule ce qui l'attendait et garde son créneau pour ne pas la refaire", async () => {
    const e: any = {videos: {v1: {id: "v1", controle: {statut: "a_revoir"}}, v2: {id: "v2"}}, ordre_videos: ["v1", "v2"],
      demandes: [{id: "d1", video: "v1", statut: "en_attente"}, {id: "d2", video: "v2", statut: "en_attente"}], plan: [{jour: 3, faite: "v1"}, {jour: 4}]};
    const {appeler, racine} = monter(e);
    fs.mkdirSync(path.join(racine, "videos", "v1"), {recursive: true}); fs.writeFileSync(path.join(racine, "videos", "v1", "video.mp4"), "x");
    expect((await appeler("v1")).code).toBe(200);
    expect(e.videos.v1).toBeUndefined(); expect(e.ordre_videos).toEqual(["v2"]);
    expect(e.demandes.map((d: any) => d.statut)).toEqual(["annulee", "en_attente"]);
    expect(e.plan[0]).toEqual({jour: 3, faite: "v1", supprimee: true}); expect(e.plan[1].supprimee).toBeUndefined();
    expect(fs.existsSync(path.join(racine, "videos", "v1"))).toBe(false);
  });
  it("jamais pendant que Clap travaille dessus, ni programmée ou partie, ni un chemin", async () => {
    const e: any = {videos: {a: {id: "a"}, b: {id: "b", controle: {statut: "en_cours"}}, c: {id: "c", publication_auto: {statut: "programmee"}}, d: {id: "d", publiee: true}},
      ordre_videos: ["a", "b", "c", "d"], demandes: [{video: "a", statut: "en_cours"}]};
    const {appeler} = monter(e);
    expect((await appeler("a")).corps.erreur).toMatch(/travaille dessus/);
    expect((await appeler("b")).corps.erreur).toMatch(/travaille dessus/);
    expect((await appeler("c")).corps.erreur).toMatch(/programmée ou partie/);
    expect((await appeler("d")).corps.erreur).toMatch(/programmée ou partie/);
    expect((await appeler("../etat")).code).toBe(400);
    expect(Object.keys(e.videos)).toEqual(["a", "b", "c", "d"]);
  });
  it("jamais pendant qu'une autre musique ou un réglage du son la remonte (2.94)", async () => {
    const e: any = {videos: {a: {id: "a"}, b: {id: "b"}}, ordre_videos: ["a", "b"], demandes: []};
    const {appeler, musiquesEnCours, chef} = monter(e);
    musiquesEnCours.set("c/a", {}); chef.postes.set("c/video/b", {});
    expect((await appeler("a")).corps.erreur).toMatch(/travaille dessus/);
    expect((await appeler("b")).corps.erreur).toMatch(/travaille dessus/);
    expect(e.videos.a).toBeDefined(); expect(e.videos.b).toBeDefined();
  });
  it("la salle de montage a le bouton, avec une confirmation, et le programme ne montre plus le créneau", () => {
    expect(p).toContain('data-a="supprimerVideo"');
    expect(p).toContain("Oui, supprime-la', non: 'Non, je la garde'");
    expect(p).toContain("if (x.supprimee) return;");
    expect(fs.readFileSync(path.join(KIT, "CLAUDE.md"), "utf8")).toContain("une entrée `supprimee` = la vidéo que l'utilisateur a supprimée : jamais refaite");
  });
});
