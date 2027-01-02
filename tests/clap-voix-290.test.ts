// Clap 2.90 (6 décembre 2026, « ok ») : Qwen de nouveau partout. VoxCPM2 (2.81 à 2.89) demandait 46 à 49 s de calcul par seconde
// de voix sur un processeur de portable (1 h 39 pour 40 s chez le propriétaire) ; la petite version de Qwen, 5 à 7 s. Les voix
// déjà faites ne sont pas refaites : Qwen imite leur enregistrement. Le bon modèle selon l'ordinateur, VoxCPM2 retiré du disque
// après la première phrase réussie, plus de « renouvellement » ni de vidéos rangées de côté, le vrai nom du modèle dans
// voix_libre.json, la voix de secours des autres langues revenue, une ligne dans Coulisses › Aide.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";

const KIT = path.resolve(import.meta.dirname, "../fabrique-videos/kit");
const lire = (f: string) => fs.readFileSync(path.join(KIT, f), "utf8");
const V = lire("outils/voix_libre.py"), S = lire("app/serveur.mjs"), P = lire("app/page.html"), C = (lire("CLAUDE.md") + lire("recettes/voix-creation.md"));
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
    expect(S).toContain("function peutDemarrer(d, photo = ordre.photo()) {\n\tif (attendVoixGratuite(d) || attendTroupe(d) || ordre.retient(d, photo)) return false;");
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
    // 3.29 : hors installation, la phrase claire puis l'arrêt. Pendant l'installation (carte ou processeur), l'erreur revient à
    // installer() : la mémoire de la carte pleine fait passer la voix sur le processeur, celle de l'ordinateur est dite au client
    // (l'arrêt ici laissait l'installation « en essai » pour toujours, sans la phrase : tests/clap-329-voix.test.ts le joue)
    expect(V).toContain("if MANQUE_MEMOIRE.search(f'{type(e).__name__} {e}') and not _INSTALLATION: print(MSG_MEMOIRE, flush=True); sys.exit(11)");
    expect(V).toContain("if MANQUE_MEMOIRE.search(d) or isinstance(x, MemoryError): return MSG_MEMOIRE");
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
    expect(C).toMatch(/## La voix gratuite \(sur l'ordinateur : Qwen3-TTS et CosyVoice 3\)/);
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
  // Horloge figée : sans elle, une machine chargée laisse passer une seconde entre ce calcul et le test (651 au lieu de 650).
  const maintenant = 1_800_000_000;
  beforeEach(() => { vi.useFakeTimers({ toFake: ["Date"] }); vi.setSystemTime(maintenant * 1000); });
  afterEach(() => { vi.useRealTimers(); });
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
    // 3.29 (relecture 3) : le début de l'essai est noté une fois son tour pris (dans essai()), plus pendant l'attente du tour
    expect(V2).toContain("ecrire_etat(etape=ETAPE_ATTENTE_ESSAI, pourcent=92, etat='essai', essai_debut=None)");
    expect(V2).toMatch(/systeme\.tour\('voix', 'essai de la voix gratuite'\)\n\s+ecrire_etat\(essai_debut=time\.time\(\)\)/);
    expect(V2).toContain("ecrire_secours(telechargement={'debut': time.time(), 'pc0':");
    expect(V2).toContain("pourcent=93, essai_debut=time.time())");
  });
});

// Clap 2.92 (« Tu fais pas qu'une video ») : l'invitation à Pilote disait « chaque jour je fais 1 vidéo » sur une chaîne réglée à
// 1 vidéo par jour, comme si Pilote n'en faisait qu'une.
describe("l'invitation à Pilote dit qu'il fait toutes les vidéos du programme (2.92)", () => {
  const P3 = lire("app/page.html");
  const bloc = P3.slice(P3.indexOf("Et si je m’occupais de tout ?"), P3.indexOf("if (G.dialogue !== 'pilote')"));
  it("toutes les vidéos du programme, jusqu'à 6 par jour (2.97), et le réglage actuel", () => {
    expect(bloc).toContain("<b>toutes les vidéos de ton programme</b>, jusqu’à 6 par jour (${c.n} par jour pour l’instant, tu choisis combien)");
    expect(bloc).not.toContain("chaque jour je fais <b>${c.n} vidéo");
    expect(P3).toContain("[1, 2, 3, 4, 5, 6].map((n) =>");
  });
});

