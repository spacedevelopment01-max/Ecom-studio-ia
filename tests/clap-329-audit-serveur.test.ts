// Clap 3.29, vérification de A à Z (15 décembre 2026, après « le contrôleur n'intervient plus du tout » chez un client) : ce que
// la relecture complète du serveur et de la page a corrigé, chaque point avec son essai.
import { describe, it, expect, vi } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import crypto from "node:crypto";
import { EventEmitter } from "node:events";
import { execFileSync } from "node:child_process";

const KIT = path.join(__dirname, "..", "fabrique-videos", "kit");
const lire = (f: string) => fs.readFileSync(path.join(KIT, f), "utf8");
const S = lire("app/serveur.mjs");
const PAGE = lire("app/page.html");
const P: any = new Function(lire("app/plateau.js") + "\nreturn {clapArreter, clapReprendre, clapPendante, clapMontee, clapDemandesVideo};")();
/** un morceau du serveur ou de la page, pris tel quel entre deux repères */
function entre(t: string, a: string, b: string) {
  const i = t.indexOf(a), j = t.indexOf(b, i + a.length);
  if (i < 0 || j < 0) throw new Error(`repère introuvable : ${i < 0 ? a : b}`);
  return t.slice(i, j);
}
const tmp = (n: string) => fs.mkdtempSync(path.join(os.tmpdir(), `clap-329-${n}-`));

describe("Clap 3.29 : le fichier de la vidéo montée est retrouvé, quelle que soit la façon dont son chemin est écrit", () => {
  const racine = tmp("fichier"), base = path.join(racine, "comptes", "c1");
  fs.mkdirSync(path.join(base, "videos", "v1"), { recursive: true });
  const vrai = path.join(base, "videos", "v1", "video.mp4");
  fs.writeFileSync(vrai, "x");
  const fichierVideo = new Function("dossier", "path", "fs", entre(S, "function fichierVideo(", "/** 3.29 : une vidéo montée dont le fichier") + "\nreturn fichierVideo;")(
    () => base, path, fs) as (c: string, v: any) => string | null;
  it("le chemin normal, avec des « \\ », depuis le dossier de Clap, ou écrit en entier comme sous Windows", () => {
    for (const f of ["videos/v1/video.mp4", "videos\\v1\\video.mp4", "donnees/comptes/c1/videos/v1/video.mp4", "donnees\\comptes\\c1\\videos\\v1\\video.mp4",
      "C:\\Users\\Jean Pierre\\.clap\\donnees\\comptes\\c1\\videos\\v1\\video.mp4", "/Users/jp/.clap/donnees/comptes/c1/videos/v1/video.mp4", "video.mp4", "./videos/v1/video.mp4"])
      expect(fichierVideo("c1", { id: "v1", video: { fichier: f } }), f).toBe(vrai);
  });
  it("jamais un fichier hors du dossier de la chaîne, jamais un brouillon, et un fichier absent reste absent", () => {
    for (const f of ["../../../etc/passwd", "/etc/passwd", "..\\..\\secret.mp4"]) {
      const r = fichierVideo("c1", { id: "v1", video: { fichier: f } });
      expect(r === null || r.startsWith(base + path.sep), f).toBe(true);
      expect(r && fs.existsSync(r), f).toBeFalsy();
    }
    expect(fichierVideo("c1", { id: "v1", video: { fichier: "videos/v1/brouillon.mp4" } })).toBeNull();
    expect(fichierVideo("c1", { id: "v1", video: {} })).toBeNull();
    expect(fichierVideo("c1", { id: "../x", video: { fichier: "autre.mp4" } })).toBe(path.join(base, "autre.mp4"));
  });
});

