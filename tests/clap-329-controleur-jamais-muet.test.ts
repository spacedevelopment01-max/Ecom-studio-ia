// Clap 3.29 (« le contrôleur n'intervient plus du tout », chez un client, 15 décembre 2026 : trois vidéos montées restées sur
// « En attente du contrôleur », sans un mot de plus). Quatre défauts corrigés :
// 1. les vrais messages de limite du forfait Claude n'étaient plus reconnus (« You've hit your session limit · resets 3:45pm ») ;
// 2. un compte Claude réglé sur un modèle payé en crédits d'utilisation refusait tout quand ils étaient épuisés : la demande
//    repart avec le modèle du forfait ;
// 3. un juge du début qui ne répondait pas faisait attendre la vidéo pour toujours : trois essais, puis elle est contrôlée ;
// 4. la carte ne disait pas ce qu'elle attendait.
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { EventEmitter } from "node:events";

const KIT = join(__dirname, "..", "fabrique-videos", "kit");
const lire = (f: string) => readFileSync(join(KIT, f), "utf8");
const S = lire("app/serveur.mjs");
const PAGE = lire("app/page.html");
const regle = (nom: string) => new Function("return " + S.match(new RegExp(`\\nconst ${nom} = (/.+/i);`))![1])() as RegExp;
const repriseLimite = new Function(S.slice(S.indexOf("function repriseLimite("), S.indexOf("/** ce que chaque demande")) + "\nreturn repriseLimite;")() as (t: string) => Date;
const PAS_JUGE = "début : le vrai début n’a pas été jugé : lance outils/juge_debut.py une fois la vidéo rendue";

describe("Clap 3.29 : la limite du forfait Claude est reconnue, avec les messages d'aujourd'hui", () => {
  const LIMITE = regle("LIMITE_CLAUDE"), CREDITS = regle("CREDITS_EPUISES");
  it("limites du forfait : la séance, la semaine, un modèle", () => {
    for (const m of ["You've hit your session limit · resets 3:45pm", "You've hit your weekly limit · resets Mon 12:00am", "You've hit your Opus limit · resets 3:45pm",
      "You've hit your Sonnet limit · resets 3:45pm", "You've hit your limit · resets 5pm (Europe/Paris)", "You've hit your usage limit", "Claude AI usage limit reached|1900000000", "Usage limit reached"]) {
      expect(LIMITE.test(m), m).toBe(true);
      expect(CREDITS.test(m), m).toBe(false);
    }
  });
  it("crédits d'utilisation épuisés : reconnus comme une limite, et dits à part", () => {
    for (const m of ["You're out of usage credits. Run /usage-credits to keep using Fable 5 or /model to switch models.", "You're out of extra usage",
      "Your organization is out of usage credits for Claude Code", "You've hit your monthly spend limit", "Credit balance is too low"]) {
      expect(LIMITE.test(m), m).toBe(true);
      expect(CREDITS.test(m), m).toBe(true);
    }
  });
  it("une erreur ordinaire n'est pas une limite", () => {
    for (const m of ["Execution error", "API Error: 500 Internal server error", "Invalid API key · Please run /login", "max turns reached without a limit"]) expect(LIMITE.test(m), m).toBe(false);
  });
  it("l'heure de reprise : aujourd'hui ou demain, et le jour écrit pour la limite de la semaine", () => {
    const a = repriseLimite("You've hit your session limit · resets 3:45pm");
    expect([a.getHours(), a.getMinutes()]).toEqual([15, 45]);
    expect(a.getTime()).toBeGreaterThan(Date.now());
    expect(a.getTime() - Date.now()).toBeLessThanOrEqual(24 * 3600e3);
    const b = repriseLimite("You've hit your weekly limit · resets Mon 12:00am");
    expect(b.getDay()).toBe(1);
    expect([b.getHours(), b.getMinutes()]).toEqual([0, 0]);
    expect(b.getTime()).toBeGreaterThan(Date.now());
    expect(b.getTime() - Date.now()).toBeLessThanOrEqual(7 * 24 * 3600e3 + 3600e3);
    const c = repriseLimite("You've hit your weekly limit · resets Thursday 9am");
    expect(c.getDay()).toBe(4);
    expect(c.getHours()).toBe(9);
    // sans heure lisible : dans une heure, jamais « tout de suite » (pas de boucle) ni « jamais »
    const d = repriseLimite("You're out of usage credits. Run /usage-credits to keep using Fable 5 or /model to switch models.").getTime() - Date.now();
    expect(d).toBeGreaterThan(59 * 60000);
    expect(d).toBeLessThan(61 * 60000);
  });
});