// Clap 2.92 (« Il est sancer y avoir une image à gauche », chez un client) : les accroches s'écrivaient sans leur première image
// (la consigne disait « quand c'est possible, sinon rien »), et la page montrait des mots à la place.
describe("chaque accroche a sa première image (2.92)", () => {
  const essai = (code: string) => {
    const d = fs.mkdtempSync(path.join(os.tmpdir(), "clap292-"));
    const r = py(`import sys, pathlib; sys.argv = ['etat.py']
import etat; etat.F = pathlib.Path(${JSON.stringify(d)}) / 'etat.json'
(etat.F.parent / 'videos' / 'v1').mkdir(parents=True); (etat.F.parent / 'videos' / 'v1' / 'accroche-1.png').write_bytes(b'png')
${code}`);
    expect(r.stderr).toBe("");
    return r.stdout.trim().split("\n");
  };
  it("une accroche sans image, ou avec une image introuvable, est refusée ; les trois avec image passent", () => {
    const r = essai(`ok = {'apercu': 'videos/v1/accroche-1.png'}
print(etat.accroches_sans_image('v1', [ok, {'texte': 'b'}, {'apercu': 'videos/v1/accroche-3.png'}], {}))
print(etat.accroches_sans_image('v1', [ok, ok, ok], {}))
print(etat.accroches_sans_image('v1', [{'texte': 'a'}], {'video': {'fichier': 'x'}}))
print(etat.accroches_sans_image('v1', [{'texte': 'a'}], {'apercu_impossible': 'le moteur vidéo ne marche pas'}))`);
    expect(r).toEqual(["[2, 3]", "[]", "[]", "[]"]);
  });
  it("etat.py refuse d'écrire, par « video » comme par « ecrire », et dit quoi faire", () => {
    const e = lire("outils/etat.py");
    expect(e).toContain("if sans: print(MSG_SANS_IMAGE.format(n=', '.join(map(str, sans)), vid=a[1])); sys.exit(2)");
    expect(e).toContain("m = re.fullmatch(r'videos\\.([^.]+)\\.accroches', a[1])");
    expect(e).toContain("python outils/moteur.py --reparer, puis réessaie");
  });
  it("la consigne dit « toujours, pour chacune des 3 », et la page montre la raison quand le moteur ne peut pas dessiner", () => {
    expect(lire("CLAUDE.md")).toContain("la première image faite avec `outils/apercu.py`, **toujours, pour chacune des 3**");
    expect(lire("CLAUDE.md")).not.toContain("quand c'est possible, sinon rien : la page affiche alors `image` en mots");
    expect(lire("app/page.html")).toContain("Je n’ai pas pu dessiner les premières images : ${h(v.apercu_impossible)}");
  });
});

// Clap 2.92 (« Ça fait 45 Minutes que ça tourne entre le vérifie le moteur vidéo et le contrôleur relit ») : pendant une
// correction demandée par le contrôleur, la carte gardait « Je vérifie le moteur vidéo » ; elle ne disait pas non plus qu'il
// s'agissait d'un nouveau tour de contrôle.
describe("la carte dit le vrai travail pendant les corrections du contrôleur (2.92)", () => {
  const S4 = lire("app/serveur.mjs"), P4 = lire("app/page.html");
  it("une fois le moteur prêt, l'étiquette « vérifie le moteur vidéo » laisse la place au travail de la demande", () => {
    const i = S4.indexOf("poste.derniere = 'vérifie le moteur vidéo';");
    const bloc = S4.slice(i, S4.indexOf("modifier(d.compte, (e) => { const x = e.demandes.find((y) => y.id === d.id); if (x && x.statut === 'en_attente') x.statut = 'en_cours'; });", i));
    expect(bloc).toContain("poste.derniere = 'lit ta demande';");
    expect(P4).toContain("if (po && po.derniere && !/lit ta demande|met la page/.test(po.derniere)) return elision(po.derniere) + '…';");
  });
  it("le contrôle d'une vidéo corrigée dit son tour, avec le même nombre de tours que le serveur", () => {
    expect(S4).toContain("const TOURS_MAX = 2;");
    expect(P4).toContain("const TOURS_CONTROLE = 2;");
    expect(P4).toContain("`Le contrôleur relit la vidéo corrigée (tour ${k.tours + 1} sur ${TOURS_CONTROLE + 1})…`");
  });
});

