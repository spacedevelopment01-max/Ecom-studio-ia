// Clap 3.29, deuxième relecture du chef d'orchestre (15 décembre 2026) : quinze scénarios déroulés de bout en bout ont trouvé
// trois problèmes bloquants (dont deux sur l'argent du client) et sept gênants. Chaque correction a son essai ici.
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";

const KIT = path.join(__dirname, "..", "fabrique-videos", "kit");
const lire = (f: string) => fs.readFileSync(path.join(KIT, f), "utf8");
const S = lire("app/serveur.mjs");
const PAGE = lire("app/page.html");
const VOIX = lire("outils/voix.py");
const P: any = new Function(lire("app/plateau.js") + "\nreturn {clapMontee, clapPendante};")();
function entre(t: string, a: string, b: string) {
  const i = t.indexOf(a), j = t.indexOf(b, i + a.length);
  if (i < 0 || j < 0) throw new Error(`repère introuvable : ${i < 0 ? a : b}`);
  return t.slice(i, j);
}
const tmp = (n: string) => fs.mkdtempSync(path.join(os.tmpdir(), `clap-329p2-${n}-`));
const py = (code: string) =>
  spawnSync("python3", ["-c", `import sys; sys.path.insert(0, ${JSON.stringify(path.join(KIT, "outils"))})\n${code}`],
    { encoding: "utf8", env: { ...process.env, CLAP_SERVEUR_PID: "", CLAP_SANS_MODAL: "1" }, timeout: 120000 });
const dernier = (r: ReturnType<typeof py>) => { if (r.status !== 0) throw new Error(r.stderr || r.stdout); return JSON.parse(r.stdout.trim().split("\n").pop() as string); };