describe("Clap 3.29 : une vidéo montée dont le fichier a disparu ne reste plus « En attente du contrôleur » pour toujours", () => {
  function monde() {
    const racine = tmp("absent"), base = path.join(racine, "comptes", "c1");
    fs.mkdirSync(path.join(base, "videos", "v1"), { recursive: true });
    const etat: any = { demandes: [], videos: { v1: { id: "v1", video: { fichier: "videos/v1/video.mp4" } } } };
    const chef: any = { postes: new Map() }, journal: string[] = [];
    const code = entre(S, "function fichierVideo(", "/** la vidéo peut partir") + "\nreturn {videoSansFichier, signature, FICHIER_ABSENT};";
    const f = new Function("dossier", "path", "fs", "crypto", "chef", "videoOccupee", "modifier", "P", "nouvelId", "journal", code)(
      () => base, path, fs, crypto, chef, () => false, (_c: string, fn: (e: any) => void) => fn(etat), P, () => "d" + (etat.demandes.length + 1), (...a: any[]) => journal.push(a.join(" ")));
    return { ...f, etat, chef, base, journal };
  }
  it("deux minutes de patience, puis un remontage gratuit, une seule fois ; ensuite la carte le dit, avec son bouton", () => {
    vi.useFakeTimers();
    try {
      vi.setSystemTime(new Date("2026-12-15T10:00:00Z"));
      const m = monde(), v = m.etat.videos.v1;
      expect(m.signature("c1", v)).toBeNull();
      m.videoSansFichier("c1", v);   // vue absente une première fois : on attend (un montage remplace peut-être le fichier)
      vi.setSystemTime(new Date("2026-12-15T10:01:00Z")); m.videoSansFichier("c1", v);
      expect(m.etat.demandes).toHaveLength(0);
      vi.setSystemTime(new Date("2026-12-15T10:02:30Z")); m.videoSansFichier("c1", v);
      expect(m.etat.demandes).toHaveLength(1);
      expect(m.etat.demandes[0]).toMatchObject({ type: "monter", video: "v1", source: "reparation", statut: "en_attente", compte: "c1" });
      expect(v.controle).toBeUndefined();
      // le remontage n'a rien donné : le fichier manque toujours
      m.etat.demandes[0].statut = "erreur";
      vi.setSystemTime(new Date("2026-12-15T10:10:00Z")); m.videoSansFichier("c1", v);
      vi.setSystemTime(new Date("2026-12-15T10:13:00Z")); m.videoSansFichier("c1", v);
      expect(m.etat.demandes).toHaveLength(1);   // jamais une deuxième réparation dans la journée
      expect(v.controle).toMatchObject({ statut: "erreur", fichier_absent: true, resume: m.FICHIER_ABSENT });
      expect(m.FICHIER_ABSENT).toContain("Reprendre le montage");
      expect(m.FICHIER_ABSENT).toContain("sans rien repayer");
      // une fois dit, on ne le redit pas et on ne relance rien
      vi.setSystemTime(new Date("2026-12-15T10:20:00Z")); m.videoSansFichier("c1", v);
      vi.setSystemTime(new Date("2026-12-15T10:23:00Z")); m.videoSansFichier("c1", v);
      expect(m.etat.demandes).toHaveLength(1);
    } finally { vi.useRealTimers(); }
  });
  it("le fichier revenu entre-temps : rien n'est lancé", () => {
    vi.useFakeTimers();
    try {
      vi.setSystemTime(new Date("2026-12-15T10:00:00Z"));
      const m = monde(), v = m.etat.videos.v1;
      m.videoSansFichier("c1", v);
      fs.writeFileSync(path.join(m.base, "videos", "v1", "video.mp4"), "x");
      vi.setSystemTime(new Date("2026-12-15T10:05:00Z")); m.videoSansFichier("c1", v);
      expect(m.etat.demandes).toHaveLength(0);
      expect(v.controle).toBeUndefined();
      expect(m.signature("c1", v)).toMatchObject({ video: expect.any(String), textes: expect.any(String) });
    } finally { vi.useRealTimers(); }
  });
  it("une demande déjà en route sur la vidéo : on la laisse faire", () => {
    vi.useFakeTimers();
    try {
      vi.setSystemTime(new Date("2026-12-15T10:00:00Z"));
      const m = monde(), v = m.etat.videos.v1;
      m.videoSansFichier("c1", v);
      m.etat.demandes.push({ id: "x", type: "monter", video: "v1", statut: "en_cours" });
      vi.setSystemTime(new Date("2026-12-15T10:05:00Z")); m.videoSansFichier("c1", v);
      expect(m.etat.demandes).toHaveLength(1);
      expect(v.remontage_auto).toBeUndefined();
    } finally { vi.useRealTimers(); }
  });
  it("le contrôleur passe par là au lieu de sauter la vidéo sans rien dire, et la page montre le bouton", () => {
    const a = entre(S, "function aControler()", "function outil(");
    expect(a).toContain("if (!s) { videoSansFichier(cpt.id, v); continue; }");
    expect(a).toContain("chemin de la vidéo remis au propre");
    expect(PAGE).toContain("k.fichier_absent");
    expect(PAGE).toMatch(/data-a="reprendre"[^>]*>Reprendre le montage \(gratuit\)/);
  });
});

describe("Clap 3.29 : un contrôle qui attend son tour n'est plus coupé avant d'avoir commencé", () => {
  it("les minutes d'attente ne comptent pas, et une vraie limite reste", async () => {
    vi.useFakeTimers();
    try {
      const tues: any[] = [], attend = { v: true };
      const proc: any = new EventEmitter(); proc.stdout = new EventEmitter(); proc.stderr = new EventEmitter();
      const outil = new Function("spawn", "PY", "RACINE", "ENV_CLAUDE", "attendSonTour", "journal", "tuer", entre(S, "function outil(", "// ce que le relecteur doit savoir") + "\nreturn outil;")(
        () => proc, "python", "/", {}, () => attend.v, () => {}, (p: any) => { tues.push(p); p.emit("close", null); });
      const fini = outil(["outils/verifier.py"], 3, { cle: "c/video/v" });
      await vi.advanceTimersByTimeAsync(40 * 60000);   // 40 minutes derrière une voix gratuite : toujours là
      expect(tues).toHaveLength(0);
      attend.v = false;
      await vi.advanceTimersByTimeAsync(2 * 60000);
      expect(tues).toHaveLength(0);
      await vi.advanceTimersByTimeAsync(60000);   // 3 minutes de vrai travail : la limite
      expect(tues).toHaveLength(1);
      expect(await fini).toMatchObject({ code: null });
    } finally { vi.useRealTimers(); }
  });
});

