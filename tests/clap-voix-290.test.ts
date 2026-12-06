// Clap 2.90 (6 décembre 2026, « ok ») : Qwen de nouveau partout. VoxCPM2 (2.81 à 2.89) demandait 46 à 49 s de calcul par seconde
// de voix sur un processeur de portable (1 h 39 pour 40 s chez le propriétaire) ; la petite version de Qwen, 5 à 7 s. Les voix
// déjà faites ne sont pas refaites : Qwen imite leur enregistrement. Le bon modèle selon l'ordinateur, VoxCPM2 retiré du disque
// après la première phrase réussie, plus de « renouvellement » ni de vidéos rangées de côté, le vrai nom du modèle dans
// voix_libre.json, la voix de secours des autres langues revenue, une ligne dans Coulisses › Aide.
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";

const KIT = path.resolve(import.meta.dirname, "../fabrique-videos/kit");
const lire = (f: string) => fs.readFileSync(path.join(KIT, f), "utf8");
const V = lire("outils/voix_libre.py"), S = lire("app/serveur.mjs"), P = lire("app/page.html"), C = lire("CLAUDE.md");
const py = (code: string, env: Record<string, string> = {}, cwd?: string) =>
  spawnSync("python3", ["-c", `import sys; sys.path.insert(0, ${JSON.stringify(path.join(KIT, "outils"))})\n${code}`],
    { encoding: "utf8", cwd, env: { ...process.env, ...env }, timeout: 120000 });

describe("le bon modèle selon l'ordinateur", () => {
  const choix = (carte: string, ram: number) => JSON.parse(py(`import json, voix_libre as V
V.carte_nvidia = lambda: ${carte}
V.memoire_vive_go = lambda: ${ram}
M = V.materiel(); print(json.dumps({k: M[k] for k in ('appareil', 'version', 'modele', 'modeles', 'impossible')}))`, { CLAP_VOIX_VERSION: "" }).stdout);
  it("la petite version sur le processeur, même avec beaucoup de mémoire ; la grande seulement avec une carte NVIDIA assez forte", () => {
    const sans = choix("None", 64), petiteCarte = choix("{'nom': 'GTX 960M', 'memoire_go': 2.0}", 20), carte = choix("{'nom': 'RTX 4070', 'memoire_go': 12.0}", 32);
    expect(sans).toMatchObject({ appareil: "processeur", version: "petite", modele: "Qwen/Qwen3-TTS-12Hz-0.6B-Base", impossible: null });
    expect(petiteCarte).toMatchObject({ appareil: "processeur", version: "petite", modele: "Qwen/Qwen3-TTS-12Hz-0.6B-Base" });
    expect(carte).toMatchObject({ appareil: "carte", version: "grande", modele: "Qwen/Qwen3-TTS-12Hz-1.7B-Base" });
    for (const x of [sans, petiteCarte, carte]) expect(x.modeles.design).toBe("Qwen/Qwen3-TTS-12Hz-1.7B-VoiceDesign");
    expect(choix("None", 4).impossible).toMatch(/il en faut au moins 6/);
  });
  it("la lecture est en grande précision sur le processeur ; seul le créateur de voix peut passer en demi-précision", () => {
    expect(V).toContain("demi = quoi != 'copie' and (rapide or (E.get('ram_go') or materiel().get('ram_go') or 0) < 11)");
    expect(V).toContain("dm, dt = 'cpu', torch.bfloat16 if demi else torch.float32");
  });
  it("le créateur de voix (4,3 Go) n'est téléchargé qu'au premier usage, pas à l'installation", () => {
    const inst = V.slice(V.indexOf("def installer():"), V.indexOf("def installer_secours():"));
    expect(inst).toContain("_telecharger(M['modeles']['copie'], 20, 90)");
    expect(inst).not.toContain("'design'");
    expect(V).toContain("Je télécharge le créateur de voix (une seule fois, environ 4,3 Go, gratuit)");
  });
});