// Clap 2.92 (« si ça fait ça à l'infini c'est jamais fini ») : le contrôle ne peut plus tourner sans fin.
describe("le contrôle d'une vidéo a un plafond qui ne saute jamais (2.92)", () => {
  const S5 = lire("app/serveur.mjs");
  const i = S5.indexOf("async function controler(");
  const code = S5.slice(S5.indexOf("/** 3.25 : la voix de la vidéo a été fabriquée"), i).replace(/export /g, "") + S5.slice(i, S5.indexOf("\n}\n", i) + 3);   // 3.25 : avec ses aides (voix gratuite ou non)
  const lancer = async (relecture: any, ctx: any, tours = 6, controle: any = undefined) => {
    const etat: any = { videos: { v1: { id: "v1", controle } }, demandes: [] }, journaux: string[] = [], consignes: any[] = [];
    const chef: any = { postes: new Map(), connecte: true };
    const f = new Function("modifier", "journal", "outil", "json", "path", "fs", "RACINE", "claudeTache", "consigneRelecture", "noterConso", "chef", "noterDuree", "PYN", "nouvelId", "dossier", "TOURS_MAX", "PASSAGES_MAX",
      code + "; return controler;")(
      (_c: string, fn: any) => fn(etat), (...a: any[]) => journaux.push(a.join(" ")), async () => ({ code: 0, err: "" }),
      (f: string) => (f.endsWith("verification.json") ? { problemes: [], planches: [] } : relecture),
      { join: (...a: string[]) => a.join("/") }, { unlinkSync: () => {}, existsSync: () => false }, "/r", async () => ctx, (...x: any[]) => { consignes.push(x); return ""; }, () => {}, chef, () => {}, "python", () => "id", () => "/d", 2, 5);
    const statuts: string[] = [];
    for (let n = 0; n < tours; n++) {
      await f({ c: "c", v: { ...etat.videos.v1 }, s: { video: "1", textes: "t" }, partiel: false }, {});
      statuts.push(etat.videos.v1.controle.statut);
    }
    return { statuts, k: etat.videos.v1.controle, journaux, demandes: etat.demandes || [], consignes, chef };
  };
  it("un relecteur qui ne finit jamais : 5 passages, puis « À revoir » avec une phrase claire, et plus rien", async () => {
    const { statuts, k, journaux } = await lancer(null, {}, 7);
    expect(statuts).toEqual(["a_refaire", "erreur", "erreur", "erreur", "erreur", "bloquee", "bloquee"]);
    expect(k.resume).toContain("J’ai contrôlé cette vidéo 5 fois sans arriver au bout");
    expect(journaux.filter((j) => j.includes("plafond atteint")).length).toBe(2);
  });
  it("3.29 : un compte Claude déconnecté n'est pas un contrôle raté ; au troisième refus Clap attend qu'il soit relié, et reprend tout seul", async () => {
    const { statuts, k, journaux, chef } = await lancer(null, { deconnecte: true }, 7);
    expect(statuts).toEqual(Array(7).fill("a_refaire"));   // jamais « À revoir », jamais « Clique Recontrôler »
    expect(k.passages).toBe(0);
    expect(k.resume).toBe("");
    expect(journaux.filter((j) => j.includes("plafond atteint")).length).toBe(0);
    expect(chef.connecte).toBe(false);   // le chef d'orchestre s'arrête là et la page montre comment relier le compte
    expect(chef.relier).toBe(true);
    expect(journaux.filter((j) => j.includes("j’attends qu’il soit relié")).length).toBe(2);
  });
  it("un contrôle réussi remet le compte à zéro", async () => {
    const { statuts, k } = await lancer({ problemes: [], resume: "ok", ok: true }, {}, 3);
    expect(statuts).toEqual(["ok", "ok", "ok"]);
    expect(k.passages).toBe(0);
  });
  it("« Recontrôler » repart de zéro (le compte disparaît)", () => {
    expect(S5).toContain("else v.controle = {statut: 'a_refaire', tours: 0, echecs: 0};");
    expect(lire("app/page.html")).toContain("!graves.length ? 'Je n’ai pas pu finir son contrôle.'");
  });
});