describe("Clap 3.29 : le dossier du juge aveugle est reconnu sur tous les ordinateurs", () => {
  const dossierAveugle = new Function("fs", "os", "path", "process", entre(S, "function dossierAveugle(", "// 3.29 (deux clients le 15 décembre 2026") + "\nreturn dossierAveugle;");
  it("un dossier « clap-aveugle-… » du dossier temporaire, et lui seul", () => {
    const f = dossierAveugle(fs, os, path, process);
    const bon = fs.mkdtempSync(path.join(os.tmpdir(), "clap-aveugle-")), autre = tmp("pas-aveugle");
    expect(f(bon)).toBe(fs.realpathSync(bon));
    expect(f(autre)).toBeNull();
    expect(f(path.join(bon, "inexistant"))).toBeNull();
    expect(f(null)).toBeNull();
    fs.mkdirSync(path.join(autre, "clap-aveugle-x"));
    expect(f(path.join(autre, "clap-aveugle-x"))).toBeNull();   // pas directement dans le dossier temporaire
    fs.writeFileSync(path.join(os.tmpdir(), "clap-aveugle-fichier-" + process.pid), "x");
    expect(f(path.join(os.tmpdir(), "clap-aveugle-fichier-" + process.pid))).toBeNull();   // un fichier n'est pas un dossier
  });
  it("le dossier temporaire de Python (TMPDIR, TEMP) quand il n'est pas celui de Node, et les majuscules de Windows", () => {
    const ailleurs = tmp("tmpdir"), d = path.join(ailleurs, "clap-aveugle-abc");
    fs.mkdirSync(d);
    const faux = { platform: "linux", env: { TMPDIR: ailleurs } };
    expect(dossierAveugle(fs, os, path, faux)(d)).toBe(fs.realpathSync(d));
    expect(dossierAveugle(fs, os, path, { platform: "linux", env: {} })(d)).toBeNull();
    // sous Windows, « C:\Users\JEANPI~1\… » et « c:\users\jean pierre\… » désignent le même dossier : la casse ne compte pas
    const fsFaux = { ...fs, realpathSync: Object.assign((q: string) => (q === "T" ? "C:\\Temp" : "c:\\temp\\clap-aveugle-1"), { native: (q: string) => (q === "T" ? "C:\\Temp" : "c:\\temp\\clap-aveugle-1") }), statSync: () => ({ isDirectory: () => true }) };
    const r = dossierAveugle(fsFaux, { tmpdir: () => "T" }, path.win32, { platform: "win32", env: {} })("x");
    expect(r).toBe("c:\\temp\\clap-aveugle-1");
  });
});

