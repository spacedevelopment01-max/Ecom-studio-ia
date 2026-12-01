// Clap 2.62 (fabrique-videos/kit) : une conversation SMS est à lire ou lue, au choix du client (chaîne, puis vidéo par vidéo) ;
// lue, c'est toujours une voix par personnage, choisie pour lui : outils/ecriture.py refuse une seule voix, deux personnages
// avec la même voix, ou une voix d'un autre genre que son personnage.
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";

const KIT = path.resolve(import.meta.dirname, "../fabrique-videos/kit");
function controle(dialogue: object[] | null, personnages: object[] | null, voix: Record<string, string>) {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), "clap-sms-"));
  const c = path.join(d, "donnees", "comptes", "essai"), v = path.join(c, "videos", "sms1");
  fs.mkdirSync(v, { recursive: true });
  fs.writeFileSync(path.join(d, "donnees", "comptes.json"), JSON.stringify({ actif: "essai", comptes: [{ id: "essai", nom: "Essai" }] }));
  fs.writeFileSync(path.join(c, "etat.json"), JSON.stringify({ demandes: [], ordre_videos: ["sms1"], videos: { sms1: { id: "sms1", style: "sms", duree: "courte" } } }));
  fs.writeFileSync(path.join(v, "texte.txt"), "Maman, tu es où ? Je suis à la gare, et toi ? Tu fais combien sur ce quiz ?");
  if (dialogue) fs.writeFileSync(path.join(v, "dialogue.json"), JSON.stringify(dialogue));
  if (personnages) fs.writeFileSync(path.join(v, "personnages.json"), JSON.stringify(personnages));
  for (const [id, g] of Object.entries(voix)) { fs.mkdirSync(path.join(c, "voix", id), { recursive: true }); fs.writeFileSync(path.join(c, "voix", id, "voix.json"), JSON.stringify({ moteur: "qwen", genre: g })); }
  fs.cpSync(path.join(KIT, "outils"), path.join(d, "outils"), { recursive: true });
  const r = spawnSync("python3", ["outils/ecriture.py", "--compte", "essai", "--video", "sms1"], { cwd: d, encoding: "utf8" });
  return r.stdout;
}
const P = [{ nom: "Léa", genre: "femme", age: "16 ans", caractere: "pressée", voix: "q-ado" }, { nom: "Maman", genre: "femme", age: "45 ans", caractere: "inquiète", voix: "q-conteuse" }];

describe("une conversation SMS lue", () => {
  it("une voix par personnage, du même genre : rien de bloquant", () => {
    const out = controle([{ personnage: "Léa", voix: "q-ado", texte: "Maman, tu es où ?" }, { personnage: "Maman", voix: "q-conteuse", texte: "À la gare." }], P, { "q-ado": "femme", "q-conteuse": "femme" });
    expect(out).not.toContain("même voix");
    expect(out).not.toContain("une voix d’homme");
    expect(out).not.toContain("au moins deux personnages");
  });
  it("deux personnages avec la même voix, ou une voix d'homme pour une femme : bloquant", () => {
    const meme = controle([{ personnage: "Léa", voix: "q-ado", texte: "Maman ?" }, { personnage: "Maman", voix: "q-ado", texte: "Oui." }], P, { "q-ado": "femme" });
    expect(meme).toContain("deux personnages ont la même voix");
    const genre = controle([{ personnage: "Léa", voix: "q-papy", texte: "Maman ?" }, { personnage: "Maman", voix: "q-conteuse", texte: "Oui." }], P, { "q-papy": "homme", "q-conteuse": "femme" });
    expect(genre).toContain("« Léa » est une femme, mais sa voix est une voix d’homme");
  });
  it("sans dialogue ni personnages : bloquant", () => {
    expect(controle(null, null, {})).toContain("conversation lue sans dialogue.json");
  });
  it("le client choisit à lire ou lue, pour la chaîne et vidéo par vidéo", () => {
    const p = fs.readFileSync(path.join(KIT, "app/page.html"), "utf8"), c = fs.readFileSync(path.join(KIT, "CLAUDE.md"), "utf8");
    expect(p).toContain('data-a="plutotLue"');
    expect(p).toContain("plutotALire:");
    expect(c).toContain("**Lue, c'est toujours une voix par personnage, choisie pour lui**");
  });
});