// Clap 2.92 (« Peut être plus d'indulgence ou alors faire en sorte qu'il y ai moins d'erreur ») : seules les vraies fautes bloquent.
describe("le contrôleur est indulgent et le fabricant vérifie avant (2.92)", () => {
  const S6 = lire("app/serveur.mjs"), K = (lire("CLAUDE.md") + lire("recettes/voix-creation.md"));
  const i = S6.indexOf("async function controler(");
  const code = S6.slice(S6.indexOf("/** 3.25 : la voix de la vidéo a été fabriquée"), i).replace(/export /g, "") + S6.slice(i, S6.indexOf("\n}\n", i) + 3);   // 3.25 : avec ses aides (voix gratuite ou non)
  const lancer = async (relecture: any, controle: any = undefined) => {
    const etat: any = { videos: { v1: { id: "v1", controle } }, demandes: [] }, consignes: any[] = [];
    const f = new Function("modifier", "journal", "outil", "json", "path", "fs", "RACINE", "claudeTache", "consigneRelecture", "noterConso", "chef", "noterDuree", "PYN", "nouvelId", "dossier", "TOURS_MAX", "PASSAGES_MAX",
      code + "; return controler;")(
      (_c: string, fn: any) => fn(etat), () => {}, async () => ({ code: 0, err: "" }),
      (f: string) => (f.endsWith("verification.json") ? { problemes: [], planches: [] } : relecture),
      { join: (...a: string[]) => a.join("/") }, { unlinkSync: () => {}, existsSync: () => false }, "/r", async () => ({}), (...x: any[]) => { consignes.push(x); return ""; }, () => {}, { postes: new Map() }, () => {}, "python", () => "id", () => "/d", 2, 5);
    await f({ c: "c", v: { ...etat.videos.v1 }, s: { video: "1", textes: "t" }, partiel: false }, {});
    return { k: etat.videos.v1.controle, demandes: etat.demandes, consignes };
  };
  it("une remarque de rythme ou de goût du relecteur devient un conseil : la vidéo est validée, sans correction", async () => {
    const { k, demandes } = await lancer({ ok: false, resume: "r", problemes: [{ gravite: "a_corriger", quoi: "rythme un peu lent" }] });
    expect(k.statut).toBe("ok");
    expect(k.problemes[0].gravite).toBe("a_regarder");
    expect(demandes.length).toBe(0);
  });
  it("une vraie faute renvoie la vidéo en correction", async () => {
    const { k, demandes } = await lancer({ ok: false, resume: "r", problemes: [{ gravite: "bloquant", quoi: "faute dans le titre affiché" }] });
    expect(k.statut).toBe("correction");
    expect(demandes[0].message).toContain("faute dans le titre affiché");
  });
  it("après une correction, le relecteur reçoit les problèmes d'avant à vérifier, et seulement eux", async () => {
    const avant = { tours: 1, problemes: [{ gravite: "bloquant", quoi: "texte coupé" }, { gravite: "a_regarder", quoi: "goût" }] };
    const { consignes } = await lancer({ ok: true, resume: "r", problemes: [] }, avant);
    expect(consignes[0][3]).toEqual([{ gravite: "bloquant", quoi: "texte coupé" }]);
    const premier = await lancer({ ok: true, resume: "r", problemes: [] });
    expect(premier.consignes[0][3]).toEqual([]);
  });
  it("la consigne du relecteur dit d'être indulgent et ne connaît plus « a_corriger »", () => {
    const j = S6.indexOf("function consigneRelecture("), cons = S6.slice(j, S6.indexOf("\n}\n", j));
    expect(cons).toContain("SOIS INDULGENT");
    expect(cons).toContain("C'EST UN CONTRÔLE APRÈS CORRECTION");
    expect(cons).toContain("Dans le doute, c'est un conseil.");
    expect(cons).not.toContain("a_corriger");
  });
  it("le fabricant reçoit la même liste à vérifier avant de finir", () => {
    expect(K).toContain("puis regarde toi-même les planches `controle/planche-*.jpg` et vérifie ce que le contrôleur bloque");
    expect(K).toContain("Il est indulgent : seules les vraies fautes bloquent");
  });
});