describe("Clap 3.29 : un juge qui ne répond pas dit pourquoi, et s'arrête quand plus personne ne l'attend", () => {
  const tues: any[] = [], chef: any = { juges: new Set() };
  const { erreurJuge, jugeSuivi } = new Function("chef", "journal", "tuer", entre(S, "function erreurJuge(", "let AUTO = null;") + "\nreturn {erreurJuge, jugeSuivi};")(chef, () => {}, (p: any) => tues.push(p));
  it("la vraie raison, dans l'ordre : programme absent, compte déconnecté, panne, crédits, limite", () => {
    expect(erreurJuge({ introuvable: true, limite: true })).toBe("Claude introuvable");
    expect(erreurJuge({ deconnecte: true })).toBe("Claude n’est plus connecté");
    expect(erreurJuge({ panne: true, limite: true })).toBe("Claude ne répond pas pour l’instant");
    expect(erreurJuge({ credits: true, limite: true })).toBe("crédits d’utilisation Claude épuisés");
    expect(erreurJuge({ limite: true })).toBe("limite du forfait Claude atteinte");
    expect(erreurJuge({})).toBeUndefined();
  });
  it("l'outil qui l'attendait est parti : ce juge-là est arrêté, pas les autres ; une réponse déjà rendue ne tue personne", () => {
    const a = { clapJuge: "debut-v1" }, b = { clapJuge: "debut-v2" }; chef.juges.add(a); chef.juges.add(b);
    const res: any = new EventEmitter(); res.writableEnded = false; jugeSuivi(res, "debut-v1"); res.emit("close");
    expect(tues).toEqual([a]);
    const res2: any = new EventEmitter(); res2.writableEnded = true; jugeSuivi(res2, "debut-v2"); res2.emit("close");
    expect(tues).toEqual([a]);
  });
  it("les trois juges sont suivis, et chacun porte son nom", () => {
    expect(S.match(/(?<!function )jugeSuivi\(res, /g)?.length).toBe(3);
    expect(S).toContain("p.clapJuge = String(id)");
    expect(S.match(/erreur: erreurJuge\(ctx\)/g)?.length).toBe(3);
  });
});

describe("Clap 3.29 : le programme Claude absent de l'ordinateur est reconnu, et Clap le remet lui-même", () => {
  const claudeManque = new Function("return " + S.match(/\nconst claudeManque = (.+);\n/)![1])() as (c: any, e?: string) => boolean;
  it("Windows (9009, « n'est pas reconnu »), Mac et Linux (127, « command not found »)", () => {
    expect(claudeManque(9009, "")).toBe(true);
    expect(claudeManque(127, "")).toBe(true);
    expect(claudeManque(1, "'claude' n’est pas reconnu en tant que commande interne")).toBe(true);
    expect(claudeManque(1, "'claude' n'est pas reconnu en tant que commande interne")).toBe(true);
    expect(claudeManque(1, "'claude' is not recognized as an internal or external command")).toBe(true);
    expect(claudeManque(1, "sh: claude: command not found")).toBe(true);
  });
  it("un compte simplement déconnecté, ou une réponse normale, n'est pas un programme absent", () => {
    expect(claudeManque(1, "Not logged in")).toBe(false);
    expect(claudeManque(0, "command not found")).toBe(false);
    expect(claudeManque(null, "")).toBe(false);
  });
  it("la réparation : dans le dossier de Clap, au plus toutes les 30 minutes, jamais deux à la fois, et la page le dit", async () => {
    const racine = tmp("claude"); fs.mkdirSync(path.join(racine, "systeme"));
    const lances: any[] = [], journal: string[] = [];
    const lancer = (cmd: string, args: string[]) => { const p: any = new EventEmitter(); p.stdout = new EventEmitter(); p.stderr = new EventEmitter(); lances.push({ cmd, args, p }); return p; };
    const f = new Function("RACINE", "WIN", "fs", "path", "lancer", "journal", "tuer", entre(S, "let reparationClaude = null;", "function enAttente()") + "\nreturn {reparerClaude, etat: () => reparationClaude};")(
      racine, false, fs, path, lancer, (...a: any[]) => journal.push(a.join(" ")), () => {});
    const un = f.reparerClaude();
    expect(lances).toHaveLength(1);
    expect(lances[0].cmd).toBe("npm");
    expect(lances[0].args).toEqual(["install", "-g", "--no-fund", "--no-audit", "--prefix", path.join(racine, "systeme", "claude"), "@anthropic-ai/claude-code"]);
    expect(f.etat().etat).toBe("en_cours");
    expect(await f.reparerClaude()).toBe(false);   // déjà en cours : pas une deuxième
    expect(lances).toHaveLength(1);
    lances[0].p.emit("close", 0);
    expect(await un).toBe(true);
    expect(f.etat().etat).toBe("faite");
    expect(await f.reparerClaude()).toBe(false);   // moins de 30 minutes après : on n'insiste pas
    expect(lances).toHaveLength(1);
    // une copie sans dossier « systeme » (le développeur) : rien à remettre
    const g = new Function("RACINE", "WIN", "fs", "path", "lancer", "journal", "tuer", entre(S, "let reparationClaude = null;", "function enAttente()") + "\nreturn reparerClaude;")(
      tmp("sans-systeme"), false, fs, path, lancer, () => {}, () => {});
    expect(await g()).toBe(false);
    expect(lances).toHaveLength(1);
    expect(PAGE).toContain("Il me manque un programme");
    expect(PAGE).not.toMatch(/relance[^.<]{0,40}Installer Clap/i);
  });
  it("le chef d'orchestre lance la réparation, et le dit à la page", () => {
    const b = entre(S, "async function boucleChef()", "// ——— les demandes que le serveur fait lui-même");
    expect(b).toMatch(/chef\.claudeAbsent[\s\S]{0,200}reparerClaude\(\)/);
    expect(S).toMatch(/claude_absent: !!chef\.claudeAbsent|claude_absent:/);
    expect(S).toContain("claude_reparation");
  });
});

describe("Clap 3.29 : ce qui pouvait enfermer un client", () => {
  it("la mise à jour reste possible quand la licence est à revérifier (c'est souvent elle qui débloque)", () => {
    expect(S).toContain("const majPermise = (cleRoute === 'GET /api/maj' || cleRoute === 'POST /api/maj') && ['a_verifier', 'conditions', 'autre_ordinateur'].includes(LIC.etat().etat);");
    expect(S).toMatch(/!OUVERT_SANS_LICENCE\.has\(cleRoute\) && !majPermise\)/);
    expect(PAGE).toContain("function majLicence()");
  });
  it("un moteur en échec n'est annoncé que si la réparation a vraiment échoué (jamais pendant qu'elle travaille)", () => {
    expect(S).toContain("!moteur.travail && (!!moteur.echecA ||");
  });
  it("une demande arrêtée puis reprise n'est plus retirée, et une reprise automatique ne compte pas comme une reprise du client", () => {
    const e: any = { demandes: [{ id: "a", type: "monter", video: "v", statut: "arretee", reprise: 2, reprises_auto: 2, lancements: 3, deconnexions: 1 }], videos: { v: { id: "v", arretee: true } } };
    const r = P.clapReprendre(e, "a", "b", "2026-12-15T10:00:00Z");
    expect(r.ok).toBe(true);   // « reprise » en nombre (ancienne écriture) : le client peut encore la reprendre
    expect(r.d).toEqual({ type: "monter", video: "v", id: "b", statut: "en_attente", quand: "2026-12-15T10:00:00Z", reprise_de: "a" });
    expect(e.demandes[0].reprise).toBe("b");
    expect(P.clapReprendre(e, "a", "c", "x").erreur).toBe("Ce travail n’est plus arrêté.");   // déjà reprise
    expect(S).toContain("(d.statut === 'arretee' && typeof d.reprise !== 'string')");
  });
  it("le Mac ne met plus Clap au ralenti en arrière-plan", () => {
    expect(S).toMatch(/<key>ProcessType<\/key>\s*<string>Interactive<\/string>/);
    expect(S).not.toMatch(/<key>ProcessType<\/key>\s*<string>Background<\/string>/);
  });
  it("les trois remontages, la musique et « Rejouer la phrase » ont une limite de temps", () => {
    expect(S).toContain("function gardeLong(p, quoi, heures = 6)");
    expect(S.match(/gardeLong\(/g)!.length).toBeGreaterThanOrEqual(6);
  });
});

describe("Clap 3.29 : la page ne reste plus muette", () => {
  it("un état rangé au mauvais format n'empêche plus la page de s'afficher", () => {
    const normaliser = new Function(entre(PAGE, "function normaliser(e) {", "async function charger() {") + "\nreturn normaliser;")() as (e: any) => any;
    const e = normaliser({ demandes: "rien", idees: { a: 1 }, plan: null, comptes: 3, objectif: { cible: "abc" },
      videos: { a: { texte: "Une phrase.", faits: ["un fait", { fait: "deux", sources: "une source" }, { fait: "trois", sources: ["Le Monde", { nom: "INSEE" }, 4] }], accroches: "x", controle: { problemes: ["souci", { quoi: "autre" }, null] } },
        b: "pas une vidéo", c: { texte: "  ", controle: "ok" }, d: { texte: ["phrase seule", { phrase: "p", image: "i" }] } } });
    expect(e.demandes).toEqual([]); expect(e.idees).toEqual([]); expect(e.comptes).toEqual([]); expect(e.plan).toBeNull();
    expect(e.objectif).toEqual({ cible: 1000, abonnes: {} });
    expect(e.videos.a.texte).toEqual([{ phrase: "Une phrase.", image: "" }]);
    expect(e.videos.a.faits).toEqual([{ fait: "un fait" }, { fait: "deux", sources: [] }, { fait: "trois", sources: [{ nom: "Le Monde" }, { nom: "INSEE" }] }]);
    expect(e.videos.a.accroches).toEqual([]);
    expect(e.videos.a.controle.problemes).toEqual([{ quoi: "souci" }, { quoi: "autre" }]);
    expect(e.videos.b).toBeUndefined();
    expect(e.videos.c).toEqual({ texte: [] });
    expect(e.videos.d.texte).toEqual([{ phrase: "phrase seule", image: "" }, { phrase: "p", image: "i" }]);
    expect(normaliser({ videos: ["x"], objectif: 12 })).toEqual({ videos: {} });
    expect(normaliser(null)).toBeNull();
    // un état sain n'est pas touché
    const sain = { demandes: [{ id: 1 }], videos: { a: { id: "a", texte: [{ phrase: "p", image: "i" }], faits: [{ fait: "f", sources: [{ nom: "n", url: "u" }] }] } }, objectif: { cible: 5000, abonnes: { youtube: 3 } } };
    expect(normaliser(JSON.parse(JSON.stringify(sain)))).toEqual(sain);
    expect(PAGE).toContain("normaliser(await r.json())");
  });
  it("Clap fermé ou injoignable : un bandeau le dit après deux essais ratés, et s'en va tout seul", () => {
    const c = entre(PAGE, "async function charger() {", "function raisonAttente()");
    expect(c).toContain("if (!r.ok) throw new Error(");
    expect(c).toMatch(/echecsCharge[\s\S]{0,80}>= 2[\s\S]{0,40}horsLigne\(true\)/);
    expect(c).toContain("horsLigne(false)");
    const h = entre(PAGE, "function horsLigne(oui) {", "function normaliser(e) {");
    expect(h).toContain("Clap ne répond plus");
    expect(h).toContain("même Wi-Fi");   // sur le téléphone, on ne dit pas « rouvre-le avec son icône »
  });
  it("une demande qui attend dit ce qu'elle attend (mêmes portes que le chef d'orchestre, dans le même ordre)", () => {
    const corps = entre(PAGE, "function raisonAttente() {", "function travail(v) {");
    const run = (E: any, pleins = false) => new Function("E", "heureReprise", "postesPleins", "enAttenteDe", corps + "\nreturn raisonAttente();")(E, () => "à 15 h 45", () => pleins, () => "En attente : je finis d’abord le travail en cours");
    const demain = new Date(Date.now() + 3600e3).toISOString(), hier = new Date(Date.now() - 3600e3).toISOString();
    expect(run({ chef: { actif: false, connecte: false } })).toBeNull();
    expect(run({ chef: {}, maj: { travail: { statut: "en_cours" } } })).toContain("se met à jour");
    expect(run({ chef: {}, recettes: "fermees" })).toContain("vérifier ta licence");
    expect(run({ chef: {}, recettes: "absentes" })).toContain("il me manque un fichier");
    expect(run({ chef: { connecte: false } })).toContain("n’est plus relié à ton compte Claude");
    expect(run({ chef: { connecte: false, claude_absent: true } })).toContain("il me manque un programme");
    expect(run({ chef: { pause_jusqua: demain } })).toBe("En attente : ton forfait Claude a atteint sa limite, je m’y mets à 15 h 45");
    expect(run({ chef: { pause_jusqua: demain, credits_epuises: true } })).toContain("plus de crédit d’utilisation");
    expect(run({ chef: { pause_jusqua: demain, panne: true } })).toContain("Claude ne répond pas pour l’instant");
    expect(run({ chef: { pause_jusqua: hier } })).toBeNull();   // une pause finie n'est plus annoncée
    expect(run({ chef: {} }, true)).toContain("je finis d’abord");
    expect(run({ chef: {} })).toBeNull();
    // l'ordre : la mise à jour avant la licence, avant le compte, avant la pause
    expect(run({ chef: { connecte: false, pause_jusqua: demain }, maj: { travail: { statut: "en_cours" } }, recettes: "fermees" })).toContain("se met à jour");
    expect(run({ chef: { connecte: false, pause_jusqua: demain } })).toContain("relié");
    expect(entre(PAGE, "function travail(v) {", "function attenteControle(k) {")).toContain("return pourquoiAttend(d) || 'Je m’y mets…';");
    // 3.37 : puis ce qui la retient elle (la veille de sa sortie, la vidéo à finir) ; une vidéo plus lointaine ne parle que de sa veille
    const pourquoi = (r: any, raison: string | null) => new Function("E", "retenueTxt", "raisonAttente", entre(PAGE, "const pourquoiAttend = ", "function travail(v) {") + "\nreturn pourquoiAttend;")({ attentes: { d: r } }, (x: any) => (x ? "retenue : " + x.quoi : null), () => raison)({ id: "d" });
    expect([pourquoi({ quoi: "veille" }, "pause"), pourquoi({ quoi: "finir" }, "pause"), pourquoi({ quoi: "finir" }, null), pourquoi(undefined, null)]).toEqual(["retenue : veille", "pause", "retenue : finir", null]);
  });
  it("la carte d'une vidéo montée dit aussi la mise à jour, la licence à vérifier et le fichier de Clap manquant", () => {
    const i = PAGE.indexOf("function attenteControle(k)");
    const attente = (E: any) => new Function("E", "postes", "heureReprise", PAGE.slice(i, PAGE.indexOf("\n}\n", i) + 3) + "; return attenteControle;")(E, () => [], () => "à 17 h 05")(null);
    const chef = { actif: true, connecte: true }, moteur = { ok: true };
    expect(attente({ chef, moteur, maj: { travail: { statut: "en_cours" } } })).toBe("En attente : Clap se met à jour, le contrôleur passe juste après");
    expect(attente({ chef, moteur, recettes: "fermees" })).toContain("vérifier ta licence une fois avec Internet");
    expect(attente({ chef, moteur, recettes: "absentes" })).toContain("il me manque un fichier de Clap");
    expect(attente({ chef: { actif: false }, moteur, recettes: "absentes" })).toContain("il passe quand Clap est ouvert avec son icône");
  });
  it("un bouton dont l'appel à Clap échoue le dit toujours, que l'action soit immédiate ou non", async () => {
    const dits: any[] = [];
    const A: any = { boum: () => { throw new Error("x"); }, plusTard: async () => { throw new Error("y"); }, bien: async () => "ok", simple: () => 3 };
    const lancerAction = new Function("A", "dire", "console", entre(PAGE, "function lancerAction(b, ev) {", "let dernierGeste = 0;") + "\nreturn lancerAction;")(A, (m: string, e: boolean) => dits.push([m, e]), { error: () => {} });
    for (const a of ["bien", "simple"]) lancerAction({ dataset: { a } }, {});
    await new Promise((r) => setTimeout(r, 5));
    expect(dits).toEqual([]);
    lancerAction({ dataset: { a: "boum" } }, {});
    lancerAction({ dataset: { a: "plusTard" } }, {});
    await new Promise((r) => setTimeout(r, 5));
    expect(dits).toEqual([["Clap n’a pas répondu : réessaie dans un instant.", true], ["Clap n’a pas répondu : réessaie dans un instant.", true]]);
    expect(PAGE.match(/lancerAction\(b, ev\)/g)!.length).toBeGreaterThanOrEqual(3);
    expect(PAGE).not.toMatch(/A\[b\.dataset\.a\]\(b, ev\); \}/);   // plus aucun bouton lancé sans filet
  });
  it("« Vérifier maintenant » dit ce qu'il fait et ce qu'il a trouvé", () => {
    const l = PAGE.slice(PAGE.indexOf("licenceVerifier: async () => {"), PAGE.indexOf("licenceVerifier: async () => {") + 900);
    expect(l).toContain("messageLicence = ATTENTE_LICENCE; afficher(true);");
    expect(l).toContain("Je n’ai pas pu joindre le service des licences");
    expect(l).toContain("dire('Ta licence est vérifiée.')");
  });
  it("ce qu'on tape n'est plus effacé par le rafraîchissement de la page", () => {
    expect(PAGE).toContain("let dernierGeste = 0;");
    expect(PAGE).toMatch(/const repos = Date\.now\(\) - dernierGeste;/);
  });
  it("les chemins des menus dits au client existent vraiment", () => {
    for (const t of [S, PAGE, lire("app/auto.mjs"), lire("CLAUDE.md")]) {
      expect(t).not.toMatch(/Coulisses › La voix/);
      expect(t).not.toMatch(/Coulisses › (Réglages|Publication|Téléphone)\b/);
    }
  });
});

