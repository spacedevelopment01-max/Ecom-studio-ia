// Clap 2.45 (fabrique-videos/kit) : la voix gratuite. Qwen3-TTS (licence Apache 2.0) fabrique la voix sur l'ordinateur du
// client, sans clé ni abonnement : installée d'un clic, des voix créées pour la chaîne, sa propre voix, même parcours que la voix
// payée (prix 0), réécoute automatique de chaque morceau, Pilote sans plafond.
import { afterAll, describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";

const KIT = path.resolve(import.meta.dirname, "../fabrique-videos/kit");
const lire = (f: string) => fs.readFileSync(path.join(KIT, f), "utf8");
const py = (code: string, env: Record<string, string> = {}) =>
  execFileSync("python3", ["-c", code], { cwd: path.join(KIT, "outils"), encoding: "utf8", env: { ...process.env, ...env } });

describe("l'outil de la voix gratuite (outils/voix_libre.py)", () => {
  it("retire les indications de jeu entre crochets et découpe le texte en morceaux de quelques phrases", () => {
    const r = JSON.parse(py(`import json, voix_libre as v
t = v.nettoyer("[whispering] Une phrase. [serious] Deux phrases ici !\\n\\nUn autre paragraphe… Et la fin.")
print(json.dumps({"t": t, "m": v.morceaux(t), "long": v.morceaux(" ".join(["Une phrase assez longue pour remplir le morceau."] * 12))}))`));
    expect(r.t).not.toMatch(/\[/);
    expect(r.m.map((x: [string, number]) => x[0])).toEqual(["Une phrase. Deux phrases ici !", "Un autre paragraphe… Et la fin."]);
    expect(r.m[0][1]).toBe(0.45); // pause entre deux paragraphes
    expect(r.m[1][1]).toBe(0); // rien après la fin
    expect(r.long.length).toBeGreaterThan(1);
    for (const [t] of r.long) expect(t.length).toBeLessThanOrEqual(220);
  });
  it("la réécoute compare les mots dits aux mots écrits", () => {
    const r = JSON.parse(py(`import json, voix_libre as v
print(json.dumps([v.ressemblance("Le navire est vide.", "le navire est vide"), v.ressemblance("Le navire est vide et personne ne sait pourquoi.", "le navire"), v.ressemblance("x", None)]))`));
    expect(r[0]).toBe(1);
    expect(r[1]).toBeLessThan(0.6);
    expect(r[2]).toBe(1); // sans transcription, on ne bloque pas
  });
  it("choisit la carte graphique si elle est assez forte, sinon le processeur, et dit ce que ça prendra", () => {
    const r = JSON.parse(py(`import json, voix_libre as v
print(json.dumps(v.materiel()))`, { CLAP_VOIX_VERSION: "petite" }));
    expect(["carte", "processeur"]).toContain(r.appareil);
    expect(r.version).toBe("petite");
    expect(r.modeles.copie).toBe("Qwen/Qwen3-TTS-12Hz-0.6B-Base");
    expect(r.modeles.design).toBe("Qwen/Qwen3-TTS-12Hz-1.7B-VoiceDesign");
    expect(r.estimation.length).toBeGreaterThan(20);
    const s = lire("outils/voix_libre.py");
    expect(s).toMatch(/CARTE_MIN_GO = 6/);
    expect(s).toMatch(/'cu126' if M\['appareil'\] == 'carte' else 'cpu'/);
    expect(s).toMatch(/def bon_morceau\(fabriquer, texte, code_langue, essais=3, seuil=0\.88\)/);
    expect(s).toMatch(/systeme\.tour\('voix'/);
  });
  it("un seul tour à la fois : le même verrou que le montage, sous un autre nom", () => {
    const s = lire("outils/systeme.py");
    expect(s).toMatch(/def tour_moteur\(qui=''\):[\s\S]*?tour\('moteur', qui\)/);
    expect(s).toMatch(/'voix': \('voix-occupee\.verrou', 'voix-file', 'CLAP_TOUR_VOIX'/);
    const r = py(`import systeme, pathlib
systeme.tour('voix', 'essai')
print(pathlib.Path(systeme.RACINE / 'donnees' / 'voix-occupee.verrou').exists())`);
    expect(r.trim()).toBe("True");
    expect(fs.existsSync(path.join(KIT, "donnees", "voix-occupee.verrou"))).toBe(false); // rendu à la fin du programme
  });
});

describe("outils/voix.py : une chaîne à la voix gratuite ne paie rien", () => {
  const compte = "essai-voix-gratuite-" + process.pid;
  const C = path.join(KIT, "donnees", "comptes", compte);
  afterAll(() => fs.rmSync(C, { recursive: true, force: true }));
  it("le prix est 0 et rien n'est envoyé à ElevenLabs", () => {
    fs.mkdirSync(path.join(C, "voix", "q-conteur"), { recursive: true });
    fs.mkdirSync(path.join(C, "videos", "v1"), { recursive: true });
    fs.writeFileSync(path.join(C, "voix", "q-conteur", "voix.json"), JSON.stringify({ moteur: "qwen", id: "q-conteur" }));
    fs.writeFileSync(path.join(C, "reglages.json"), JSON.stringify({ voix: { id: "q-conteur", nom: "Le conteur", moteur: "qwen" } }));
    fs.writeFileSync(path.join(C, "videos", "v1", "texte_joue.txt"), "[whispering] En 1872, un navire est retrouvé vide.");
    const o = execFileSync("python3", ["outils/voix.py", path.join(C, "videos", "v1")], { cwd: KIT, encoding: "utf8", env: { ...process.env, ELEVENLABS_API_KEY: "" } });
    expect(o).toMatch(/Voix gratuite \(q-conteur\)/);
    expect(o).toMatch(/Prix : 0,00 €/);
    expect(o).not.toMatch(/Clé ElevenLabs absente/);
  });
  it("un sketch qui mélange voix gratuites et voix ElevenLabs est refusé", () => {
    fs.writeFileSync(path.join(C, "videos", "v1", "dialogue.json"), JSON.stringify([{ voix: "q-conteur", texte: "Salut." }, { voix: "MBIQRZjHPU6xEjGuB3b8", texte: "Bonjour." }]));
    let sortie = "";
    try { execFileSync("python3", ["outils/voix.py", path.join(C, "videos", "v1")], { cwd: KIT, encoding: "utf8" }); } catch (e: any) { sortie = String(e.stdout); }
    expect(sortie).toMatch(/mélange des voix gratuites et des voix ElevenLabs/);
  });
});

describe("le serveur, Pilote et la page", () => {
  const s = lire("app/serveur.mjs"), a = lire("app/auto.mjs"), p = lire("app/page.html"), c = lire("CLAUDE.md");
  it("la voix choisie garde « moteur: qwen » dans reglages.json, et la retire pour une voix ElevenLabs", () => {
    const f = s.slice(s.indexOf("function voixReglage("), s.indexOf("const ficheVoix"));
    const voixReglage = new Function(f + "\nreturn voixReglage;")();
    expect(voixReglage({ id: "a", modele: "eleven_v4" }, { id: "q-x", nom: "X", moteur: "qwen" })).toEqual({ id: "q-x", nom: "X", modele: "eleven_v4", moteur: "qwen" });
    expect(voixReglage({ id: "q-x", moteur: "qwen" }, { id: "el", nom: "Paul" })).toEqual({ id: "el", nom: "Paul" });
    expect((s.match(/rg\.voix = voixReglage\(rg\.voix, vx\)/g) || []).length).toBe(2); // tourner_chaine et choisir_voix
  });
  it("installer, sa propre voix (avec son accord écrit), et l'état envoyé à la page", () => {
    expect(s).toMatch(/async 'POST \/api\/voix-libre\/installer'/);
    expect(s).toMatch(/async 'POST \/api\/ma-voix'/);
    expect(s).toMatch(/if \(d\.accord !== true\) return envoyer\(res, 400/);
    expect(s).toMatch(/e\.voix_libre = etatVoixLibre\(\); e\.voix_gratuite = voixGratuite\(c\);/);
    expect(s).toMatch(/attend son tour pour la voix gratuite/);
  });
  it("Pilote : la voix gratuite remplace la clé ElevenLabs, et s'allume sans plafond", () => {
    expect(s).toMatch(/voixGratuite\(c\) \? \{id: 'voix', obligatoire: true, ok: voixLibrePrete\(\), titre: 'Ta voix gratuite est installée'/);
    expect(a).toMatch(/actif: !!actif && \(plafond > 0 \|\| gratuite\)/);
    expect(a).toMatch(/Il ne paiera aucune voix\./);
  });
  it("une voix gratuite entre toujours dans le plafond de Pilote", () => {
    const P = new Function(lire("app/plateau.js") + "\nreturn {clapDansPlafond};")();
    const e = { pilote: { actif: true, plafond_mois: 0 }, demandes: [] };
    const dep = [{ date: new Date().toISOString().slice(0, 10), euros_estimes: 3 }];
    expect(P.clapDansPlafond(e, { prix_voix: 0 }, dep)).toBe(true);
    expect(P.clapDansPlafond(e, { prix_voix: 0.3 }, dep)).toBe(false);
  });
  it("la page : « Je fabrique la voix · gratuit », l'installation, les voix gratuites et sa propre voix", () => {
    expect(p).toMatch(/Je fabrique la voix · gratuit/);
    expect(p).toMatch(/function blocVoixGratuite\(court\)/);
    expect(p).toMatch(/data-a="installerVoixLibre"/);
    expect(p).toMatch(/demander\('voix_gratuites'/);
    expect(p).toMatch(/id="mv_accord">C’est ma voix, ou celle d’une personne qui m’a donné son accord par écrit\./);
    expect(p).toMatch(/J’autorise Clap à fabriquer seul la voix gratuite de mes vidéos/);
  });
  it("les consignes de Clap expliquent la voix gratuite", () => {
    expect(c).toMatch(/## La voix gratuite \(Qwen, sur l'ordinateur\)/);
    expect(c).toMatch(/\| `voix_gratuites` \{idee\?\}/);
    expect(c).toMatch(/outils\/voix_libre\.py --creer <compte> --id q-<nom>/);
    expect(c).toMatch(/elle donne le ton de toutes les vidéos/);
  });
});