/** le vrai lanceur de Claude du serveur, avec un faux programme « claude » qui répond ce qu'on lui dit */
function lanceur(reponses: any[]) {
  const iS = S.indexOf("function suivre("), iT = S.indexOf("const MODELE_FORFAIT");
  const code = `const LIMITE_CLAUDE = ${regle("LIMITE_CLAUDE")}; const CREDITS_EPUISES = ${regle("CREDITS_EPUISES")};\n`
    + S.slice(S.indexOf("function repriseLimite("), S.indexOf("/** ce que chaque demande"))
    + S.slice(iS, S.indexOf("\nconst PYN", iS)) + "\n" + S.slice(iT, S.indexOf("\nasync function traiter(", iT)) + "\nreturn claudeTache;";
  const lances: string[][] = [], journal: string[] = [];
  const chef: any = { postes: new Map(), connecte: true };
  const lancer = (_cmd: string, args: string[]) => {
    lances.push(args);
    const p: any = new EventEmitter(); p.stdout = new EventEmitter(); p.stderr = new EventEmitter(); p.stdin = { on: () => {}, end: () => {} };
    const r = reponses.shift();
    setTimeout(() => { p.stdout.emit("data", JSON.stringify({ type: "result", ...r }) + "\n"); p.emit("close", 0); }, 1);
    return p;
  };
  const f = new Function("lancer", "chef", "journal", "faireConfiance", "ENV_CLAUDE", "attendSonTour", "tuer", "consignesPour", "RECETTES", "ACTIONS", code)(
    lancer, chef, (...a: any[]) => journal.push(a.join(" ")), () => {}, {}, () => false, () => {}, () => "", { consignesClaude: () => "" }, []);
  return { f, lances, journal, chef };
}
const CREDITS_MSG = "You're out of usage credits. Run /usage-credits to keep using Fable 5 or /model to switch models.";

describe("Clap 3.29 : plus de crédit pour le modèle choisi dans le compte Claude → le modèle du forfait, sans attendre", () => {
  it("la demande repart une fois, tout de suite, avec le modèle du forfait, et réussit", async () => {
    const { f, lances, journal, chef } = lanceur([{ is_error: true, result: CREDITS_MSG }, { is_error: false, result: "fait" }]);
    const ctx = await f("la consigne", "d1", null, "nouvelle_video");
    expect(lances).toHaveLength(2);
    expect(lances[0]).not.toContain("--model");                       // d'abord comme le client a réglé son compte
    expect(lances[1].slice(lances[1].indexOf("--model"), lances[1].indexOf("--model") + 2)).toEqual(["--model", "opus"]);
    expect(ctx.erreur).toBe(false);
    expect(ctx.limite).toBeUndefined();                                // aucune pause : rien n'attend
    expect(chef.modele).toBe("opus");
    expect(journal.join("\n")).toMatch(/crédits d’utilisation épuisés.*modèle du forfait/);
  });
  it("les demandes suivantes prennent directement le modèle du forfait (pas un échec à chaque fois)", async () => {
    const { f, lances } = lanceur([{ is_error: true, result: CREDITS_MSG }, { is_error: false, result: "fait" }, { is_error: false, result: "fait" }]);
    await f("a", "d1"); await f("b", "d2");
    expect(lances).toHaveLength(3);
    expect(lances[2]).toContain("--model");
  });
  it("le juge aveugle (dans son dossier vide) le prend aussi", async () => {
    const { f, lances } = lanceur([{ is_error: true, result: CREDITS_MSG }, { is_error: false, result: "fait" }]);
    await f("regarde", "debut-v1", null, "debut", "/tmp/clap-aveugle-x");
    expect(lances[1]).toContain("--model");
    expect(lances[1]).toContain("--strict-mcp-config");
  });
  it("si le modèle du forfait est refusé lui aussi : une seule relance, puis la pause habituelle (jamais une boucle)", async () => {
    const { f, lances } = lanceur([{ is_error: true, result: CREDITS_MSG }, { is_error: true, result: CREDITS_MSG }]);
    const ctx = await f("a", "d1");
    expect(lances).toHaveLength(2);
    expect(ctx.credits).toBe(true);
    expect(ctx.limite.getTime()).toBeGreaterThan(Date.now() + 59 * 60000);
  });
  it("une limite ordinaire du forfait ne change pas de modèle : elle attend son heure", async () => {
    const { f, lances, chef } = lanceur([{ is_error: true, result: "You've hit your session limit · resets 3:45pm" }]);
    const ctx = await f("a", "d1");
    expect(lances).toHaveLength(1);
    expect(chef.modele).toBeUndefined();
    expect(ctx.limite).toBeInstanceOf(Date);
    expect(ctx.credits).toBeUndefined();
  });
  it("un travail arrêté par le client ne repart pas", async () => {
    const { f, lances } = lanceur([{ is_error: true, result: CREDITS_MSG }]);
    await f("a", "d1", { arrete: true });
    expect(lances).toHaveLength(1);
  });
});