describe("Clap 3.29 : la voix gratuite sur une carte graphique récente (un client, arrêtée à 92 %)", () => {
  /** les trois fonctions d'installation, avec de faux programmes : rend ce qui a été lancé */
  function monter(etat: any, materiel: any, o: { occupe?: string; maj?: boolean; dejaRepris?: boolean; cosy?: boolean } = {}) {
    const dir = tmp("voix"), lances: string[] = [], notes: string[] = [];
    const fv = path.join(dir, "voix-libre.json"), fr = path.join(dir, "voix-reprise-carte.json");
    fs.writeFileSync(fv, JSON.stringify(etat));
    if (o.dejaRepris) fs.writeFileSync(fr, "{}");
    const json = (f: string, d: any) => { try { return JSON.parse(fs.readFileSync(f, "utf8")); } catch { return d; } };
    const spawn = (_p: string, a: string[]) => { lances.push(a[1]); const p: any = new EventEmitter(); return p; };
    const corps = entre(S, "const FICHIER_REPRISE_CARTE", "/** les voix gratuites prêtes de Clap");
    const f = new Function("path", "fs", "D", "json", "ecrireJson", "versionClap", "journal", "spawn", "PY", "VOIX_LIBRE", "RACINE", "ENV_CLAUDE", "majEnCours", "MAJ_OCCUPE",
      "voixLibrePrete", "voixLibreAncienne", "occupation", "lireMaterielVoix", "installerCosy", "FICHIER_VOIX_LIBRE", "materielVoix", "installCosy", "installSecours",
      `let installVoix = null;\n${corps}\nreturn {reprendreVoixCarte, installerVoixLibre, reessayerCarte, enCours: () => !!installVoix};`)(
      path, fs, dir, json, (x: string, v: any) => fs.writeFileSync(x, JSON.stringify(v)), () => "3.29", (...a: any[]) => notes.push(a.join(" ")), spawn, "python", "voix_libre.py", dir, {},
      () => !!o.maj, "Clap se met à jour", () => etat.etat === "prete" && etat.moteur === "qwen3", () => false, () => o.occupe || "", () => Promise.resolve(materiel), () => {},
      fv, materiel, o.cosy ? {} : null, null);
    return { f, lances, notes, repris: () => fs.existsSync(fr) };
  }
  const bloquee = { etat: "erreur", moteur: "qwen3", detail: "RuntimeError: CUDA error: no kernel image is available for execution on the device" };

  it("après la mise à jour, l'installation arrêtée par la carte repart toute seule, une seule fois", () => {
    const a = monter(bloquee, { appareil: "carte" });
    expect(a.f.reprendreVoixCarte()).toBe(true);
    expect(a.lances).toEqual(["--installer"]);
    expect(a.repris()).toBe(true);
    const b = monter(bloquee, { appareil: "carte" }, { dejaRepris: true });
    expect(b.f.reprendreVoixCarte()).toBe(false);
    expect(b.lances).toEqual([]);
  });
  it("toute autre erreur attend le clic du client : réseau, essai trop lent, ordinateur où la voix ne peut pas s'installer", () => {
    for (const [e, m] of [[{ etat: "erreur", moteur: "qwen3", detail: "ReadTimeoutError: HTTPSConnectionPool" }, {}],
      [{ ...bloquee, trop_lente: true }, {}], [bloquee, { impossible: "Pas sur ce Mac." }], [{ etat: "prete", moteur: "qwen3" }, {}], [{}, {}]] as any[]) {
      const a = monter(e, m);
      expect(a.f.reprendreVoixCarte(), JSON.stringify(e)).toBe(false);
      expect(a.lances).toEqual([]);
    }
    expect(S).toMatch(/installerVoixLibre\(\); else if \(reprendreVoixCarte\(\)\) return; else installerCosy\(\); \}\), 4000\);/);
  });
  it("« Réessayer avec ma carte graphique » : seulement à la demande, sur une voix prête, et jamais pendant un travail", () => {
    const prete = { etat: "prete", moteur: "qwen3", appareil: "processeur" };
    const ok = monter(prete, { carte_a_reessayer: true });
    expect(ok.f.reessayerCarte()).toBe("");
    expect(ok.lances).toEqual(["--installer"]);
    expect(ok.notes.join()).toContain("nouvel essai de la carte graphique");
    expect(ok.f.reessayerCarte()).toMatch(/déjà en cours/);   // jamais deux à la fois
    expect(monter(prete, { carte_a_reessayer: false }).f.reessayerCarte()).toMatch(/rien à réessayer/);
    expect(monter({ etat: "erreur" }, { carte_a_reessayer: true }).f.reessayerCarte()).toMatch(/rien à réessayer/);
    expect(monter(prete, { carte_a_reessayer: true }, { occupe: "travaille sur tes vidéos" }).f.reessayerCarte()).toBe("Clap travaille sur tes vidéos : réessaie ta carte graphique quand il aura fini.");
    expect(monter(prete, { carte_a_reessayer: true }, { maj: true }).f.reessayerCarte()).toBe("Clap se met à jour");
    expect(monter(prete, { carte_a_reessayer: true }, { cosy: true }).f.reessayerCarte()).toMatch(/déjà en cours/);
    for (const a of [monter(prete, { carte_a_reessayer: false }), monter(prete, { carte_a_reessayer: true }, { occupe: "crée une voix" })]) { a.f.reessayerCarte(); expect(a.lances).toEqual([]); }
    // une installation normale ne touche jamais une voix prête
    const n = monter(prete, { carte_a_reessayer: true }); n.f.installerVoixLibre(); expect(n.lances).toEqual([]);
  });
  it("le serveur garde ce que l'outil de la voix dit de l'ordinateur, et la page le montre", () => {
    const m = entre(S, "function lireMaterielVoix()", "const vivant = ");
    for (const k of ["raison_impossible: r.raison_impossible || null", "avertissement: r.avertissement || null", "carte_a_reessayer: !!r.carte_a_reessayer"]) expect(m).toContain(k);
    const e = entre(S, "function etatVoixLibre()", "const voixLibrePrete = ");
    expect(e).toContain("trop_lente: f.etat === 'erreur' && !!f.trop_lente");
    expect(e).toContain("carte_a_reessayer: !!materielVoix?.carte_a_reessayer && f.etat === 'prete' && !ancienne && !installVoix");
    expect(e).toMatch(/if \(arretVoixVu !== f\.pid\) \{ arretVoixVu = f\.pid; lireMaterielVoix\(\); \}/);   // l'arrêt est compté par l'outil, une fois
    expect(S).toMatch(/if \(carte\) \{ await lireMaterielVoix\(\); const non = reessayerCarte\(\); return envoyer\(res, non \? 409 : 200/);
    expect(PAGE).toMatch(/data-a="reessayerCarte"/);
    expect(PAGE).toMatch(/reessayerCarte: async \(\) => \{[\s\S]{0,700}je reviens tout seul au processeur[\s\S]{0,200}poster\('\/api\/voix-libre\/installer', \{carte: true\}\)/);
    expect(PAGE).toMatch(/\$\{V\.avertissement \? `<p class="note">\$\{h\(V\.avertissement\)\}<\/p>` : ''\}/);
  });
  it("le rapport au support dit pourquoi la voix ne s'installe pas, avec la fin de son essai", () => {
    const r = entre(S, "function rapportSupport()", "function etatDemarrage()");
    expect(r).toContain("', impossible : ' + v.raison_impossible");
    expect(r).toContain("', essai trop lent'");
    expect(r).toMatch(/etat === 'erreur' \? [\s\S]{0,120}'Essai de la voix :'[\s\S]{0,80}voix-libre-essai\.log/);
  });
});

describe("Clap 3.29 : le modèle de transcription pris sur la copie de secours ne repart plus de zéro", () => {
  const py = (code: string) => JSON.parse(execFileSync("python3", ["-c", code], { cwd: path.join(KIT, "outils"), encoding: "utf8", env: { ...process.env, PYTHONDONTWRITEBYTECODE: "1" } }).trim().split("\n").pop()!);
  const base = (dir: string) => `
import json, pathlib, transcription as t
d = pathlib.Path(${JSON.stringify(dir)})
t.dossier = lambda: d
t.FICHIERS = {'config.json': 3, 'model.bin': 12}
t.MORCEAUX = {'model.bin': 4}
t.MIROIR = 'http://exemple.invalid/'
t.ranger_reference = lambda: None
t.complet = lambda: all((d / f).is_file() and (d / f).stat().st_size == n for f, n in t.FICHIERS.items())
t.time.sleep = lambda s: None
pris = []
`;
  it("une connexion coupée au 3e morceau : les deux premiers ne sont pas retéléchargés", () => {
    const r = py(base(tmp("modele")) + `
def faux(url, dest):
    nom = url.rsplit('/', 1)[1]; pris.append(nom)
    if nom == 'model.bin.3' and pris.count(nom) == 1: open(dest, 'wb').write(b'a'); raise OSError('coupure')
    open(dest, 'wb').write(b'abc')
t.telecharger = faux
err = t.depuis_miroir()
print(json.dumps({'err': err, 'pris': pris, 'taille': (d / 'model.bin').stat().st_size, 'restes': sorted(p.name for p in d.iterdir())}))`);
    expect(r.err).toBe("");
    expect(r.pris).toEqual(["config.json", "model.bin.1", "model.bin.2", "model.bin.3", "model.bin.3", "model.bin.4"]);
    expect(r.taille).toBe(12);
    expect(r.restes).toEqual(["config.json", "model.bin"]);   // ni morceau ni fichier en cours ne traîne
  });
  it("un morceau gardé qui n'était pas le bon : tous repartent, et le fichier n'est jamais accepté à la mauvaise taille", () => {
    const r = py(base(tmp("modele")) + `
(d).mkdir(parents=True, exist_ok=True); (d / 'model.bin.2').write_bytes(b'x')
def faux(url, dest):
    pris.append(url.rsplit('/', 1)[1]); open(dest, 'wb').write(b'abc')
t.telecharger = faux
err = t.depuis_miroir()
print(json.dumps({'err': err, 'pris': pris, 'taille': (d / 'model.bin').stat().st_size}))`);
    expect(r.err).toBe("");
    expect(r.pris.filter((x: string) => x === "model.bin.2").length).toBe(1);   // repris au deuxième essai seulement
    expect(r.pris.filter((x: string) => x === "model.bin.1").length).toBe(2);
    expect(r.taille).toBe(12);
  });
  it("un fichier reçu plus court qu'annoncé par le serveur est refusé", () => {
    const r = py(`
import json, io, os, tempfile, transcription as t
class R(io.BytesIO):
    headers = {'Content-Length': '10'}
    def __enter__(self): return self
    def __exit__(self, *a): return False
t.urllib.request.urlopen = lambda req, timeout=0: R(b'abc')
f = os.path.join(tempfile.mkdtemp(), 'x')
try: t.telecharger('http://exemple.invalid/x', f); mot = 'passe'
except OSError as e: mot = str(e)
R.headers = {'Content-Length': '3'}
t.telecharger('http://exemple.invalid/x', f)
print(json.dumps([mot, os.path.getsize(f)]))`);
    expect(r[0]).toMatch(/3 octets reçus sur 10/);
    expect(r[1]).toBe(3);
  });
});