// Clap 2.92 (« je peux même pas y arrêter ça tourne en rond ») : le client arrête le contrôle quand il veut.
describe("« Arrêter le contrôle : elle me va comme ça » (2.92)", () => {
  const S7 = lire("app/serveur.mjs"), H7 = lire("app/page.html");
  it("un contrôle arrêté n'écrit plus rien par-dessus la décision du client, et ne demande aucune correction", async () => {
    const i = S7.indexOf("async function controler(");
    const code = S7.slice(i, S7.indexOf("\n}\n", i) + 3);
    const etat: any = { videos: { v1: { id: "v1", controle: { statut: "acceptee" } } }, demandes: [] };
    const poste: any = { cle: "c/video/v1" };
    const f = new Function("modifier", "journal", "outil", "json", "path", "fs", "RACINE", "claudeTache", "consigneRelecture", "noterConso", "chef", "noterDuree", "PYN", "nouvelId", "dossier", "TOURS_MAX", "PASSAGES_MAX",
      code + "; return controler;")(
      (_c: string, fn: any) => fn(etat), () => {}, async () => ({ code: 0, err: "" }),
      (f: string) => (f.endsWith("verification.json") ? { problemes: [], planches: [] } : { ok: false, resume: "r", problemes: [{ gravite: "bloquant", quoi: "x" }] }),
      { join: (...a: string[]) => a.join("/") }, { unlinkSync: () => {}, existsSync: () => false }, "/r", async () => { etat.videos.v1.controle = { statut: "acceptee" }; poste.arrete = true; return {}; }, () => "", () => {}, { postes: new Map() }, () => {}, "python", () => "id", () => "/d", 2, 5);
    await f({ c: "c", v: { id: "v1" }, s: { video: "1", textes: "t" }, partiel: false }, poste);
    expect(etat.videos.v1.controle.statut).toBe("acceptee");
    expect(etat.demandes.length).toBe(0);
  });
  it("le serveur annule les corrections du contrôleur, arrête le travail en cours et accepte la vidéo", () => {
    expect(S7).toContain("if (action === 'arreter') return envoyer(res, arreterControle(c, video) ? 200 : 400, '{}');");
    expect(S7).toContain("d.source === 'controleur' && P.clapPendante(d)) { d.statut = 'annulee'; d.reponse = 'Arrêté par toi.'; annulees.add(d.id); }");
    expect(S7).toContain("statut: 'acceptee', sig_video: s.video, sig_textes: s.textes, acceptee: new Date().toISOString(), passages: 0}");
    expect(S7).toContain("if (ok && poste && (poste.travail?.type === 'controle' || annulees.has(poste.travail?.id))) { poste.arrete = true; if (poste.processus) tuer(poste.processus); }");
  });
  it("la carte montre le bouton et la vidéo pendant tout le contrôle", () => {
    expect(H7).toContain("data-a=\"arreterControle\" data-id=\"${h(v.id)}\">Arrêter le contrôle : elle me va comme ça</button>");
    expect(H7).toContain("poster('/api/controle', {video: b.dataset.id, action: 'arreter'})");
    expect(H7).toContain("|| !E.chef?.actif || enControle(v))");
  });
});

