// Clap 2.45 (fabrique-videos/kit) : la voix gratuite ; Qwen3-TTS (licence Apache 2.0 ; VoxCPM2 de 2.81 à 2.89) la fabrique sur l'ordinateur du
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
print(json.dumps([v.ressemblance("Le navire est vide.", "le navire est vide"), v.ressemblance("Le navire est vide et personne ne sait pourquoi.", "le navire"), v.ressemblance("x", None), v.ressemblance("Ils étaient trois cents.", "Ils étaient 300.")]))`));
    expect(r[0]).toBe(1);
    expect(r[1]).toBeLessThan(0.6);
    expect(r[2]).toBe(1); // sans transcription, on ne bloque pas
    expect(r[3]).toBe(1); // « 300 » ou « trois cents » : la même chose dite
  });
  it("une voix décrite « d'homme » doit sonner grave (et l'inverse) : sinon elle est refaite, puis refusée", () => {
    const r = JSON.parse(py(`import json, voix_libre as v
print(json.dumps([v.genre_de("Voix masculine d'homme adulte, grave"), v.genre_de("Voix de jeune femme pétillante"), v.genre_de("Voix de grand-mère"), v.genre_de("Voix chaude"), v.bon_genre(None, [], 16000)]))`));
    expect(r).toEqual(["homme", "femme", "femme", null, true]);
    const s = lire("outils/voix_libre.py");
    expect(s).toMatch(/if genre and d >= 1\.5 and not bon_genre\(genre, w, sr\): note = min\(note, 0\.3\)/);
    expect(s).toMatch(/return h < 300 if genre == 'homme' else h > 150/);
    expect(s).toMatch(/essais = 5 if g else 3/);   // 2.98 : le nombre d'essais est aussi montré dans l'avancement
    expect(s).toMatch(/essais=essais, genre=g\)/);
  });
  it("choisit la carte graphique si elle est assez forte, sinon le processeur, et dit ce que ça prendra", () => {
    const r = JSON.parse(py(`import json, voix_libre as v