/** le vrai contrôleur */
const controleur = () => {
  const i = S.indexOf("async function controler(");
  const code = S.slice(S.indexOf("/** 3.25 : la voix de la vidéo a été fabriquée"), i).replace(/export /g, "") + S.slice(i, S.indexOf("\n}\n", i) + 3);
  return new Function("modifier", "journal", "outil", "json", "path", "fs", "RACINE", "claudeTache", "consigneRelecture", "noterConso", "chef", "noterDuree", "PYN", "nouvelId", "dossier", "TOURS_MAX", "PASSAGES_MAX",
    code + "; return controler;");
};
function monter({ chef, relecture = { problemes: [], resume: "Rien à signaler." } }: { chef: any; relecture?: any }) {
  const etat: any = { videos: { v1: { id: "v1" } }, demandes: [] };
  const lances: string[] = [];
  let relues = 0;
  const f = controleur()(
    (_c: string, fn: any) => fn(etat), () => {},
    async (a: string[]) => { const n = a[0].split("/").pop()!; lances.push(n); return { code: n === "juge_debut.py" ? 1 : 0, err: "⚠️ Le juge n’a pas rendu son rapport" }; },
    (p: string) => (p.endsWith("verification.json") ? { problemes: [{ gravite: "a_corriger", quoi: PAS_JUGE, moment: "0 s" }, { gravite: "a_regarder", quoi: "rythme lent" }], planches: [] } : p.endsWith("relecture.json") ? relecture : null),
    { join: (...a: string[]) => a.join("/") }, { unlinkSync: () => {}, existsSync: () => false }, "/r", async () => { relues++; return {}; }, () => "", () => {}, chef, () => {}, "python", () => "id", () => "/d", 2, 5);
  const passer = () => f({ c: "c", v: { ...etat.videos.v1, controle: etat.videos.v1.controle && { ...etat.videos.v1.controle } }, s: { video: "1", textes: "t" }, partiel: false }, {});
  return { etat, lances, passer, relues: () => relues };
}