describe("Clap 3.29 : une voix payante n'est jamais payée deux fois toute seule", () => {
  /** voix.py avec un faux ElevenLabs : « mode » dit ce que répond l'appel */
  const essai = (v: string, mode: "coupure" | "refus" | "ok") => dernier(py(`import json, pathlib, voix
appels = []
def appel(chemin, corps=None):
    appels.append(chemin)
    if ${JSON.stringify(mode)} == 'coupure': voix.REFUS_NET = False; raise SystemExit(3)
    if ${JSON.stringify(mode)} == 'refus': voix.REFUS_NET = True; raise SystemExit(3)
    return b'X' * 2000
voix.appel = appel; voix.gratuite = lambda d, v: False
import moteur; moteur.verifier = lambda rapide=False: {'ok': True}
voix.noter = lambda d, n, prix, quoi='voix': None
sys.argv = ['voix.py', ${JSON.stringify(v)}, '--oui']
code = 0
try: voix.main()
except SystemExit as x: code = x.code
d = pathlib.Path(${JSON.stringify(v)})
print(json.dumps({'appels': len(appels), 'code': code, 'marque': (d / 'paiement_en_route.json').exists(), 'voix': (d / 'voix.mp3').exists()}))`));
  const video = (n: string) => { const v = path.join(tmp(n), "comptes", "essai", "videos", "v1"); fs.mkdirSync(v, { recursive: true }); fs.writeFileSync(path.join(v, "texte_joue.txt"), "Il ouvre la porte et la nuit entre avec lui."); return v; };

  it("un appel coupé en route laisse une marque : l'outil refuse ensuite de rappeler ElevenLabs, sans rien appeler", () => {
    const v = video("coupure");
    expect(essai(v, "coupure")).toEqual({ appels: 1, code: 3, marque: true, voix: false });
    // la même demande reprise toute seule (ordinateur rallumé, limite du forfait passée) : rien n'est appelé, rien n'est payé
    const b = essai(v, "ok");
    expect(b).toEqual({ appels: 0, code: 3, marque: true, voix: false });
    expect(VOIX).toContain("Je ne paie pas une deuxième fois");
  });
  it("un refus net d'ElevenLabs (clé refusée, crédit épuisé) n'a rien compté : pas de marque, la voix pourra repartir", () => {
    const v = video("refus");
    expect(essai(v, "refus")).toEqual({ appels: 1, code: 3, marque: false, voix: false });
    expect(essai(v, "ok")).toEqual({ appels: 1, code: 0, marque: false, voix: true });
  });
  it("le dossier où rien ne s'écrit (disque plein) : ElevenLabs n'est jamais appelé", () => {
    const v = video("plein");
    fs.mkdirSync(path.join(v, "paiement_en_route.json"));   // la marque ne peut pas s'écrire
    const r = essai(v, "ok");
    expect(r.appels).toBe(0);
    expect(r.code).toBe(3);
    expect(r.voix).toBe(false);
  });
  it("une marque restée par accident alors que le son est bien arrivé ne bloque rien", () => {
    const v = video("accident");
    fs.writeFileSync(path.join(v, "paiement_en_route.json"), JSON.stringify({ fichier: "morceau_0_abc.mp3" }));
    fs.writeFileSync(path.join(v, "morceau_0_abc.mp3"), Buffer.alloc(2000));
    const r = dernier(py(`import json, pathlib, voix\nprint(json.dumps([voix.paiement_sans_reponse(${JSON.stringify(v)}), (pathlib.Path(${JSON.stringify(v)}) / 'paiement_en_route.json').exists()]))`));
    expect(r).toEqual([false, false]);
  });
  it("les trois appels payants d'une voix passent tous par la marque", () => {
    const corps = VOIX.slice(VOIX.indexOf("def main():"));
    expect(corps).not.toMatch(/audio = appel\(/);
    expect(corps.match(/audio = appel_paye\(/g)).toHaveLength(3);
    expect(corps.match(/fin_paiement\(dossier\)/g)).toHaveLength(3);
  });

  describe("côté chef d'orchestre", () => {
    const racine = tmp("serveur"), dv = path.join(racine, "comptes", "c1", "videos", "v1");
    fs.mkdirSync(dv, { recursive: true });
    const { paiementSansReponse, marquePaiement } = new Function("dossier", "path", "fs", entre(S, "const idSur = ", "/** le fichier de la voix à écouter") + "\nreturn {paiementSansReponse, marquePaiement};")(
      (c: string) => path.join(racine, "comptes", c), path, fs);
    it("la marque est vue, sauf si la voix est déjà sur le disque (elle se monte alors sans rien repayer)", () => {
      expect(paiementSansReponse("c1", "v1")).toBe(false);
      fs.writeFileSync(marquePaiement("c1", "v1"), "{}");
      expect(paiementSansReponse("c1", "v1")).toBe(true);
      expect(paiementSansReponse("c1", "../v1")).toBe(false);
      fs.writeFileSync(path.join(dv, "voix.mp3"), Buffer.alloc(2000));
      expect(paiementSansReponse("c1", "v1")).toBe(false);
    });
    it("une demande payante dont l'appel est resté sans réponse s'arrête et le dit, avant de lancer quoi que ce soit", () => {
      const t = entre(S, "async function traiter(d, poste) {", "// le moteur vidéo doit savoir rendre une vidéo AVANT");
      expect(t).toMatch(/if \(d\.type === 'payer_voix' && Number\(d\.prix\) > 0 && paiementSansReponse\(d\.compte, d\.video\)\) \{[\s\S]{0,260}x\.statut = 'erreur'; x\.reponse = APPEL_SANS_REPONSE;/);
      // et à la fin d'un travail coupé (limite du forfait, compte déconnecté, Clap quitté) : elle ne repart pas « en attente »
      const fin = entre(S, "const perdu = ctx.deconnecte", "fermer();");
      expect(fin.indexOf("paiementSansReponse(d.compte, d.video)")).toBeGreaterThan(0);
      expect(fin.indexOf("paiementSansReponse(d.compte, d.video)")).toBeLessThan(fin.indexOf("y.statut = 'en_attente';   // déconnecté"));
      expect(S).toContain("Je ne la paie pas une deuxième fois tout seul.");
    });
    it("seul un nouveau « Je paie la voix » du client retire la marque (jamais Pilote, qui ne relance pas une voix en erreur)", () => {
      const route = entre(S, "async 'POST /api/demande'(req, res) {", "async 'POST /api/journal-page'");
      expect(route).toMatch(/if \(d\.type === 'payer_voix' && idSur\(d\.video\)\) \{ try \{ fs\.unlinkSync\(marquePaiement\(c, d\.video\)\)/);
      // la marque n'est retirée qu'après les refus (réécriture en cours, voix déjà là, demande déjà en route)
      expect(route.indexOf("fs.unlinkSync(marquePaiement")).toBeGreaterThan(route.indexOf("const pareille = doublon("));
      expect(lire("app/auto.mjs")).toContain("if (derniere && ['erreur', 'annulee', 'arretee'].includes(derniere.statut)) continue;");
    });
  });
});

describe("Clap 3.29 : un deuxième « Je paie la voix » ne crée plus de jumelle", () => {
  const doublon = new Function(entre(S, "export function doublon", "// ——— les consignes à la carte").replace("export ", "") + "; return doublon;")();
  it("le double clic est reconnu même quand la première demande a déjà démarré", () => {
    const t0 = Date.parse("2026-12-15T10:00:00Z");
    const d = { type: "nouvelle_video", sujet: "le phare" };
    const e = { demandes: [{ ...d, id: "a", statut: "en_cours", quand: new Date(t0 - 5000).toISOString(), compte: "c", lancements: 1, reprises_auto: 1, deconnexions: 1, relance: 1, direct: true }] };
    expect(doublon(e, d, t0)?.id).toBe("a");
    expect(doublon(e, { ...d, sujet: "la digue" }, t0)).toBeNull();
  });
  it("une demande de voix déjà en route pour la vidéo est rendue telle quelle, quel que soit son âge", () => {
    const route = entre(S, "async 'POST /api/demande'(req, res) {", "async 'POST /api/journal-page'");
    expect(route).toContain("if (d.type === 'payer_voix') { const deja = (lire(c).demandes || []).find((y) => y.type === 'payer_voix' && y.video === d.video && P.clapPendante(y)); if (deja) return envoyer(res, 200, JSON.stringify(deja)); }");
    for (const s of ["en_attente", "en_cours", "attente_moteur"]) expect(P.clapPendante({ statut: s })).toBe(true);
    for (const s of ["faite", "erreur", "arretee", "annulee"]) expect(P.clapPendante({ statut: s })).toBe(false);
  });
});

describe("Clap 3.29 : ce qui n'a pas besoin de Claude ne l'attend plus", () => {
  const b = entre(S, "async function boucleChef()", "// ——— les demandes que le serveur fait lui-même");
  it("« Vérifier mon installation » et la voix gratuite d'un texte déjà écrit partent pendant une pause du forfait ou un compte à relier", () => {
    const sansClaude = new Function("voixDirectePossible", entre(S, "const sansClaude = ", "/** 3.29 : ce qui empêche Clap d'écrire") + "\nreturn sansClaude;")((d: any) => d.direct !== false);
    expect(sansClaude({ type: "verifier_kit" })).toBe(true);
    expect(sansClaude({ type: "payer_voix", prix: 0 })).toBe(true);
    expect(sansClaude({ type: "payer_voix", prix: 0, direct: false })).toBe(false);   // Claude doit d'abord réécrire : elle attend
    expect(sansClaude({ type: "payer_voix", prix: 0.33 })).toBe(false);
    expect(sansClaude({ type: "monter" })).toBe(false);
    expect(sansClaude({ type: "nouvelle_video" })).toBe(false);
    const i = b.indexOf("enAttente().find((x) => sansClaude(x) && peutDemarrer(x))");
    expect(i).toBeGreaterThan(0);
    expect(i).toBeLessThan(b.indexOf("chef.connecte = await connecte();"));
    expect(i).toBeLessThan(b.indexOf("if (chef.pauseJusqua) {"));
    expect(b.slice(i - 200, i)).toContain("chef.postes.size < POSTES_MAX");   // jamais plus de travaux que l'ordinateur n'en supporte
  });
  it("le moteur vidéo se répare aussi pendant ce temps, et les demandes qui l'attendaient repartent quand il est prêt", () => {
    expect(b.indexOf("lancerReparation()")).toBeLessThan(b.indexOf("chef.connecte = await connecte();"));
    expect(b).toContain("if (moteurPret() && Date.now() - (chef.moteurRepris || 0) > 60000) { chef.moteurRepris = Date.now(); if (attendentLeMoteur()) { moteur.echecA = 0; reprendreApresMoteur(false); } }");
  });
  it("le programme absent se remet même après trois refus du compte", () => {
    expect(b).toContain("if ((chef.relier && !chef.claudeAbsent) || Date.now() - (chef.deconnecteA || 0) < 20000)");
  });
});

describe("Clap 3.29 : une panne de Claude ou d'Internet ne fait plus tomber les demandes en erreur à tort", () => {
  const suivre = (chef: any) => new Function("chef", "journal", "ACTIONS", "repriseLimite", "LIMITE_CLAUDE", "CREDITS_EPUISES", "LIMITE_MODELE", "PANNE_CLAUDE", "PANNE_PAUSE_MIN", "PANNE_MAX_H",
    entre(S, "function suivre(", "\nconst PYN") + "\nreturn suivre;")(chef, () => {}, [], () => new Date(), /zzz/, /zzz/, /zzz/, /overloaded/, 10, 2);
  const panne = { type: "result", is_error: true, result: "API Error: overloaded" };
  it("une vieille panne isolée ne compte plus : seules les pannes qui se suivent (moins de 30 minutes d'écart) font les 2 heures", () => {
    const chef: any = { panneDepuis: Date.now() - 3 * 3600e3, panneVue: Date.now() - 3 * 3600e3 };   // une coupure il y a 3 heures, rien depuis
    const ctx: any = {};
    suivre(chef)(panne, ctx);
    expect(ctx.panne).toBe(true);                       // la demande attend 10 minutes et repart
    expect(ctx.limite.getTime()).toBeGreaterThan(Date.now() + 9 * 60000);
    expect(ctx.panneLongue).toBeUndefined();
    expect(Date.now() - chef.panneDepuis).toBeLessThan(5000);
  });
  it("deux heures de pannes qui se suivent : la demande ne s'arrête que si Internet répond (c'est alors Claude qui est en panne)", () => {
    const chef: any = { panneDepuis: Date.now() - 2.5 * 3600e3, panneVue: Date.now() - 10 * 60000 };
    const ctx: any = {};
    suivre(chef)(panne, ctx);
    expect(ctx.limite).toBeUndefined();
    expect(ctx.panneLongue).toBe(true);
    // Internet coupé : la demande attend toujours (une nuit sans connexion avec Pilote ne met plus tout en erreur)
    expect(S).toMatch(/if \(ctx\.panneLongue && !poste\?\.arrete && !chef\.arret && !chef\.coupe\) return internetLa\(\)\.then\(\(la\) => \{\s*if \(!la\) \{ ctx\.limite = new Date\(Date\.now\(\) \+ PANNE_PAUSE_MIN \* 60000\); ctx\.panne = true;/);
    expect(S).toContain("y.reponse = ctx.panneLongue ? PANNE_LONGUE :");
  });
  it("le branchement d'essai ne répond jamais « oui » à tort, et rend toujours la main", async () => {
    const faux = (quoi: "connect" | "error" | "timeout" | "jette") => ({ connect: () => {
      if (quoi === "jette") throw new Error("pas de réseau");
      const h: any = {}; const s = { setTimeout: (_ms: number, f: () => void) => { if (quoi === "timeout") setTimeout(f, 1); }, on: (e: string, f: () => void) => { h[e] = f; if (e === quoi) setTimeout(f, 1); }, destroy: () => {} };
      return s; } });
    const la = (quoi: any) => new Function("net", entre(S, "const internetLa = ", "const PANNE_LONGUE") + "\nreturn internetLa;")(faux(quoi))();
    expect(await la("connect")).toBe(true);
    expect(await la("error")).toBe(false);
    expect(await la("timeout")).toBe(false);
    expect(await la("jette")).toBe(false);
  });
  it("« Réessayer maintenant » lève la pause du forfait sans quitter Clap", () => {
    expect(S).toMatch(/'POST \/api\/chef\/reessayer'\(req, res\) \{[\s\S]{0,260}chef\.pauseJusqua = null; chef\.pauseCredits = false; chef\.pausePanne = false; chef\.modele = null; chef\.modeleRefuse = false;/);
    expect(PAGE).toContain("reessayerClaude: async () => { const j = await poster('/api/chef/reessayer', {});");
    expect(PAGE.match(/\$\{reessayer\}<\/div>/g)).toHaveLength(3);   // les trois bandeaux de pause ont le bouton
  });
});

describe("Clap 3.29 : un contrôle coupé ne compte pas, et n'enferme plus la vidéo", () => {
  it("un contrôle resté « en cours » sans personne n'occupe plus la vidéo", () => {
    const videoOccupee = (e: any, postes = new Map()) => new Function("musiquesEnCours", "chef", "lire", entre(S, "function videoOccupee(c, id, e = null) {", "// ——— 2.98 : l'avancement réel") + "\nreturn videoOccupee;")(new Set(), { postes }, () => e);
    expect(videoOccupee({ demandes: [], videos: { v1: { controle: { statut: "en_cours" } } } })("c", "v1")).toBe(false);
    expect(videoOccupee({ demandes: [{ video: "v1", statut: "en_cours" }], videos: {} })("c", "v1")).toBe(true);
    expect(videoOccupee({ demandes: [], videos: {} }, new Map([["c/video/v1", {}]]))("c", "v1")).toBe(true);   // un vrai contrôle a son poste
  });
  it("son passage est rendu : cinq extinctions pendant le contrôle ne donnent plus « contrôlée 5 fois sans arriver au bout »", () => {
    const a = entre(S, "function aControler()", "function outil(");
    expect(a).toMatch(/if \(orphelin\) \{\s*modifier\(cpt\.id, \(x\) => \{ const vv = x\.videos\?\.\[v\.id\]; if \(vv\?\.controle\?\.statut === 'en_cours'\) vv\.controle = \{\.\.\.vv\.controle, statut: 'a_refaire', passages: Math\.max\(0, \(vv\.controle\.passages \|\| 1\) - 1\)\}; \}\);/);
  });
  it("une vidéo dont l'identifiant contient « brouillon » est une vidéo comme les autres ; un fichier brouillon ne l'est jamais", () => {
    expect(P.clapMontee({ video: { fichier: "videos/le-brouillon-de-mozart/video.mp4" } })).toBe(true);
    expect(P.clapMontee({ video: { fichier: "videos\\le-brouillon-de-mozart\\video.mp4" } })).toBe(true);
    expect(P.clapMontee({ video: { fichier: "videos/v1/brouillon.mp4" } })).toBe(false);
    expect(P.clapMontee({ video: { fichier: "videos\\v1\\video-brouillon.mp4" } })).toBe(false);
    expect(S).toContain("/brouillon/.test(brut.split('/').pop())");
  });
});

describe("Clap 3.29 : le disque plein ou un fichier tenu par un autre programme se dit, sans boucle", () => {
  const noter = (chef: any) => new Function("chef", entre(S, "function noterBlocage(e) {", "function lancerDemande(d)") + "\nreturn noterBlocage;")(chef);
  it("la raison est reconnue, et rien d'autre n'est pris pour un blocage", () => {
    const chef: any = {};
    noter(chef)(Object.assign(new Error("ENOSPC: no space left on device, write"), { code: "ENOSPC" }));
    expect(chef.blocage.raison).toBe("disque");
    const c2: any = {}; noter(c2)(new Error("L’état de la chaîne est tenu par un autre programme : rien n’est modifié."));
    expect(c2.blocage.raison).toBe("fichier");
    const c3: any = {}; noter(c3)(new TypeError("x is not a function"));
    expect(c3.blocage).toBeUndefined();
  });
  it("le chef d'orchestre attend 30 secondes au lieu de relancer toutes les 0,4 seconde, et la page dit pourquoi", () => {
    const b = entre(S, "async function boucleChef()", "// ——— les demandes que le serveur fait lui-même");
    expect(b).toContain("if (chef.blocage && Date.now() - chef.blocage.vu < 30000) { await pause(3000); continue; }");
    expect(S).toContain("blocage: chef.blocage && Date.now() - chef.blocage.vu < 90000 ? chef.blocage.raison : null");
    expect(PAGE).toContain("Le disque de ton ordinateur est plein.");
    expect(PAGE).toContain("Un autre programme tient un fichier de Clap.");
    const raison = (E: any) => new Function("E", "postesPleins", "enAttenteDe", "heureReprise", entre(PAGE, "function raisonAttente()", "function travail(v) {") + "\nreturn raisonAttente();")(E, () => false, () => "", () => "");
    expect(raison({ chef: { blocage: "disque" } })).toContain("le disque de ton ordinateur est plein");
    expect(raison({ chef: { coupe: true } })).toContain("Clap se met à jour");   // la mise à jour qui redémarre Clap
    expect(raison({ chef: {} })).toBeNull();
  });
});

describe("Clap 3.29 : la page dit la vraie raison, pour la licence et pour une mise à jour qui n'a pas pu s'installer", () => {
  it("« Vérifier maintenant » ne dit plus « vérifie ta connexion » quand ce n'est pas elle", () => {
    expect(PAGE).toContain("j.raison === 'service' ? 'Le service de licence de Clap ne répond pas comme il faut pour l’instant (ce n’est pas ta connexion à Internet).");
    expect(PAGE).toContain("j.raison === 'certificat' ? 'Cet ordinateur refuse la connexion sécurisée vers le service de licence.");
    expect(lire("app/licence.mjs")).not.toMatch(/[cC]lique « Vérifier »/);   // le bouton s'appelle « Vérifier maintenant »
  });
  it("Clap revenu à la version d'avant le dit pendant 3 jours, tant qu'il est sur cette version", () => {
    const D = tmp("retour");
    const retour = (maj: any = {}) => new Function("json", "path", "D", "maj", entre(S, "function retourMaj(actuelle) {", "function etatMaj() {") + "\nreturn retourMaj;")(
      (f: string, d: any) => { try { return JSON.parse(fs.readFileSync(f, "utf8")); } catch { return d; } }, path, D, maj);
    expect(retour()("3.28")).toBeNull();
    fs.writeFileSync(path.join(D, "maj-retour.json"), JSON.stringify({ date: new Date(Date.now() - 3600e3).toISOString(), raison: "ne démarre pas", version: "3.28", fichiers: 12, restants: 0 }));
    expect(retour()("3.28")).toEqual({ date: expect.any(String), version: "3.28" });
    expect(retour()("3.29")).toBeNull();                                     // la mise à jour a fini par passer
    expect(retour({ travail: { statut: "en_cours" } })("3.28")).toBeNull();  // une nouvelle mise à jour est en route
    fs.writeFileSync(path.join(D, "maj-retour.json"), JSON.stringify({ date: new Date(Date.now() - 4 * 86400e3).toISOString(), version: "3.28" }));
    expect(retour()("3.28")).toBeNull();
    expect(PAGE).toContain("La dernière mise à jour n’a pas pu s’installer.");
  });
  it("une liste des versions illisible laisse sa raison dans le journal du support", () => {
    expect(S).toContain("catch (e) { const x = raisonEchec(e); note(x.genre + ' ' + x.code); }");
    expect(S).toContain("import {creerLicence, raisonEchec} from './licence.mjs';");
  });
});

/** le vrai chef d'orchestre, dans un faux atelier : le temps avance à chaque pause, les travaux occupent leur poste un temps donné */
function atelier({ chef: c0 = {}, file = [] as any[], montees = [] as string[], postesMax = 1, sansFin = false, minutes = 180, compteRepond = () => false, outil = { suivi: {} } as any, renouveler = null as any }: any) {
  let t = Date.parse("2026-12-15T08:00:00Z"); const fin = t + minutes * 60000;
  class Horloge extends Date { constructor(...a: any[]) { if (a.length) super(...(a as [any])); else super(t); } static now() { return t; } }
  const chef: any = { postes: new Map(), connecte: true, essaiSceau: 0, ...c0 };
  const lances: string[] = [], appels: string[] = [];
  let n = 0;
  const occuper = (cle: string, ms: number, apres: () => void = () => {}) => chef.postes.set(cle, { cle, travail: {}, jusqua: t + ms, apres });
  const pause = async (ms: number) => { t += ms; for (const [k, p] of [...chef.postes]) if (p.jusqua <= t) { chef.postes.delete(k); p.apres(); } if (t >= fin) chef.arret = true; };
  const b = entre(S, "async function boucleChef()", "// ——— les demandes que le serveur fait lui-même");
  const noms = ["Date", "chef", "pause", "liste", "realignerVoix", "reprendreAbandonnees", "reprendreVoixCoupees", "chargerAuto", "journal", "lancerCourt", "path", "RACINE", "AUTO", "majEnCours", "licenceOk", "recettesPretes",
    "LIC", "RECETTES", "moteurPret", "moteur", "aControler", "attendentLeMoteur", "lancerReparation", "reprendreApresMoteur", "POSTES_MAX", "enAttente", "sansClaude", "peutDemarrer", "lancerDemande", "connecte", "reparerClaude",
    "ouvrirPoste", "controler", "noterBlocage", "ATTENTE_CONTROLE_MAX", "outilClaude", "renouvelerOutil", "ordre"];
  const boucle = new Function(...noms, b + "\nreturn boucleChef;")(
    Horloge, chef, pause, () => ({ comptes: [] }), () => {}, () => {}, () => {}, async () => {}, () => {}, async () => {}, path, "/r", null, () => false, () => true, () => true,
    { sceauManquant: () => false, verifier: async () => {} }, { etat: () => "ouvertes" }, () => true, { travail: null, echecA: 0 },
    () => { const id = montees.find((v: string) => !chef.postes.has(`c/video/${v}`)); return id ? { c: "c", v: { id } } : null; },
    () => false, () => appels.push("reparation"), () => {}, postesMax,
    () => file.filter((d: any) => !d.lancee),
    (d: any) => d.type === "verifier_kit" || (d.type === "payer_voix" && d.prix === 0),
    () => true,
    (d: any) => { d.lancee = true; lances.push(`${d.type}:${d.id}`); occuper(`c/demande/${d.id}`, 15 * 60000); if (sansFin) file.push({ id: "n" + ++n, type: "nouvelle_video" }); },
    async () => { appels.push("connecte"); return !!compteRepond(); }, async () => false,
    (cle: string) => { const p = { cle, travail: {}, jusqua: Infinity, apres: () => {} }; chef.postes.set(cle, p); return p; },
    async (k: any, poste: any) => { lances.push(`controle:${k.v.id}`); poste.jusqua = t + 5 * 60000; poste.apres = () => { montees.splice(montees.indexOf(k.v.id), 1); }; },
    () => {}, 10 * 60000, outil, () => { appels.push("outil"); renouveler?.(chef, appels); },
    // 3.37 : l'ordre du travail (app/ordre.mjs) a ses essais à lui, tests/clap-337-*.test.ts ; ici il laisse tout passer
    { photo: () => ({ tete: null, toi: new Map(), marche: [] }), veiller: () => null, prochaine: (L: any[]) => L[0] || null, peutControler: () => true });
  return { boucle, lances, appels, chef };
}

describe("Clap 3.34 : l'outil Claude change de version sans déranger personne", () => {
  it("pendant l'échange, rien ne démarre ; juste après, la demande part", async () => {
    const outil: any = { suivi: { get echange() { return ++this.vu < 6; }, vu: 0 } };
    const { boucle, lances } = atelier({ file: [{ id: "a", type: "message" }], outil, minutes: 5 });
    await boucle();
    expect(outil.suivi.vu).toBeGreaterThan(5); expect(lances).toEqual(["message:a"]);
  });
  it("l'outil est trop vieux pour Claude : les demandes attendent sa mise à jour, puis repartent seules", async () => {
    const etapes: string[] = [];
    const { boucle, lances, appels, chef } = atelier({ chef: { outilVieux: true }, file: [{ id: "a", type: "message" }], minutes: 10,
      renouveler: (c: any, A: string[]) => { etapes.push(lances.join()); if (A.length === 4) c.outilVieux = false; } });
    await boucle();
    expect(appels.filter((x) => x === "outil")).toHaveLength(4);
    expect(etapes).toEqual(["", "", "", ""]);   // rien n'est parti avant que l'outil soit à jour
    expect(lances).toEqual(["message:a"]); expect(chef.outilVieux).toBe(false);
  });
});

describe("Clap 3.29 : le contrôleur a son tour, même quand les demandes ne s'arrêtent jamais (« le contrôleur n'intervient plus du tout »)", () => {
  it("un ordinateur à un seul poste, une file de demandes sans fin (Pilote) : les trois vidéos montées sont contrôlées", async () => {
    const { boucle, lances } = atelier({ file: [{ id: "a", type: "nouvelle_video" }], montees: ["v1", "v2", "v3"], sansFin: true, minutes: 180 });
    await boucle();
    const controles = lances.filter((x) => x.startsWith("controle:"));
    expect(controles).toEqual(["controle:v1", "controle:v2", "controle:v3"]);
    // la première passe dès la fin du premier travail (elle attendait depuis plus de 10 minutes), puis une demande, puis la suivante
    expect(lances.slice(0, 4)).toEqual(["nouvelle_video:a", "controle:v1", "nouvelle_video:n1", "controle:v2"]);
    // et les demandes continuent d'avancer entre les contrôles
    expect(lances.filter((x) => x.startsWith("nouvelle_video:")).length).toBeGreaterThan(5);
  });
  it("une demande du client passe toujours avant un contrôle qui vient d'arriver (moins de 10 minutes)", async () => {
    const { boucle, lances } = atelier({ file: [{ id: "a", type: "message" }], montees: ["v1"], minutes: 30 });
    await boucle();
    expect(lances).toEqual(["message:a", "controle:v1"]);
  });
  it("sans demande, le contrôle part tout de suite", async () => {
    const { boucle, lances } = atelier({ montees: ["v1"], minutes: 1 });
    await boucle();
    expect(lances).toEqual(["controle:v1"]);
  });
});

describe("Clap 3.29 : pendant une pause du forfait ou avec un compte à relier, seul ce qui a besoin de Claude attend", () => {
  const file = () => [{ id: "a", type: "nouvelle_video" }, { id: "b", type: "verifier_kit" }, { id: "c", type: "payer_voix", prix: 0 }, { id: "d", type: "payer_voix", prix: 0.33 }];
  it("la pause du forfait : la vérification de l'installation et la voix gratuite partent, pas le reste, et aucun contrôle", async () => {
    const { boucle, lances } = atelier({ chef: { pauseJusqua: "2026-12-16T08:00:00Z" }, file: file(), montees: ["v1"], postesMax: 2, minutes: 60 });
    await boucle();
    expect(lances).toEqual(["verifier_kit:b", "payer_voix:c"]);
  });
  it("le compte à relier (trois refus) : pareil, et Clap ne redemande pas au compte toutes les 20 secondes", async () => {
    const { boucle, lances, appels } = atelier({ chef: { connecte: false, relier: true }, file: file(), postesMax: 2, minutes: 60 });
    await boucle();
    expect(lances).toEqual(["verifier_kit:b", "payer_voix:c"]);
    // (troisième relecture) plus jamais toutes les 20 secondes, mais plus jamais « jamais » non plus : après 15 minutes, puis 30 de plus
    expect(appels.filter((x: string) => x === "connecte")).toHaveLength(2);
  });
  it("(troisième relecture) le compte à relier répond de nouveau tout seul (coupure passagère, la nuit) : les demandes repartent sans le client", async () => {
    let appelsCompte = 0;
    const { boucle, lances, chef, appels } = atelier({ chef: { connecte: false, relier: true }, file: [{ id: "a", type: "nouvelle_video" }], minutes: 40, compteRepond: () => ++appelsCompte >= 1 });
    await boucle();
    expect(lances).toEqual(["nouvelle_video:a"]);
    expect(chef.relier).toBe(false);
    expect(typeof chef.essaiRelier).toBe("number");   // un seul refus suffira pour attendre de nouveau (voir traiter)
    expect(appels.filter((x: string) => x === "connecte")).toHaveLength(1);
  });
  it("(troisième relecture) l'essai refusé : la demande reste en attente, rien n'est mis en erreur, et Clap attend de nouveau", () => {
    const t = entre(S, "async function traiter(", "\nfunction ");
    expect(t).toContain("if (perdu && chef.essaiRelier && Date.now() - chef.essaiRelier < 30 * 60000) { chef.essaiRelier = false; chef.connecte = false; chef.relier = true; chef.relierA = Date.now(); y.statut = 'en_attente';");
    expect(t.indexOf("if (perdu && chef.essaiRelier")).toBeLessThan(t.indexOf("if (perdu) y.deconnexions = "));
    for (const x of ["chef.relier = true; chef.relierA = Date.now(); chef.aRelancer = true;", "if (refus && n >= 3) { chef.relier = true; chef.relierA = Date.now();", "if (n >= 3) { chef.connecte = false; chef.relier = true; chef.relierA = Date.now();"]) expect(S).toContain(x);
  });
  it("à la fin de la pause, tout repart", async () => {
    const { boucle, lances, chef } = atelier({ chef: { pauseJusqua: "2026-12-15T08:20:00Z" }, file: [{ id: "a", type: "nouvelle_video" }], minutes: 30 });
    await boucle();
    expect(lances).toEqual(["nouvelle_video:a"]);
    expect(chef.pauseJusqua).toBeNull();
  });
  it("le disque plein : rien n'est relancé pendant 30 secondes", async () => {
    const { boucle, lances } = atelier({ chef: { blocage: { raison: "disque", vu: Date.parse("2026-12-15T08:00:00Z") } }, file: [{ id: "a", type: "nouvelle_video" }], minutes: 0.4 });
    await boucle();
    expect(lances).toEqual([]);
  });
});

describe("Clap 3.29 : les derniers petits défauts de la deuxième relecture", () => {
  const claudePresent = new Function("fs", "path", "ENV_CLAUDE", "WIN", "RACINE",
    entre(S, "function claudePresent(", "/** 3.29 : le programme qui relie Clap") + "\nreturn claudePresent;")(fs, path, {}, false, "/nulle-part") as (env: any, win: boolean, ici: string) => boolean;
  it("le programme Claude absent se voit sans dépendre de la langue de Windows : on regarde le fichier", () => {
    const d = tmp("claude"), vide = tmp("vide");
    fs.writeFileSync(path.join(d, "claude"), "");
    expect(claudePresent({ PATH: [vide, d].join(":") }, false, vide)).toBe(true);
    expect(claudePresent({ PATH: vide }, false, vide)).toBe(false);
    // Windows : le nom avec son extension (cmd ne lance pas un fichier « claude » tout court), la clé « Path », des guillemets
    const w = tmp("win"); fs.writeFileSync(path.join(w, "claude.cmd"), "");
    expect(claudePresent({ Path: `${vide};"${w}"`, PATHEXT: ".COM;.EXE;.BAT;.CMD" }, true, vide)).toBe(true);
    expect(claudePresent({ Path: d, PATHEXT: ".COM;.EXE;.BAT;.CMD" }, true, vide)).toBe(false);
    expect(claudePresent({ Path: vide }, true, w)).toBe(true);          // cmd regarde aussi le dossier où il est lancé
    // dans le doute (aucun chemin connu), jamais « absent » : pas de réinstallation pour rien
    expect(claudePresent({}, false, vide)).toBe(true);
    expect(claudePresent({ PATH: "" }, true, vide)).toBe(true);
  });
  it("le chef d'orchestre s'en sert quand le programme répond une erreur que Clap ne sait pas lire (allemand, espagnol…)", () => {
    expect(entre(S, "function connecte() {", "const claudeManque")).toContain("let absent = !r && (claudeManque(code, er) || (!!code && !claudePresent()));");
    expect(entre(S, "function claudeTache(", "\nasync function traiter(")).toMatch(/not recognized\|command not found\/i\.test\(errClaude\) \|\| !claudePresent\(\)/);
  });
  it("une mise à jour qui ne donne plus signe de vie depuis une heure : rien n'est coupé, la page le dit et donne la sortie", () => {
    const garde = entre(S, "const gardeMaj = setInterval(", "pr.stderr.on('data'");
    expect(S).toMatch(/const MAJ_FIGEE = 60 \* 60000;/);
    expect(garde).toMatch(/else if \(Date\.now\(\) - vuMaj > MAJ_FIGEE && maj\.travail\?\.statut === 'en_cours' && !maj\.travail\.figee\) \{ maj\.travail\.figee = true; maj\.travail\.message = MAJ_FIGEE_MOT;/);
    expect(garde.split("else if (Date.now() - vuMaj > MAJ_FIGEE")[1]).not.toMatch(/tuer\(pr\)/);   // des fichiers sont peut-être à moitié remplacés
    expect(garde).toContain("if (maj.travail.figee) maj.travail.figee = false;");                  // l'outil reparle : le mot s'en va
    const mot = S.match(/const MAJ_FIGEE_MOT = '([^']+)';/)![1];
    expect(mot).toMatch(/Quitter Clap/); expect(mot).not.toMatch(/Installer Clap/);
    expect(PAGE).toMatch(/E\.maj\?\.travail\?\.statut === 'en_cours' && E\.maj\.travail\.figee\) s \+= '[^']*La mise à jour ne répond plus\.[^']*data-a="quitter"/);
  });
  it("le calcul du prix d'une voix a 5 minutes au plus et s'arrête avec « Arrêter » (un poste ne reste plus pris pour toujours)", async () => {
    expect(S).toContain("const essai = await lancerVoix([dv], poste, 5 * 60000);");
    const { EventEmitter } = await import("node:events");
    const tues: any[] = [], journal: string[] = [];
    const faux = () => { const p: any = new EventEmitter(); p.stdout = new EventEmitter(); p.stderr = new EventEmitter(); return p; };
    let p: any = null;
    const lancerVoix = new Function("spawn", "PY", "path", "RACINE", "ENV_CLAUDE", "journal", "tuer", "setTimeout", "clearTimeout",
      entre(S, "function lancerVoix(args, poste, limite = 0) {", "async function voixGratuiteDirecte(") + "\nreturn lancerVoix;")(
      () => (p = faux()), "python3", path, "/clap", {}, (...a: any[]) => journal.push(a.join(" ")), (x: any) => { tues.push(x); x.emit("close", null); },
      (f: () => void, ms: number) => { (lancerVoix as any).limite = { f, ms }; return 1; }, () => {});
    const poste: any = {};
    const r = lancerVoix(["/clap/v1"], poste, 5 * 60000);
    expect(poste.processus).toBe(p);                       // « Arrêter » peut l'arrêter
    expect((lancerVoix as any).limite.ms).toBe(5 * 60000);
    (lancerVoix as any).limite.f();                        // les 5 minutes sont passées
    const fin = await r;
    expect(tues).toEqual([p]);
    expect(fin.out).not.toMatch(/Rien à payer\./);         // jamais pris pour une voix gratuite prête à partir
    expect(poste.processus).toBeNull();
    expect(journal.join("\n")).toMatch(/le calcul ne répond pas/);
  });
  it("une vidéo dont le fichier manque et dont la carte le dit déjà : l'état de la chaîne n'est plus réécrit toutes les 2 minutes", () => {
    let ecritures = 0;
    const chef: any = {};
    const videoSansFichier = new Function("chef", "videoOccupee", "modifier", "P", "signature", "nouvelId", "journal", "FICHIER_ABSENT",
      entre(S, "function videoSansFichier(c, v) {", "function signature(c, v) {") + "\nreturn videoSansFichier;")(
      chef, () => false, () => { ecritures++; }, P, () => null, () => "x", () => {}, "absent");
    const v = { id: "v1", controle: { statut: "erreur", fichier_absent: true } };
    const maintenant = Date.now; let t = maintenant();
    Date.now = () => t;
    try { for (let i = 0; i < 6; i++) { videoSansFichier("c", v); t += 130000; } } finally { Date.now = maintenant; }
    expect(ecritures).toBe(0);
    // une vidéo dont la carte ne dit encore rien : une écriture au bout de 2 minutes, comme avant
    const w = { id: "v2", controle: null };
    t = maintenant(); Date.now = () => t;
    try { videoSansFichier("c", w); t += 130000; videoSansFichier("c", w); } finally { Date.now = maintenant; }
    expect(ecritures).toBe(1);
  });
});