print(json.dumps(v.materiel()))`));
    expect(["carte", "processeur"]).toContain(r.appareil);
    expect(r.modele).toBe(r.appareil === "carte" ? "Qwen/Qwen3-TTS-12Hz-1.7B-Base" : "Qwen/Qwen3-TTS-12Hz-0.6B-Base");
    expect(r.estimation.length).toBeGreaterThan(20);
    const s = lire("outils/voix_libre.py");
    expect(s).toMatch(/CARTE_MIN_GO = 6/);
    // 3.29 : le moteur de calcul qui connaît la carte (CUDA 12.8 pour la dernière génération, 12.6 sinon), le processeur sans carte
    // 3.29, suite : toujours depuis le dépôt du processeur, mais dans sa fabrication exacte (« +cpu ») : un moteur pour carte déjà
    // installé ne « suffit » plus ; puis la preuve qu'il démarre
    expect(s).toContain("'cpu': ['torch==2.15.0+cpu', 'torchaudio==2.11.1+cpu']");
    expect(s).toContain("_pip(TORCH[branche] + ['--index-url', PYTORCH_WHL + branche]");
    expect(s).toContain("if not MAC and M['appareil'] != 'carte': _moteur_processeur(9)");
    expect(s).toContain("return 'cu128' if c and (c.get('calcul') or 0) >= 10 else 'cu126'");
    expect(s).toMatch(/def bon_morceau\(fabriquer, texte, code_langue, essais=3, seuil=0\.88, genre=None, profil=None\)/);
    expect(s).toMatch(/systeme\.tour\('voix'/);
  });
  it("un seul tour à la fois : le même verrou que le montage, sous un autre nom", () => {
    const s = lire("outils/systeme.py");
    expect(s).toMatch(/def tour_moteur\(qui='', lourd=False\):[\s\S]*?tour\('moteur', qui\)/);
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

describe("les voix gratuites prêtes de Clap, et 3 gratuites + 3 ElevenLabs à chaque proposition", () => {
  const cat = JSON.parse(lire("voix-gratuites/catalogue.json"));
  it("50 voix françaises (25 femmes, 25 hommes), chacune avec son extrait, sa référence et ce à quoi elle sert", () => {
    expect(cat.length).toBe(50);
    expect(new Set(cat.map((x: any) => x.id)).size).toBe(50);
    expect(cat.filter((x: any) => x.genre === "femme").length).toBe(25);
    for (const x of cat) {
      expect(x.id).toMatch(/^q-[a-z-]+$/);
      expect(x.langue).toBe("fr");
      expect(x.pour.length).toBeGreaterThan(3);
      for (const f of ["extrait.mp3", "reference.flac", "reference.txt"]) expect(fs.existsSync(path.join(KIT, "voix-gratuites", x.id, f))).toBe(true);
    }
    expect(new Set(cat.map((x: any) => x.genre))).toEqual(new Set(["homme", "femme"]));
  });
  it("une voix prête se range dans la chaîne, et outils/voix.py la reconnaît comme gratuite", () => {
    const compte = "essai-catalogue-" + process.pid, C = path.join(KIT, "donnees", "comptes", compte);
    fs.mkdirSync(path.join(C, "videos", "v1"), { recursive: true });
    try {
      const r = JSON.parse(execFileSync("python3", ["outils/voix_libre.py", "--catalogue", compte, "--id", "q-conteur"], { cwd: KIT, encoding: "utf8" }));
      expect(r).toMatchObject({ id: "q-conteur", extrait: "voix/q-conteur/extrait.mp3", moteur: "qwen", gratuite: true });
      expect(JSON.parse(fs.readFileSync(path.join(C, "voix", "q-conteur", "voix.json"), "utf8")).moteur).toBe("qwen");
      // une voix prête pas encore rangée est déjà gratuite pour outils/voix.py
      fs.writeFileSync(path.join(C, "reglages.json"), JSON.stringify({ voix: { id: "q-ombre", moteur: "qwen" } }));
      fs.writeFileSync(path.join(C, "videos", "v1", "texte_joue.txt"), "Une phrase.");
      expect(execFileSync("python3", ["outils/voix.py", path.join(C, "videos", "v1")], { cwd: KIT, encoding: "utf8" })).toMatch(/Prix : 0,00 €/);
    } finally { fs.rmSync(C, { recursive: true, force: true }); }
  });
  it("les consignes : 6 voix adaptées à la demande, 3 gratuites et 3 ElevenLabs ; la page les range en deux groupes", () => {
    const c = (lire("CLAUDE.md") + lire("recettes/voix-creation.md")), p = lire("app/page.html"), s = lire("app/serveur.mjs");
    expect(c).toMatch(/## Proposer des voix/);
    expect(c).toMatch(/\*\*3 voix gratuites\*\* et \*\*3 voix ElevenLabs\*\*/);
    expect(c).toMatch(/\*\*6 voix\*\* : 3 voix gratuites et, si sa clé ElevenLabs est enregistrée, 3 voix de sa bibliothèque ElevenLabs/);
    expect(p).toMatch(/function groupesVoix\(L\)/);
    expect(p).toMatch(/ElevenLabs · payantes, environ \$\{euros\(prixVoixVideo\(\)\)\} par vidéo/);
    expect(p).toMatch(/Toutes les voix gratuites de Clap/);
    expect(s).toMatch(/function rangerCatalogue\(c, id\)/);
    expect(s).toMatch(/u\.pathname\.startsWith\('\/voix-gratuites\/'\)/);
  });
});

describe("Qwen de nouveau partout (Clap 2.90), avec la voix de secours pour les autres langues", () => {
  const v = lire("outils/voix_libre.py"), srv = lire("app/serveur.mjs"), p = lire("app/page.html");
  it("10 langues pour Qwen, 13 pour la voix de secours, aucune en commun ; une autre langue garde ElevenLabs", () => {
    const r = JSON.parse(py(`import json, voix_libre as v
print(json.dumps([sorted(v.LANGUES), sorted(v.SECOURS)]))`));
    expect(r[0]).toEqual(["de", "en", "es", "fr", "it", "ja", "ko", "pt", "ru", "zh"]);
    expect(r[1]).toEqual(["ar", "da", "el", "fi", "he", "hi", "ms", "nl", "no", "pl", "sv", "sw", "tr"]);
    expect(fs.existsSync(path.join(KIT, "outils/voix_secours.py"))).toBe(true);
    expect(v).toMatch(/'--no-deps', 'chatterbox-tts==0\.1\.7'/);
    expect(v).toMatch(/ElevenLabs pour cette chaîne/);
  });
  it("prête seulement avec Qwen ; une installation VoxCPM2 se voit et se refait toute seule", () => {
    const r = JSON.parse(py(`import json, voix_libre as v