describe("Clap 3.29 : le contrôleur n'attend jamais sans fin, et jamais sans raison", () => {
  it("Claude n'est pas disponible (limite du forfait) : le contrôle n'insiste pas, il attend le retour de Claude", async () => {
    const { etat, lances, passer, relues } = monter({ chef: { postes: new Map(), connecte: true, pauseJusqua: new Date(Date.now() + 3600e3).toISOString() } });
    await passer();
    const k = etat.videos.v1.controle;
    expect(k.statut).toBe("a_refaire");
    expect(k.reessai).toBeNull();                 // pas d'heure d'essai à elle : c'est le chef d'orchestre qui attend la fin de la pause
    expect(k.essais_debut || 0).toBe(0);          // ce n'est pas une panne du juge
    expect(k.passages).toBe(0);
    expect(lances).toEqual(["juge_debut.py"]);    // le contrôle automatique (long sur un petit ordinateur) n'est pas lancé pour rien
    expect(relues()).toBe(0);
  });
  it("le compte Claude est déconnecté : pareil", async () => {
    const { etat, lances, passer } = monter({ chef: { postes: new Map(), connecte: false } });
    await passer();
    expect(etat.videos.v1.controle.statut).toBe("a_refaire");
    expect(etat.videos.v1.controle.reessai).toBeNull();
    expect(lances).toEqual(["juge_debut.py"]);
  });
  it("le juge refusé « compte déconnecté » alors que Clap voyait le compte relié : trois fois, puis Clap attend qu'il soit relié (avant : sans fin)", async () => {
    const chef: any = { postes: new Map(), connecte: false };
    const { etat, passer, relues } = monter({ chef });
    await passer(); expect(etat.videos.v1.controle.deconnexions).toBe(1); expect(chef.relier).toBeUndefined();
    await passer(); expect(etat.videos.v1.controle.deconnexions).toBe(2); expect(chef.relier).toBeUndefined();
    await passer();
    expect(chef.relier).toBe(true);                         // l'écran « Relie ton compte » reste affiché, plus rien ne tourne en rond
    expect(etat.videos.v1.controle.deconnexions).toBe(0);
    expect(etat.videos.v1.controle.statut).toBe("a_refaire");
    expect(etat.videos.v1.controle.passages).toBe(0);       // jamais compté comme un contrôle raté
    expect(relues()).toBe(0);
  });
  it("une pause du forfait ou un programme absent ne comptent pas comme un refus du compte", async () => {
    for (const chef of [{ postes: new Map(), connecte: false, pauseJusqua: new Date(Date.now() + 3600e3).toISOString() }, { postes: new Map(), connecte: false, claudeAbsent: true }] as any[]) {
      const { etat, passer } = monter({ chef });
      await passer(); await passer(); await passer(); await passer();
      expect(chef.relier).toBeUndefined();
      expect(etat.videos.v1.controle.deconnexions || 0).toBe(0);
    }
  });
  it("le juge du début est en panne sur cet ordinateur : deux nouveaux essais (5 puis 10 minutes), puis la vidéo est contrôlée quand même", async () => {
    const { etat, passer, relues } = monter({ chef: { postes: new Map(), connecte: true } });
    const attentes: number[] = [];
    for (let n = 0; n < 2; n++) {
      const avant = Date.now();
      await passer();
      const k = etat.videos.v1.controle;
      expect(k.statut).toBe("a_refaire");
      expect(k.echecs || 0).toBe(0);
      expect(k.passages).toBe(0);
      attentes.push(Math.round((Date.parse(k.reessai) - avant) / 60e3));
    }
    expect(attentes).toEqual([5, 10]);
    expect(relues()).toBe(0);
    await passer();                               // troisième essai : le juge ne répond toujours pas
    const k = etat.videos.v1.controle;
    expect(relues()).toBe(1);                     // le relecteur est passé
    expect(k.statut).toBe("ok");                  // la vidéo est contrôlée : elle n'attend plus
    expect(k.debut_non_juge).toBe(true);          // et c'est écrit
    expect(k.reessai).toBeNull();
    expect(k.essais_debut).toBe(0);
    const p = k.problemes.find((x: any) => x.quoi === PAS_JUGE);
    expect(p.gravite).toBe("a_regarder");         // « début pas jugé » reste dit, comme un conseil
    expect(etat.demandes).toHaveLength(0);        // aucune correction demandée pour ça
  });
  it("un vrai problème trouvé par le relecteur bloque toujours, même sans juge du début", async () => {
    const { etat, passer } = monter({ chef: { postes: new Map(), connecte: true }, relecture: { problemes: [{ gravite: "bloquant", quoi: "un fait faux à 8 s", moment: "8 s" }], resume: "Un fait faux." } });
    await passer(); await passer(); await passer();
    expect(etat.videos.v1.controle.statut).toBe("correction");
    expect(etat.demandes).toHaveLength(1);
    expect(etat.demandes[0].message).toContain("un fait faux à 8 s");
    expect(etat.demandes[0].message).not.toContain("le vrai début n’a pas été jugé");
  });
  it("le moteur vidéo pas prêt et personne ne le prépare : le contrôleur le fait repartir quand des vidéos l'attendent", () => {
    const b = S.slice(S.indexOf("async function boucleChef()"), S.indexOf("// ——— les demandes que le serveur fait lui-même"));
    expect(b).toMatch(/if \(!moteurPret\(\) && !moteur\.travail && Date\.now\(\) - \(chef\.moteurVu \|\| 0\) > 60000\) \{ chef\.moteurVu = Date\.now\(\); try \{ if \(aControler\(\) \|\| attendentLeMoteur\(\)\) lancerReparation\(\); \}/);   // et quand des demandes attendent le moteur
    expect(b.indexOf("lancerReparation()")).toBeLessThan(b.indexOf("const k = moteurPret() ? aControler() : null;"));
  });
});

describe("Clap 3.29 : la carte dit ce qu'elle attend", () => {
  const i = PAGE.indexOf("function attenteControle(k)");
  const attente = (E: any, k: any = null, postes: any[] = []) =>
    new Function("E", "postes", "heureReprise", PAGE.slice(i, PAGE.indexOf("\n}\n", i) + 3) + "; return attenteControle;")(E, () => postes, () => "à 17 h 05")(k);
  const pret = { ok: true, travail: null, echec: false };
  const dans = (min: number) => new Date(Date.now() + min * 60e3).toISOString();
  it("la limite du forfait, les crédits, le compte déconnecté", () => {
    expect(attente({ chef: { actif: true, connecte: true, pause_jusqua: dans(60) }, moteur: pret })).toBe("En attente : ton forfait Claude a atteint sa limite, le contrôleur reprend tout seul à 17 h 05");
    expect(attente({ chef: { actif: true, connecte: true, pause_jusqua: dans(60), credits_epuises: true }, moteur: pret })).toMatch(/plus de crédit d’utilisation, le contrôleur réessaie tout seul à 17 h 05/);
    expect(attente({ chef: { actif: true, connecte: false }, moteur: pret })).toMatch(/plus relié à ton compte Claude/);
    expect(attente({ chef: { actif: true, connecte: true, pause_jusqua: dans(-5) }, moteur: pret })).toBe("En attente du contrôleur");   // une pause finie ne se dit plus
  });
  it("le moteur vidéo", () => {
    expect(attente({ chef: { actif: true, connecte: true }, moteur: { ok: false, travail: "reparation" } })).toMatch(/je prépare le moteur vidéo/);
    expect(attente({ chef: { actif: true, connecte: true }, moteur: { ok: false, travail: null, echec: true } })).toMatch(/le moteur vidéo n’est pas prêt \(Coulisses › Aide › « Vérifier et réparer le moteur vidéo »\)/);
    expect(attente({ chef: { actif: true, connecte: true }, moteur: { ok: false, travail: null, echec: false } })).toMatch(/je vérifie le moteur vidéo/);
  });
  it("le juge du début qui n'a pas répondu, avec l'heure du nouvel essai", () => {
    const d = new Date(Date.now() + 5 * 60e3);
    expect(attente({ chef: { actif: true, connecte: true }, moteur: pret }, { statut: "a_refaire", reessai: d.toISOString() }))
      .toBe(`Le juge du début n’a pas répondu : le contrôleur réessaie tout seul à ${d.getHours()} h ${String(d.getMinutes()).padStart(2, "0")}`);
  });
  it("un autre travail d'abord, ou simplement son tour", () => {
    expect(attente({ chef: { actif: true, connecte: true }, moteur: pret }, null, [{ travail: { type: "monter" } }])).toBe("En attente du contrôleur : je finis d’abord le travail en cours");
    expect(attente({ chef: { actif: true, connecte: true }, moteur: pret })).toBe("En attente du contrôleur");
    expect(attente({ chef: { actif: false }, moteur: pret })).toMatch(/il passe quand Clap est ouvert avec son icône/);
  });
  it("la carte s'en sert, et l'heure de reprise dit le jour quand ce n'est pas aujourd'hui", () => {
    expect(PAGE).toMatch(/if \(k\?\.statut === 'correction'\) return 'Je corrige ce que le contrôleur a trouvé…';\n\t\treturn attenteControle\(k\);/);
    const j = PAGE.indexOf("const heureReprise = ");
    const heure = (iso: string, avecA = false) => new Function("E", PAGE.slice(j, PAGE.indexOf("\n", PAGE.indexOf("return k <= 0", j))) + "\nreturn heureReprise;")({ chef: { pause_jusqua: iso } })(avecA);
    const t = new Date(); t.setHours(23, 58, 0, 0);
    expect(heure(t.toISOString(), true)).toBe("à 23 h 58");
    expect(heure(t.toISOString())).toBe("23 h 58");
    const dm = new Date(t.getTime() + 24 * 3600e3);
    expect(heure(dm.toISOString(), true)).toBe("demain à 23 h 58");
    const j3 = new Date(t.getTime() + 3 * 24 * 3600e3);
    expect(heure(j3.toISOString(), true)).toBe(j3.toLocaleDateString("fr-FR", { weekday: "long" }) + " à 23 h 58");
    expect(PAGE).not.toMatch(/ à \$\{heureReprise\(\)\}/);   // plus jamais « à demain à 9 h 00 »
  });
});
