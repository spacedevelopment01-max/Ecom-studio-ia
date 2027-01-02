// Clap 2.65 (fabrique-videos/kit) : « Supprimer cette vidéo » dans la salle de montage. La vidéo disparaît de Clap et de
// l'ordinateur, ce qui attendait de la faire est annulé, son créneau du programme n'est pas refait ; jamais pendant que Clap
// travaille dessus, ni une vidéo programmée ou partie.
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const KIT = path.resolve(import.meta.dirname, "../fabrique-videos/kit");
const s = fs.readFileSync(path.join(KIT, "app/serveur.mjs"), "utf8"), p = fs.readFileSync(path.join(KIT, "app/page.html"), "utf8");
const orphelines = new Function(s.slice(s.indexOf("function annulerSuitesOrphelines(e) {"), s.indexOf("/** ce qu'une demande occupe")) + "\nreturn annulerSuitesOrphelines;")();   // 3.37
const pendante = (d: any) => ["en_attente", "en_cours", "attente_moteur"].includes(d.statut);

function monter(etat: any, payes: string[] = []) {
  const racine = fs.mkdtempSync(path.join(os.tmpdir(), "clap-suppr-video-"));
  const debut = s.indexOf("async 'POST /api/supprimer-video'"), fin = s.indexOf("async 'POST /api/preference'");
  const musiquesEnCours = new Map(), chef = {postes: new Map()}, tues: any[] = [];
  const obj = new Function("corpsJson", "compteDe", "modifier", "envoyer", "fs", "path", "dossier", "journal", "P", "musiquesEnCours", "chef", "lire", "paiementEnCours", "tuer", "pause", "annulerSuitesOrphelines", `return {${s.slice(debut, fin)}};`)(
    async (r: any) => r.corps, (x: string) => x, (_c: string, f: any) => f(etat),
    (_r: any, code: number, corps: string) => { res.code = code; res.corps = JSON.parse(corps); },
    fs, path, () => racine, () => {}, {clapPendante: pendante}, musiquesEnCours, chef, () => etat, (id: string) => payes.includes(id), (p: any) => tues.push(p), async () => {}, orphelines);
  const res: any = {};
  const appeler = async (video: string) => { await obj["POST /api/supprimer-video"]({corps: {compte: "c", video}}, {}); return {...res}; };
  return {appeler, racine, musiquesEnCours, chef, tues};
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
  it("3.04 : pendant que Clap travaille dessus, le travail s'arrête d'abord (Claude, la voix gratuite, le contrôle), puis elle est effacée", async () => {
    const e: any = {videos: {a: {id: "a"}, b: {id: "b", controle: {statut: "en_cours"}}, z: {id: "z"}}, ordre_videos: ["a", "b", "z"],
      demandes: [{id: "d1", video: "a", statut: "en_cours"}, {id: "d2", video: "a", statut: "en_attente"}]};
    const {appeler, chef, tues} = monter(e);
    const pa: any = {travail: {compte: "c", video: "a"}, processus: {pid: 1}}, pb: any = {travail: {compte: "c", video: "b", type: "controle"}, processus: {pid: 2}}, pz: any = {travail: {compte: "c", video: "z"}, processus: {pid: 3}};
    chef.postes.set("c/video/a", pa); chef.postes.set("c/video/b", pb); chef.postes.set("c/video/z", pz);
    expect((await appeler("a")).code).toBe(200);
    expect(e.videos.a).toBeUndefined();
    expect(e.demandes.map((d: any) => d.statut)).toEqual(["arretee", "annulee"]);
    expect(e.demandes[0].reprise).toBe("supprimee");   // pas de « Reprendre » pour une vidéo supprimée
    expect(pa.arrete).toBe(true); expect(tues).toEqual([{pid: 1}]);
    expect((await appeler("b")).code).toBe(200);
    expect(pb.arrete).toBe(true); expect(pz.arrete).toBeUndefined();   // la vidéo d'à côté continue
    expect(Object.keys(e.videos)).toEqual(["z"]);
  });
  it("jamais pendant qu'une voix payée arrive d'ElevenLabs, ni programmée ou partie, ni un chemin", async () => {
    const e: any = {videos: {a: {id: "a"}, c: {id: "c", publication_auto: {statut: "programmee"}}, d: {id: "d", publiee: true}},
      ordre_videos: ["a", "c", "d"], demandes: [{id: "paye", video: "a", statut: "en_cours"}]};
    const {appeler} = monter(e, ["paye"]);
    expect((await appeler("a")).corps.erreur).toMatch(/voix payée/);
    expect((await appeler("c")).corps.erreur).toMatch(/programmée ou partie/);
    expect((await appeler("d")).corps.erreur).toMatch(/programmée ou partie/);
    expect((await appeler("../etat")).code).toBe(400);
    expect(Object.keys(e.videos)).toEqual(["a", "c", "d"]);
  });
  it("jamais pendant qu'une autre musique la remonte (2.94)", async () => {
    const e: any = {videos: {a: {id: "a"}}, ordre_videos: ["a"], demandes: []};
    const {appeler, musiquesEnCours} = monter(e);
    musiquesEnCours.set("c/a", {});
    expect((await appeler("a")).corps.erreur).toMatch(/musique/);
    expect(e.videos.a).toBeDefined();
  });
  it("la salle de montage a le bouton, avec une confirmation, et le programme ne montre plus le créneau", () => {
    expect(p).toContain('data-a="supprimerVideo"');
    expect(p).toContain("Oui, supprime-la', non: 'Non, je la garde'");
    expect(p).toContain("(occupee ? 'Je m’arrête d’abord de travailler dessus. ' : '')");
    expect(p).toContain("if (x.supprimee) return;");
    expect(fs.readFileSync(path.join(KIT, "CLAUDE.md"), "utf8")).toContain("une entrée `supprimee` : jamais refaite, son sujet ne revient pas");
  });
});