describe("le passage de VoxCPM2 à Qwen, tout seul, à la mise à jour", () => {
  it("VoxCPM2 n'est retiré du disque qu'après un essai réussi de Qwen, sur une voix prête de Clap", () => {
    const inst = V.slice(V.indexOf("def installer():"), V.indexOf("def installer_secours():"));
    expect(inst.indexOf("v = essai()")).toBeGreaterThan(0);
    expect(inst.indexOf("go = retirer_anciens()")).toBeGreaterThan(inst.indexOf("v = essai()"));
    expect(V).toContain("ANCIENS_MODELES = ['openbmb/VoxCPM2']");
  });
  it("retirer VoxCPM2 efface son dossier du cache, et rien d'autre", () => {
    const d = fs.mkdtempSync(path.join(os.tmpdir(), "hf-"));
    for (const m of ["models--openbmb--VoxCPM2/blobs", "models--Qwen--Qwen3-TTS-12Hz-0.6B-Base/blobs"]) {
      fs.mkdirSync(path.join(d, m), { recursive: true }); fs.writeFileSync(path.join(d, m, "x"), Buffer.alloc(1024));
    }
    const r = py("import voix_libre as V; print(V.retirer_anciens())", { HF_HUB_CACHE: d, HF_HOME: d });
    expect(r.status).toBe(0);
    expect(fs.existsSync(path.join(d, "models--openbmb--VoxCPM2"))).toBe(false);
    expect(fs.existsSync(path.join(d, "models--Qwen--Qwen3-TTS-12Hz-0.6B-Base/blobs/x"))).toBe(true);
  });
  it("plus de renouvellement des voix ni de vidéos rangées de côté : les voix et vidéos faites restent telles quelles", () => {
    expect(V).not.toMatch(/def renouveler|def a_renouveler|--renouveler|pas_lecture|chargement_petite_memoire|PAS_RAPIDE/);
    expect(S).not.toMatch(/renouvelerVoix|relireVideosAnciennes|--renouveler/);
    expect(S).toContain("const MOTEUR_VOIX_LIBRE = 'qwen3';");
  });
  it("pendant le passage, une voix gratuite à fabriquer attend au lieu d'échouer, puis repart ; les autres travaux continuent", () => {
    const f = S.slice(S.indexOf("function voixEnChangement()"), S.indexOf("/** une voix gratuite d'une autre version encore installée"));
    const essai = (etat: any, installe: boolean, d: any, langue = "fr", gratuite = true) => new Function("json", "FICHIER_VOIX_LIBRE", "installVoix", "voixLibreAncienne", "vivant", "voixGratuite", "LANGUES_SECOURS", "reglagesDe",
      f + "\nreturn attendVoixGratuite;")(() => etat, "/f", installe ? {} : null, (x: any) => x.etat === "prete" && x.moteur !== "qwen3", () => true, () => gratuite,
      ["nl"], () => ({ langue }))(d);
    const voix = { type: "payer_voix", prix: 0, compte: "c" };
    expect(essai({ etat: "prete", moteur: "voxcpm2" }, false, voix)).toBe(true);          // au démarrage, avant l'installation
    expect(essai({ etat: "installation", pid: 12 }, true, voix)).toBe(true);              // pendant
    expect(essai({ etat: "prete", moteur: "qwen3" }, false, voix)).toBe(false);           // après : elle repart
    expect(essai({ etat: "erreur" }, false, voix)).toBe(false);                           // installation ratée : la demande dit pourquoi
    expect(essai({ etat: "installation", pid: 12 }, true, { type: "voix_gratuites", compte: "c" })).toBe(true);
    expect(essai({ etat: "installation", pid: 12 }, true, { type: "monter", compte: "c" })).toBe(false);
    expect(essai({ etat: "installation", pid: 12 }, true, { type: "payer_voix", prix: 0.3, compte: "c" }, "fr", false)).toBe(false);
    expect(essai({ etat: "installation", pid: 12 }, true, voix, "nl")).toBe(false);       // la voix de secours n'en dépend pas
    expect(S).toContain("function peutDemarrer(d) {\n\tif (attendVoixGratuite(d)) return false;");
  });
  it("le temps annoncé suit la vitesse mesurée, sans la division par deux des 10 étapes de VoxCPM2", () => {
    expect(S).toContain("const vitesseVoixLibre = (v) => Number(v) || 0;");
  });
  it("le message de la mise à jour dit ce qui change pour le client", () => {
    expect(P).toContain("Ta voix gratuite passe en version rapide pour ton ordinateur…");
    expect(P).toContain("Elle fabrique tes voix beaucoup plus vite, avec les mêmes voix : elles gardent leur nom et leur ton");
  });
  it("quand la mémoire manque, la phrase est claire", () => {
    const re = /not enough memory|DefaultCPUAllocator|out of memory|MemoryError|Unable to allocate|bad_alloc/i;
    expect(V).toContain("MANQUE_MEMOIRE = re.compile(r'" + re.source + "', re.I)");
    expect(V).toContain("if MANQUE_MEMOIRE.search(f'{type(e).__name__} {e}'): print(MSG_MEMOIRE, flush=True); sys.exit(11)");
    expect(V).toMatch(/msg = \(MSG_MEMOIRE if MANQUE_MEMOIRE\.search\(d\)/);
    expect(S).toContain("(v.ram_go ? ', ' + v.ram_go + ' Go de mémoire' : '')");
  });
});

describe("la voix d'une vidéo, de bout en bout (avec un faux modèle à la place de Qwen)", () => {
  it("chaque morceau imite la voix de référence, le fichier dit le vrai modèle, et la vitesse réelle est notée", () => {
    const d = fs.mkdtempSync(path.join(os.tmpdir(), "clap290-"));
    const code = `import json, pathlib, numpy as np, voix_libre as V
D = pathlib.Path(${JSON.stringify(d)}); V.D = D; V.FICHIER = D / 'voix-libre.json'
V.ecrire_etat(etat='prete', moteur=V.MOTEUR, appareil='processeur', version='petite', modeles={'design': V.MODELES['design'], 'copie': V.MODELES['copie_petit']})
dv = D / 'comptes' / 'c' / 'videos' / 'v1'; dv.mkdir(parents=True)
(dv / 'texte_joue.txt').write_text("Le phare s'allume chaque soir. [chuchoté] Personne ne sait qui le fait tourner. Une nuit, la lumière s'arrête.\\n\\nLe gardien monte les marches une à une. Il compte. Trois cent douze. Il en manque une, et il le sait depuis toujours.\\n\\nEn haut, la lampe est froide. Sur la vitre, quelqu'un a écrit son prénom.", encoding='utf-8')
vx = D / 'comptes' / 'c' / 'voix' / 'q-x'; vx.mkdir(parents=True)
V.ecrire_wav(vx / 'reference.wav', np.zeros(24000 * 3, dtype='float32'), 24000); (vx / 'reference.txt').write_text('Une phrase.', encoding='utf-8')
(vx / 'voix.json').write_text(json.dumps({'moteur': 'qwen', 'modele': 'voxcpm2', 'id': 'q-x'}), encoding='utf-8')
vus = []
def copie(textes, ref, txt, code='fr'):
    vus.append((pathlib.Path(ref).name, txt, code)); return [(np.full(24000 * 2, 0.1, dtype='float32'), 24000) for t in textes]
V.generer_copie = copie
V.bon_morceau = lambda f, t, c, **k: (*f(), 0.95, 1)
V.systeme.tour = lambda *a, **k: None
V.vers_mp3 = lambda w, m, debit='192k': pathlib.Path(m).write_bytes(b'mp3')
info = V.fabriquer(dv, 'q-x')
print(json.dumps({'info': info, 'vus': vus, 'etat': V.lire_etat(), 'av': (dv / 'voix_libre_avancement.json').exists(), 'mp3': (dv / 'voix.mp3').exists()}))`;
    const r = py(code);
    expect(r.stderr).toBe("");
    const x = JSON.parse(r.stdout.trim().split("\n").pop()!);
    expect(x.mp3).toBe(true);
    expect(x.av).toBe(false);
    expect(x.info.modele).toBe("Qwen/Qwen3-TTS-12Hz-0.6B-Base");
    expect(x.info.moteur).toBe("qwen");
    expect(x.info.version).toBe("petite");
    expect(x.vus.length).toBe(x.info.morceaux);
    for (const [ref, txt, code] of x.vus) { expect(ref).toBe("reference.wav"); expect(txt).toBe("Une phrase."); expect(code).toBe("fr"); }
    expect(JSON.stringify(x.vus)).not.toContain("chuchoté");
    expect(x.info.morceaux).toBeGreaterThan(1);
    expect(x.info.duree).toBeGreaterThanOrEqual(5);
    expect(x.etat.vitesse_lecture).toBeGreaterThanOrEqual(0);
    // une voix faite par VoxCPM2 n'est ni refaite ni recopiée
    expect(JSON.parse(fs.readFileSync(path.join(d, "comptes/c/voix/q-x/voix.json"), "utf8")).modele).toBe("voxcpm2");
  });
  it("une langue que Qwen ne parle pas passe par la voix de secours ; une langue que personne ne parle garde ElevenLabs", () => {
    const r = py(`import voix_libre as V
print(V.langue_qwen('fr'), V.langue_qwen('nl'))
V.langue_qwen('vi')`);
    expect(r.stdout).toContain("French None");
    expect(r.stdout).toContain("choisis une voix ElevenLabs pour cette chaîne");
    expect(r.status).toBe(8);
  });
});

describe("le client ne lit jamais le nom du logiciel, sauf une ligne dans Coulisses › Aide", () => {
  it("l'Aide dit quel logiciel lit les voix", () => {
    const f = P.slice(P.indexOf("function logicielVoix(V)"), P.indexOf("/** le temps que prendra une voix gratuite"));
    const logicielVoix = new Function(f + "\nreturn logicielVoix;")();
    expect(logicielVoix({ modele: "Qwen/Qwen3-TTS-12Hz-0.6B-Base", appareil: "processeur" })).toBe("Voix gratuite : Qwen3-TTS, petite version, sur le processeur.");
    expect(logicielVoix({ modele: "Qwen/Qwen3-TTS-12Hz-1.7B-Base", appareil: "carte" })).toBe("Voix gratuite : Qwen3-TTS, grande version, sur ta carte graphique.");
    expect(S).toContain("modele: f.etat === 'prete' && !ancienne ? f.modeles?.copie || null : null,");
  });
  it("ailleurs dans la page, ni Qwen ni VoxCPM", () => {
    const sans = P.replace(P.slice(P.indexOf("function logicielVoix(V)"), P.indexOf("/** le temps que prendra une voix gratuite")), "");
    expect(sans).not.toMatch(/Qwen|VoxCPM/);
  });
  it("les consignes de Clap décrivent la voix de la 2.90", () => {
    expect(C).toMatch(/## La voix gratuite \(Qwen3-TTS, sur l'ordinateur\)/);
    expect(C).not.toMatch(/--renouveler/);
    expect(C).toMatch(/--secours-base/);
  });
});

// Clap 2.91 (6 décembre 2026, « Bah oui ») : chez un client dont l'installation de VoxCPM2 s'était arrêtée en 2.89, la 2.90
// annonçait encore « 5,7 Go » et « 3 à 8 minutes », relus dans cette ancienne installation.
describe("la taille et le temps annoncés sont ceux de cet ordinateur, pour cette version (2.91)", () => {
  const etat = (avant: Record<string, unknown>) => {
    const d = fs.mkdtempSync(path.join(os.tmpdir(), "clap291-"));
    const r = py(`import json, io, sys, contextlib, pathlib, voix_libre as V
D = pathlib.Path(${JSON.stringify(d)}); V.D = D; V.FICHIER = D / 'voix-libre.json'
V.carte_nvidia = lambda: None
V.memoire_vive_go = lambda: 16
V.ecrire_etat(**json.loads(${JSON.stringify(JSON.stringify(avant))}))
sys.argv = ['voix_libre.py', '--etat']; o = io.StringIO()
with contextlib.redirect_stdout(o): V.main()
print(json.dumps(json.loads(o.getvalue())))`, { CLAP_VOIX_VERSION: "" });
    expect(r.stderr).toBe("");
    return JSON.parse(r.stdout.trim().split("\n").pop()!);
  };
  it("une installation de VoxCPM2 arrêtée en route n'impose plus ses 5,7 Go ni son ancien temps", () => {
    const x = etat({ etat: "erreur", moteur: "voxcpm2", taille_go: 5.7, estimation: "Sur le processeur : environ 3 à 8 minutes pour une vidéo de 40 secondes", erreur: "arrêtée" });
    expect(x.etat).toBe("erreur");
    expect(x.taille_go).toBe(3.2);
    expect(x.estimation).toContain("quelques minutes pour une vidéo de 40 secondes");
    expect(x.estimation).not.toContain("3 à 8");
  });
  it("une VoxCPM2 prête reste « ancienne », avec la taille de Qwen", () => {
    const x = etat({ etat: "prete", moteur: "voxcpm2", taille_go: 5.7 });
    expect(x).toMatchObject({ etat: "ancienne", taille_go: 3.2 });
  });
  it("si l'ordinateur n'a pas pu être mesuré, la page annonce la taille de Qwen, plus celle de VoxCPM2", () => {
    expect(P).not.toContain("V.taille_go || 5.7");
    expect(P.match(/String\(V\.taille_go \|\| 3\.2\)/g)?.length).toBe(2);
  });
});

// Clap 2.91 (« corrige ce problème d'affichage de temps qui peux fausser les choses et nous faire recevoir des email
// constamment ») : chez le propriétaire, l'installation affichait « 92 % · moins d'une minute » pendant l'essai de la voix,
// qui prend plusieurs minutes sur son ordinateur.
describe("le temps restant de l'installation de la voix ne promet rien qu'on ne peut pas tenir (2.91)", () => {
  const S2 = lire("app/serveur.mjs"), P2 = lire("app/page.html"), V2 = lire("outils/voix_libre.py");
  const code = S2.slice(S2.indexOf("const ESSAI_VOIX_S"), S2.indexOf("function etatVoixLibre()"));
  const f = new Function(code + "; return {restantInstallation, essaiDepuis};")() as any;
  const maintenant = Date.now() / 1000;
  it("pendant le téléchargement : d'après sa vitesse réelle, plus l'essai sur cet appareil", () => {
    // 20 → 55 % en 350 s, depuis 20 % : 10 s par point ; 35 points restants = 350 s, plus 300 s d'essai sur le processeur
    const x = { etat: "installation", pourcent: 55, telechargement: { debut: maintenant - 350, pc0: 20, a: 90 } };
    expect(f.restantInstallation(x, "processeur")).toBe(650);
    expect(f.restantInstallation(x, "carte")).toBe(440);
  });
  it("une reprise ne compte pas ce qui était déjà sur le disque comme de la vitesse", () => {
    const x = { etat: "installation", pourcent: 81, telechargement: { debut: maintenant - 90, pc0: 80, a: 90 } };
    expect(f.restantInstallation(x, "processeur")).toBe(null); // trop peu avancé pour mesurer : « je calcule le temps restant »
  });
  it("pendant l'essai : aucun compte à rebours, seulement depuis combien de temps il tourne", () => {
    const x = { etat: "essai", pourcent: 92, essai_debut: maintenant - 200, telechargement: { debut: maintenant - 900, pc0: 20, a: 90 } };
    expect(f.restantInstallation(x, "processeur")).toBe(null);
    expect(f.essaiDepuis(x, true)).toBeGreaterThanOrEqual(199);
    expect(f.essaiDepuis(x, false)).toBe(null);
  });
  it("l'ancien calcul (temps écoulé sur le pourcentage de toute l'installation) a disparu", () => {
    expect(S2).not.toContain("Math.round(t * (100 - pc) / pc)");
  });
  it("la page dit « dernier essai… depuis N min », et après 30 min comment le reprendre", () => {
    const g = P2.slice(P2.indexOf("function texteInstallVoix(X)"), P2.indexOf("const avDemande"));
    const h = new Function(g + "; return {texteInstallVoix, noteEssaiLong};")() as any;
    expect(h.texteInstallVoix({ essai_s: 30 })).toBe("dernier essai : la voix parle pour la première fois, quelques minutes");
    expect(h.texteInstallVoix({ essai_s: 400 })).toContain("depuis 6 min");
    expect(h.texteInstallVoix({ restant_s: null })).toBe("je calcule le temps restant");
    expect(h.texteInstallVoix({ restant_s: 300 })).toBe("");
    expect(h.noteEssaiLong({ essai_s: 600 })).toBe("");
    expect(h.noteEssaiLong({ essai_s: 2000 })).toContain("Reprendre l’installation");
    expect(P2).not.toContain("'presque fini'");
  });
  it("l'outil note le début du téléchargement et de l'essai, pour la voix et pour la voix des autres langues", () => {
    expect(V2).toContain("ecrire_etat(telechargement={'debut': time.time(), 'pc0':");
    expect(V2).toContain("pourcent=92, etat='essai', essai_debut=time.time())");
    expect(V2).toContain("ecrire_secours(telechargement={'debut': time.time(), 'pc0':");
    expect(V2).toContain("pourcent=93, essai_debut=time.time())");
  });
});