v.lire_etat = lambda: {'etat': 'prete', 'moteur': 'qwen3'}; a = [v.prete(), v.ancienne()]
v.lire_etat = lambda: {'etat': 'prete', 'moteur': 'voxcpm2'}; b = [v.prete(), v.ancienne()]
v.lire_etat = lambda: {'etat': 'installation', 'moteur': 'qwen3'}; c = [v.prete(), v.ancienne()]
print(json.dumps([a, b, c]))`));
    expect(r).toEqual([[true, false], [false, true], [false, false]]);
    expect(v).toMatch(/ANCIENS_MODELES = \['openbmb\/VoxCPM2'\]/);
    expect(srv).toMatch(/const MOTEUR_VOIX_LIBRE = 'qwen3';/);
    expect(srv).toMatch(/if \(voixLibreAncienne\(\) && !materielVoix\?\.impossible\) installerVoixLibre\(\);/);
    expect(p).toMatch(/Ta voix gratuite passe en version rapide pour ton ordinateur…/);
    expect(p).not.toMatch(/30 langues/);
  });
  it("une parenthèse dans le texte ne devient jamais une consigne de voix", () => {
    const r = JSON.parse(py(`import json, voix_libre as v
print(json.dumps([v.nettoyer("(Chuchoté) Il entre. Le chat (noir) dort."), v.nettoyer("Bonjour (enfin).")]))`));
    for (const t of r) expect(t).not.toMatch(/[()]/);
    expect(r[0].startsWith(",")).toBe(false);
    expect(r[1]).not.toMatch(/,\./);
  });
  it("les voix gardent leur nom et leur enregistrement : Qwen imite les voix faites par VoxCPM2, sans les refaire", () => {
    expect(v).toMatch(/'modele': MOTEUR/);
    expect(v).toMatch(/def preparer_voix\(compte, v, autre=False\)/);
    expect(v).toMatch(/x\.get\('modele'\) not in \('voxcpm2', MOTEUR\)/);
    expect(srv).toMatch(/catalogue: true, modele: MOTEUR_VOIX_LIBRE/);
  });
  it("la voix de secours : installée à part, d'un clic, seulement pour une chaîne qui parle l'une de ces langues", () => {
    expect(srv).toMatch(/const LANGUES_SECOURS = \['ar', 'da', 'el', 'fi', 'he', 'hi', 'ms', 'nl', 'no', 'pl', 'sv', 'sw', 'tr'\];/);
    expect(srv).toMatch(/if \(secours\) \{ installerSecours\(\); return envoyer\(res, 200/);
    expect(srv).toMatch(/e\.langue_secours = LANGUES_SECOURS\.includes\(e\.langue\);/);
    expect(p).toMatch(/if \(E\.langue_secours\) return blocSecours\(court\);/);
    expect(p).toMatch(/data-a="installerSecours"/);
  });
});

describe("le serveur, Pilote et la page", () => {
  const s = lire("app/serveur.mjs"), a = lire("app/auto.mjs"), p = lire("app/page.html"), c = (lire("CLAUDE.md") + lire("recettes/voix-creation.md"));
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
    expect(s).toMatch(/voixGratuite\(c\) \? \{id: 'voix', obligatoire: true, ok: voixDeLaChainePrete\(c\), titre: 'Ta voix gratuite est installée'/);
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
    expect(c).toMatch(/## La voix gratuite \(sur l'ordinateur : Qwen3-TTS et CosyVoice 3\)/);
    expect(c).toMatch(/\| `voix_gratuites` \{idee\?, nombre, atelier\?, video\?\}/);
    expect(c).toMatch(/outils\/voix_libre\.py --creer <compte> --id q-<nom>/);
    expect(c).toMatch(/elle donne le ton de toutes les vidéos/);
  });
});

describe("une voix gratuite ne parle jamais de prix", () => {
  const p = lire("app/page.html"), n = lire("app/notifier.mjs");
  it("cartes, téléphone, alertes, Pilote et dépenses disent « gratuite » au lieu d'un prix à 0 €", () => {
    expect(p).toMatch(/if \(clapPrix\(v\) === 0\) return \{txt: 'Texte prêt · voix gratuite'\}/);
    expect(p).toMatch(/clapPrix\(v\) === 0 \? 'La voix gratuite à lancer'/);
    expect(n).toMatch(/P\.clapPrix\(v\) === 0 \? 'la voix gratuite à lancer'/);
    expect(p).toMatch(/Rien à payer : sa voix est gratuite\./);   // 3.33 : dit dans la barre « Tourner ma chaîne »
    expect(p).toMatch(/Ta voix est gratuite : rien ne se paie/);
    expect(p).toMatch(/E\.voix_gratuite \? 'je fabrique la voix gratuite' : 'je paie la voix'/);
    expect(p).not.toMatch(/La seule dépense viendra plus tard : la voix/);
    expect(p).not.toMatch(/Seule la nouvelle voix coûte/);
  });
});