// « c'est encore avec une clé d'activation » : la copie du vendeur installée par-dessus un paquet vendu gardait son
// licence-config.json. Elle l'écrase par « null » : aucune licence demandée.
describe("la copie personnelle ne demande jamais l'activation (2.92)", () => {
  it("emballer --perso écrase licence-config.json par null", () => {
    const E = lire("emballer.sh");
    const i = E.indexOf("if os.environ.get('PERSO') == '1':");
    expect(E.slice(i, E.indexOf("raise SystemExit", i))).toContain("extras_perso['app/licence-config.json'] = b'null'");
  });
  it("une licence-config.json à null : aucune licence demandée", async () => {
    const fs = await import("node:fs"), os = await import("node:os"), path = await import("node:path");
    const R = fs.mkdtempSync(path.join(os.tmpdir(), "clap-perso-"));
    fs.mkdirSync(path.join(R, "app")); fs.writeFileSync(path.join(R, "app", "licence-config.json"), "null");
    const { creerLicence } = await import(path.join(process.cwd(), "fabrique-videos/kit/app/licence.mjs"));
    const L = creerLicence({ RACINE: R, D: R, json: (p: string, d: any) => { try { return JSON.parse(fs.readFileSync(p, "utf8")); } catch { return d; } }, ecrireJson: () => {}, journal: () => {} });
    expect(L.etat().requise).toBe(false);
    fs.rmSync(R, { recursive: true, force: true });
  });
});

