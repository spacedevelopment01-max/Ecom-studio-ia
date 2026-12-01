// Clap 2.49 (fabrique-videos/kit) : le client supprime les voix proposées qui ne lui plaisent pas. Une voix gratuite est
// effacée de l'ordinateur ; une voix ElevenLabs est seulement retirée des propositions ; jamais la voix de la chaîne.
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const KIT = path.resolve(import.meta.dirname, "../fabrique-videos/kit");
const s = fs.readFileSync(path.join(KIT, "app/serveur.mjs"), "utf8"), p = fs.readFileSync(path.join(KIT, "app/page.html"), "utf8");

function monter(etat: Record<string, unknown>, reglages: Record<string, unknown> = {}) {
  const racine = fs.mkdtempSync(path.join(os.tmpdir(), "clap-voix-"));
  const bloc = s.slice(s.indexOf("function supprimerVoix"), s.indexOf("// ——— la musique composée :"));
  const f = new Function("routes", "lire", "reglagesDe", "dossier", "path", "fs", "modifier", "journal", bloc + "\nreturn supprimerVoix;")(
    {}, () => etat, () => reglages, () => racine, path, fs, (_c: string, m: (e: unknown) => void) => m(etat), () => {});
  return {f, racine};
}

describe("supprimer une voix proposée", () => {
  it("une voix gratuite est effacée de l'ordinateur et des propositions", () => {
    const e = {voix_proposees: [{id: "q-colere-1", nom: "Colère 1", moteur: "qwen"}, {id: "q-colere-2", nom: "Colère 2", moteur: "qwen"}], voix_chaine: {id: "q-conteur"}};
    const {f, racine} = monter(e);
    fs.mkdirSync(path.join(racine, "voix", "q-colere-1"), {recursive: true}); fs.writeFileSync(path.join(racine, "voix", "q-colere-1", "voix.json"), "{}");
    expect(f("c", "q-colere-1").ok).toBe(true);
    expect(fs.existsSync(path.join(racine, "voix", "q-colere-1"))).toBe(false);
    expect(e.voix_proposees.map((x) => x.id)).toEqual(["q-colere-2"]);
  });
  it("une voix ElevenLabs est seulement retirée des propositions", () => {
    const e = {voix_proposees: [{id: "AbC123", nom: "Rachel"}], bande_annonce: {voix: [{id: "AbC123"}]}};
    const {f} = monter(e);
    expect(f("c", "AbC123").message).toMatch(/reste dans ta bibliothèque ElevenLabs/);
    expect(e.voix_proposees).toEqual([]); expect(e.bande_annonce.voix).toEqual([]);
  });
  it("jamais la voix de la chaîne, ni une voix inconnue ou un chemin", () => {
    const e = {voix_proposees: [{id: "q-conteur", moteur: "qwen"}], voix_chaine: {id: "q-conteur"}};
    const {f} = monter(e, {voix: {id: "q-conteur"}});
    expect(f("c", "q-conteur").erreur).toMatch(/C’est la voix de ta chaîne/);
    expect(f("c", "q-inconnue").erreur).toMatch(/pas dans tes propositions/);
    expect(f("c", "../../etat.json").erreur).toBeTruthy();
  });
  it("la page : un bouton Supprimer (ou Retirer) sur chaque voix proposée, avec une confirmation", () => {
    expect(p).toMatch(/const boutonSupprimerVoix = \(x\) =>/);
    expect(p).toMatch(/\$\{boutonSupprimerVoix\(x\)\}<\/div>`\)\.join\(''\)\)\.join\(''\)\}/);
    expect(p).toMatch(/Elle est effacée de ton ordinateur\. Tu pourras toujours en créer d’autres, gratuitement\./);
    expect(s).toMatch(/async 'POST \/api\/supprimer-voix'/);
  });
});
