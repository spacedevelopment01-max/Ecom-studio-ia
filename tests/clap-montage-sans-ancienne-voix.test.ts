import { describe, it, expect } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

// Le propriétaire, 5 décembre 2026 : « toutes les voix qui servent au montage, je n'en veux plus de qwen ».
const KIT = path.join(__dirname, "../fabrique-videos/kit");
const SRC = fs.readFileSync(path.join(KIT, "app/serveur.mjs"), "utf8");

function charger(D: string, etat: any) {
  const debut = SRC.indexOf("function relireVideosAnciennes()");
  const fin = SRC.indexOf("\n}\n", debut) + 3;
  const P = new Function(fs.readFileSync(path.join(KIT, "app/plateau.js"), "utf8") + "\nreturn {clapDemandesVideo, clapPendante};")();
  const dossier = (c: string) => path.join(D, "comptes", c);
  const json = (f: string, d: any) => { try { return JSON.parse(fs.readFileSync(f, "utf8")); } catch { return d; } };
  const modifier = (_c: string, f: (e: any) => any) => f(etat);
  const idSur = (id: any) => typeof id === "string" && /^[^/\\.][^/\\]{0,120}$/.test(id);
  const liste = () => ({ comptes: [{ id: "c" }] });
  return new Function("fs", "path", "P", "dossier", "json", "modifier", "idSur", "liste", "journal",
    SRC.slice(debut, fin) + "\nreturn relireVideosAnciennes;")(fs, path, P, dossier, json, modifier, idSur, liste, () => {});
}

function video(D: string, id: string, modele: string) {
  const dv = path.join(D, "comptes/c/videos", id); fs.mkdirSync(dv, { recursive: true });
  fs.writeFileSync(path.join(dv, "voix.mp3"), Buffer.alloc(2000));
  fs.writeFileSync(path.join(dv, "video.mp4"), Buffer.alloc(10));
  fs.writeFileSync(path.join(dv, "plans.tsx"), "x");
  fs.writeFileSync(path.join(dv, "voix_libre.json"), JSON.stringify({ moteur: "qwen", modele }));
}

describe("aucune vidéo ne se monte plus avec l'ancienne voix gratuite", () => {
  it("une vidéo pas encore publiée lue par l'ancienne voix revient à « Je fabrique la voix · gratuit »", () => {
    const D = fs.mkdtempSync(path.join(os.tmpdir(), "clap-relire-"));
    for (const id of ["vieille", "neuve", "publiee", "partie", "occupee"]) video(D, id, id === "neuve" ? "openbmb/VoxCPM2" : "Qwen/Qwen3-TTS-12Hz-1.7B-Base");
    const V = (id: string, x: any = {}) => ({ id, texte: [{ phrase: "a" }], voix: { fichier: `videos/${id}/voix.mp3` }, video: { fichier: `videos/${id}/video.mp4` }, controle: { statut: "validee" }, ...x });
    const etat: any = { videos: { vieille: V("vieille"), neuve: V("neuve", { prix_voix: 0 }), publiee: V("publiee", { publiee: "2026-12-01" }),
      partie: V("partie", { diffusion: { moment: "creneau" } }), occupee: V("occupee") },
      demandes: [{ type: "monter", video: "occupee", statut: "en_cours" }] };
    const n = charger(D, etat)();
    expect(n).toBe(1);
    const v = etat.videos.vieille;
    expect(v.voix).toBeUndefined(); expect(v.video).toBeUndefined(); expect(v.controle).toBeUndefined(); expect(v.prix_voix).toBe(0);
    const dv = path.join(D, "comptes/c/videos/vieille");
    expect(fs.existsSync(path.join(dv, "voix.mp3"))).toBe(false);
    const A = fs.readdirSync(dv).find((f) => f.startsWith("ancien-"))!;
    expect(fs.existsSync(path.join(dv, A, "voix.mp3"))).toBe(true);   // rangée, jamais effacée
    expect(fs.existsSync(path.join(dv, A, "video.mp4"))).toBe(true);
    expect(fs.existsSync(path.join(dv, "plans.tsx"))).toBe(true);
    for (const id of ["neuve", "publiee", "partie", "occupee"]) expect(etat.videos[id].voix).toBeTruthy();
    expect(charger(D, etat)()).toBe(0);   // une seule fois
  });
  it("le serveur le fait une fois les voix de la chaîne passées à la nouvelle", () => {
    expect(SRC).toMatch(/renouvellementVoix = null; if \(tout\) relireVideosAnciennes\(\); \}\);/);
  });
  it("une voix pas encore passée à la nouvelle l'est avant de lire la vidéo", () => {
    const v = fs.readFileSync(path.join(KIT, "outils/voix_libre.py"), "utf8");
    expect(v).toMatch(/if a_renouveler\(compte, v\) and not renouveler_une\(compte, v\):/);
    const { execFileSync } = require("node:child_process");
    const code = `import voix_libre as V
V.a_renouveler = lambda c, v: None
print(V.renouveler_une('c', 'q-x'))`;
    expect(execFileSync("python3", ["-c", code], { cwd: path.join(KIT, "outils"), encoding: "utf8" }).trim()).toBe("True");
  });
});