// Clap 2.93 (« On ne peux pas demander à changer la voix une fois la vidéo monté ») : « Changer de voix » sur une vidéo montée.
describe("« Changer de voix » sur une vidéo déjà montée (2.93)", () => {
  const S8 = lire("app/serveur.mjs"), H8 = lire("app/page.html");
  const i = S8.indexOf("const FICHIERS_VOIX"), code = S8.slice(i, S8.indexOf("\n}\n", S8.indexOf("function changerVoix(", i)) + 3);
  const preparer = (etat: any, chefPostes = new Map()) => {
    const R = fs.mkdtempSync(path.join(require("node:os").tmpdir(), "clap-voix-")), dv = path.join(R, "videos", "v1");
    fs.mkdirSync(path.join(dv, "controle"), { recursive: true });
    for (const f of ["voix.mp3", "voix_finale.wav", "minutage.json", "video.mp4", "texte.txt", "plans.tsx"]) fs.writeFileSync(path.join(dv, f), "x".repeat(2000));
    fs.writeFileSync(path.join(dv, "controle", "planche-1.jpg"), "x");
    const P = { clapSansVoix: (v: any) => v.sans_voix === true, clapMontee: (v: any) => !!v?.video?.fichier, clapPendante: (d: any) => ["en_attente", "en_cours"].includes(d.statut) };
    const json = (p: string, d: any) => { try { return JSON.parse(fs.readFileSync(p, "utf8")); } catch { return d; } };
    // 3.05 : les voix possibles viennent de voixPossibles (ici, la troupe : des voix gratuites)
    const voixPossibles = (_c: string, e: any) => (e.troupe || []).map((x: any) => ({ ...x, gratuite: true }));
    const changerVoix = new Function("lire", "idSur", "P", "chef", "voixPayee", "dossier", "path", "fs", "json", "ecrireJson", "modifier", "journal", "nouvelId", "voixPossibles", "prixVoixVideo",
      code + "; return changerVoix;")(() => etat, (x: string) => /^[a-z0-9]+$/.test(x), P, { postes: chefPostes }, () => true, () => R, path, fs, json,
      (p: string, o: any) => fs.writeFileSync(p, JSON.stringify(o)), (_c: string, fn: any) => fn(etat), () => {}, () => "d1", voixPossibles, () => {});
    return { R, dv, changerVoix };
  };
  const etatDe = () => ({ troupe: [{ id: "a", nom: "Anna" }, { id: "b", nom: "Bruno" }], voix_chaine: { id: "a" }, demandes: [] as any[],
    videos: { v1: { id: "v1", voix_video: "a", voix: { fichier: "videos/v1/voix.mp3" }, video: { fichier: "videos/v1/video.mp4" }, controle: { statut: "bloquee" }, texte: ["t"], accroches: [{}, { conseille: true }] } } });
  it("range l'ancienne voix et l'ancienne vidéo, choisit la nouvelle voix et lance aussitôt la voix gratuite", () => {
    const etat: any = etatDe(), { R, dv, changerVoix } = preparer(etat);
    const r = changerVoix("c", "v1", "b");
    expect(r).toEqual({ ok: true, nom: "Bruno", gratuite: true });
    const v = etat.videos.v1, anc = path.join(dv, v.ancienne_voix);
    for (const f of ["voix.mp3", "voix_finale.wav", "minutage.json", "video.mp4", "controle/planche-1.jpg"]) { expect(fs.existsSync(path.join(anc, f))).toBe(true); expect(fs.existsSync(path.join(dv, f))).toBe(false); }
    for (const f of ["texte.txt", "plans.tsx"]) expect(fs.existsSync(path.join(dv, f))).toBe(true);
    expect(v.voix).toBeUndefined(); expect(v.video).toBeUndefined(); expect(v.controle).toBeUndefined();
    expect(v.voix_video).toBe("b"); expect(v.prix_voix).toBe(0);
    expect(JSON.parse(fs.readFileSync(path.join(dv, "reglages.json"), "utf8")).voix).toEqual({ id: "b", nom: "Bruno", moteur: "qwen" });
    expect(etat.demandes[0]).toMatchObject({ type: "payer_voix", video: "v1", prix: 0, accroche: 1, source: "changer_voix", statut: "en_attente" });
    fs.rmSync(R, { recursive: true, force: true });
  });
  it("refuse sans rien toucher : vidéo partie, Clap au travail dessus, même voix, voix hors troupe", () => {
    const cas: [any, string, string][] = [
      [(e: any) => { e.videos.v1.publiee = true; }, "b", "déjà programmée ou partie"],
      [(e: any) => { e.demandes.push({ video: "v1", statut: "en_cours" }); }, "b", "Clap travaille sur cette vidéo"],
      [() => {}, "a", "Anna lit déjà cette vidéo"],
      [() => {}, "z", "pas dans les voix de ta chaîne"],
    ];
    for (const [modif, voix, attendu] of cas) {
      const etat: any = etatDe(); modif(etat); const { R, dv, changerVoix } = preparer(etat);
      expect(changerVoix("c", "v1", voix).erreur).toContain(attendu);
      expect(fs.existsSync(path.join(dv, "voix.mp3"))).toBe(true);
      expect(etat.videos.v1.voix_video).toBe("a");
      fs.rmSync(R, { recursive: true, force: true });
    }
  });
  it("la carte montre « Changer de voix » avec les voix de la troupe à écouter", () => {
    expect(H8).toContain("data-a=\"changerVoix\" data-id=\"${h(v.id)}\" ${occupe ? 'disabled' : ''}>${modalRelie() ? 'Refaire sur mon ordinateur' : 'Refaire avec cette voix'}</button>");
    expect(H8).toContain("blocMusique(v) + blocChangerVoix(v)");   // 3.33 : dans « Retoucher cette vidéo », rejoué dans clap-333-refonte
    expect(H8).toContain("poster('/api/changer-voix', {video: id, voix: vx.id, modal: !!(modal && vx.gratuite && modalRelie())})");
    expect(S8).toContain("routes['POST /api/changer-voix']");
  });

  it("sur un téléphone, un bouton long passe à la ligne au lieu de pousser le bloc vers la droite", () => {
    expect(H8).toContain(".btn { max-width: 100% }");
    expect(H8).toContain("@media (max-width: 600px) { .btn { white-space: normal; text-align: center } }");
    expect(H8).toContain(".voix-gratuite > *, .atelier-voix > *, .panneau > * { min-width: 0 }");
  });
});
