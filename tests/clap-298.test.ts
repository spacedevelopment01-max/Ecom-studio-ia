// Clap 2.98 (fabrique-videos/kit), demandé le 7 décembre 2026 après « La Cuisine de Cuicui » bloquée sur « J'arrive » et une voix
// de l'atelier annoncée en 3 minutes qui tournait encore après 25 :
// 1. la troupe de voix ne bloque plus la chaîne (les premières vidéos s'écrivent pendant qu'elle se fait) ;
// 2. en français, la troupe se fait avec les voix prêtes de Clap, jamais en créant des voix (« Pourquoi clap créer des voix qui
//    existent déjà ») ; une voix ne se crée que si le client le demande ;
// 3. l'atelier propose d'abord la voix prête la plus proche de ses choix (réglée plus grave ou plus aiguë au besoin), sa barre dit
//    ce qu'il fait (attente, chargement, essai k sur 5, relecture) avec un temps mesuré sur l'ordinateur, et la voix créée se
//    prend ici même (avant, dans une chaîne à troupe, elle était cachée) ;
// 4. un nouveau sujet « Affaires criminelles » (tueurs en série, grandes affaires), avec ses règles.
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
// @ts-ignore (un fichier de Clap, sans types)
import { installerOrdre } from "../fabrique-videos/kit/app/ordre.mjs";

const KIT = path.resolve(import.meta.dirname, "../fabrique-videos/kit");
const lire = (f: string) => fs.readFileSync(path.join(KIT, f), "utf8");
const S = lire("app/serveur.mjs"), P = lire("app/page.html"), C = (lire("CLAUDE.md") + lire("recettes/voix-creation.md"));
const entre = (t: string, a: string, b: string) => { const i = t.indexOf(a); expect(i, a).toBeGreaterThanOrEqual(0); const j = t.indexOf(b, i); expect(j, b).toBeGreaterThan(i); return t.slice(i, j); };

describe("1. la troupe de voix ne bloque plus la chaîne", () => {
  const bloc = entre(S, "function placeDe(d)", "/** une demande restée « en cours »");
  function chef(etat: any, gratuite = true) {
    const postes = new Map();
    // 3.37 : avec la vraie règle de l'ordre du travail (app/ordre.mjs)
    const plateau = new Function(lire("app/plateau.js") + "\nreturn {clapMontee, clapCase, clapPendante, clapDemandesVideo, clapAToi, clapSansVoix};")();
    const f = new Function("chef", "attendVoixGratuite", "lire", "voixGratuite", "installerOrdre", "P", "liste", "controleOk", "jourAujourdhui", "creneauDe", bloc + "\nreturn {placeDe, peutDemarrer, attendTroupe};")(
      {postes}, () => false, () => etat, () => gratuite, installerOrdre, plateau, () => ({comptes: [{id: "c"}]}), () => false, () => 1, () => ({jour: 1}));
    const ouvrir = (d: any) => { const p = f.placeDe(d); postes.set(p.cle, {cle: p.cle, chaine: p.chaine, argent: p.argent, travail: d}); };
    return {...f, ouvrir, postes};
  }
  it("une troupe en préparation laisse les nouvelles vidéos s'écrire, mais jamais deux troupes ni une demande de chaîne en même temps", () => {
    const e: any = {demandes: [], videos: {}};
    const k = chef(e);
    const troupe = {id: "t1", type: "troupe_voix", compte: "c"};
    expect(k.placeDe(troupe)).toEqual({compte: "c", cle: "c/troupe", chaine: false, argent: false});
    k.ouvrir(troupe);
    expect(k.peutDemarrer({id: "n1", type: "nouvelle_video", compte: "c"})).toBe(true);
    expect(k.peutDemarrer({id: "n2", type: "nouvelle_video", compte: "c"})).toBe(true);
    expect(k.peutDemarrer({id: "t2", type: "troupe_voix", compte: "c", ajouter: true})).toBe(false);   // une seule troupe à la fois
    expect(k.peutDemarrer({id: "a1", type: "autres_voix", compte: "c"})).toBe(false);                 // une demande de toute la chaîne attend
    expect(k.peutDemarrer({id: "x", type: "nouvelle_video", compte: "autre"})).toBe(true);
    // et dans l'autre sens : une demande de toute la chaîne fait attendre la troupe
    const k2 = chef(e); k2.ouvrir({id: "b", type: "bande_annonce", compte: "c"});
    expect(k2.peutDemarrer(troupe)).toBe(false);
  });
  it("la voix gratuite d'une vidéo sans voix de troupe attend la troupe en préparation ; le reste passe", () => {
    const e: any = {demandes: [{type: "troupe_voix", statut: "en_cours"}], videos: {a: {id: "a"}, b: {id: "b", voix_video: "q-copine"}}};
    const k = chef(e);
    expect(k.attendTroupe({type: "payer_voix", video: "a", compte: "c", prix: 0})).toBe(true);
    expect(k.peutDemarrer({id: "p", type: "payer_voix", video: "a", compte: "c", prix: 0})).toBe(false);
    expect(k.attendTroupe({type: "payer_voix", video: "b", compte: "c", prix: 0})).toBe(false);       // elle a déjà sa voix de troupe
    expect(k.attendTroupe({type: "monter", video: "a", compte: "c"})).toBe(false);
    e.demandes[0].statut = "faite";
    expect(k.attendTroupe({type: "payer_voix", video: "a", compte: "c", prix: 0})).toBe(false);
    expect(chef({demandes: [{type: "troupe_voix", statut: "en_attente"}], videos: {a: {}}}, false).attendTroupe({type: "payer_voix", video: "a", compte: "c"})).toBe(false);   // voix payante : rien à attendre
  });
});

describe("2. la troupe se fait avec les voix prêtes de Clap", () => {
  it("les consignes : en français, uniquement des voix prêtes, jamais --creer ; une voix se crée seulement à la demande du client", () => {
    expect(C).toMatch(/La troupe d'une chaîne en français se fait uniquement avec les voix prêtes de Clap, jamais en créant une voix/);
    expect(C).toMatch(/prends les plus proches, jamais `--creer`/);
    expect(C).toMatch(/Seulement dans une autre langue que le français\*\* \(les voix prêtes ne parlent que français\), crée-les/);
    expect(C).toMatch(/prends-en une autre pour le même rôle et le même genre \(en français, une voix prête\)/);   // 3.33 : plus aucune création en français
    expect(C).not.toMatch(/Prends une voix prête de Clap quand l'une colle vraiment/);
    expect(C).toMatch(/\*\*d'abord les voix prêtes de Clap\*\* qui vont/);
    expect(C).not.toMatch(/prises dans les voix prêtes de Clap quand l'une colle vraiment/);
    expect(P).toMatch(/Je les choisis parmi les voix prêtes de Clap : ta troupe est là en quelques minutes/);
    expect(P).not.toMatch(/Je les fabrique sur ton ordinateur, une ou deux minutes chacune/);
  });
  it("il y a toujours de quoi faire une troupe : au moins 2 femmes et 2 hommes, chacun décrit avec les mots de l'atelier", () => {
    const cat = JSON.parse(lire("voix-gratuites/catalogue.json")), A = JSON.parse(lire("voix-gratuites/atelier.json"));
    expect(cat.filter((x: any) => x.genre === "femme").length).toBeGreaterThanOrEqual(2);
    expect(cat.filter((x: any) => x.genre === "homme").length).toBeGreaterThanOrEqual(2);
    for (const x of cat) {
      for (const k of ["age", "timbre", "texture", "ton", "energie", "debit", "accent"]) expect(A[k].some((o: any) => o[0] === x.atelier[k]), `${x.id} ${k}`).toBe(true);
      for (const t of x.atelier.tics) expect(A.tics.some((o: any) => o[0] === t)).toBe(true);
    }
  });
});

describe("3. l'atelier de la voix", () => {
  const cat = JSON.parse(lire("voix-gratuites/catalogue.json")).map(({creation, creation_eleven, ...x}: any) => x);
  const VP = new Function(entre(P, "const VA_ORDRES", "function voixProcheBloc") + "\nreturn voixProche;")();
  const choix = (x: any) => ({genre: null, age: "adulte", timbre: "medium", texture: "claire", ton: "conteur", energie: "normale", debit: "normal", tics: [], accent: "standard", ...x});
  it("propose la voix prête la plus proche des choix, du bon genre, et la règle plus grave ou plus aiguë au besoin", () => {
    expect(VP(choix({}), cat)).toBeNull();   // pas encore de genre
    expect(VP(choix({genre: "femme", ton: "complice", energie: "calme", debit: "lent", texture: "soufflee"}), cat).x.id).toBe("q-mamie");   // 3.09 : La confidente
    expect(VP(choix({genre: "homme", ton: "survolte", energie: "survoltee", debit: "rapide", tics: ["exclamations"]}), cat).x.id).toBe("q-commentateur");
    expect(VP(choix({genre: "femme", ton: "mysterieux", energie: "calme", timbre: "grave"}), cat).x.id).toBe("q-enqueteuse");
    const conteur = VP(choix({genre: "homme", ton: "conteur", energie: "calme", debit: "lent", texture: "douce", timbre: "grave"}), cat);
    expect(conteur.x.id).toBe("q-conteur"); expect(conteur.hauteur).toBe(1); expect(conteur.note).toBeGreaterThan(0.9);
    // une femme pétillante mais au timbre grave : la pétillante (aiguë), descendue de deux crans
    const p = VP(choix({genre: "femme", age: "jeune", ton: "joyeux", energie: "vive", debit: "rapide", timbre: "grave"}), cat);
    expect(p.x.id).toBe("q-petillante"); expect(p.hauteur).toBe(0.88);
    for (const x of cat) expect(VP(choix({genre: x.genre, ...x.atelier}), cat).x.id).toBe(x.id);   // 3.09 : chaque voix se retrouve d'après ses propres choix
  });
  it("la page montre la voix proche et ses voix créées, à prendre ici (dans la troupe pour une chaîne à troupe)", () => {
    const f = entre(P, "function atelierVoix()", "/** 2.98 : la voix prête de Clap la plus proche");
    expect(f).toContain("if (!enCours) s += voixProcheBloc(c, sec);");
    expect(f).toContain("if (A.etat === 'faite' || (A.etat === 'arretee' && (A.voix || []).length)) s += voixCreeesBloc(A);");
    expect(f).toContain("Number(E.atelier_prevu_s)");
    expect(f).not.toContain("60 + n * (60 + 30 * v)");
    const b = entre(P, "function voixProcheBloc", "/** combien de voix gratuites créer d'un coup");
    expect(b).toContain('data-a="prendreVoixProche"');
    expect(b).toContain("L’ajouter à ma troupe");
    expect(b).toContain('data-a="troupePrendre" data-v="${h(x.id)}" data-pour="ajouter"');
    expect(P).toMatch(/prendreVoixProche: async \(b\) => \{ b\.disabled = true; const j = await poster\('\/api\/voix-proche'/);
    // le choix d'une voix pour la troupe montre aussi les voix de la chaîne
    expect(entre(P, "function choixVoixClap(", "function coulVideos()")).toContain("const miennes = (E.voix_proposees || []).filter((x) => x.moteur === 'qwen'");
  });

  describe("la barre dit ce qu'elle fait, avec un temps mesuré sur cet ordinateur", () => {
    function monter(durees: any = {}, vitesse = 10) {
      const d = fs.mkdtempSync(path.join(os.tmpdir(), "clap-atelier-298-"));
      const F = path.join(d, "durees.json"); fs.writeFileSync(F, JSON.stringify(durees));
      const json = (f: string, x: any) => { try { return JSON.parse(fs.readFileSync(f, "utf8")); } catch { return x; } };
      // 2.99 : les étapes d'une création sont avec l'avancement (elles servent aussi à la troupe) ; l'atelier les utilise
      const bloc = entre(S, "const mediane = (L) =>", "/** un travail fini") + entre(S, "const medianeDuree = (cle) =>", "/** le temps habituel d'un travail")
        + entre(S, "const avAtelier = (c) =>", "function creerVoixAtelier(");
      const noter = (cle: string, s: number) => { const t = json(F, {}); t[cle] = [...(t[cle] || []), Math.round(s)]; fs.writeFileSync(F, JSON.stringify(t)); };
      const A = new Function("path", "dossier", "json", "FICHIER_DUREES", "FICHIER_VOIX_LIBRE", "vitesseLecture", "noterDuree", bloc + "\nreturn {avancementAtelier, noterEtapesAtelier, dureeAtelierVoix, etapesAtelier};")(
        path, () => d, json, F, path.join(d, "voix-libre.json"), () => 0, noter);
      fs.writeFileSync(path.join(d, "voix-libre.json"), JSON.stringify({vitesse}));
      const etape = (x: any) => fs.writeFileSync(path.join(d, "voix_atelier_avancement.json"), JSON.stringify(x));
      return {A, d, etape, durees: () => json(F, {})};
    }
    const t0 = 1_800_000_000, quand = new Date(t0 * 1000).toISOString();
    it("sans mesure : d'après la vitesse de la voix gratuite (vitesse 10 : 110 + 190 + 50 s)", () => {
      const {A} = monter();
      expect(A.etapesAtelier()).toEqual({chargement: 110, essai1: 190, essai: 40, relecture: 50});
      expect(A.dureeAtelierVoix()).toBe(350);
    });
    it("chaque étape a sa phrase ; en attente de son tour, aucun compte à rebours", () => {
      const {A, etape} = monter();
      const av = (x: any, t: number, a: any = {total: 1, fait: 0, quand}) => { etape({quand: t0 + x.depuis, ...x}); return A.avancementAtelier("c", a, t0 + t); };
      let r = av({etape: "attente", depuis: 1}, 60);
      expect(r).toMatchObject({texte: "en attente", restant_s: null}); expect(r.detail).toMatch(/j’attends mon tour/);
      r = av({etape: "chargement", depuis: 60}, 115);
      expect(r.detail).toBe("je prépare le créateur de voix"); expect(r.pct).toBe(Math.round(100 * 55 / 350)); expect(r.restant_s).toBe(295);
      r = av({etape: "essai", essai: 1, essais: 5, depuis: 200}, 295);
      expect(r.detail).toMatch(/premier essai, le plus long/); expect(r.pct).toBe(Math.round(100 * 205 / 350));
      r = av({etape: "essai", essai: 3, essais: 5, depuis: 400}, 410);
      expect(r.detail).toMatch(/nouvel essai \(3 sur 5\)/); expect(r.restant_s).toBe(350 + 80 - (110 + 190 + 40 + 10));
      r = av({etape: "relecture", essai: 1, depuis: 500}, 510);
      expect(r.detail).toMatch(/lit sa phrase d’essai/); expect(r.pct).toBe(Math.round(100 * 310 / 350));
      r = av({etape: "essai", essai: 1, essais: 5, depuis: 200}, 200 + 190 * 2);   // bien plus long que prévu : il le dit
      // 2.99 : et il recalcule le temps qui reste (la moitié de ce que l'étape a déjà pris, plus la relecture), sans se figer
      expect(r).toMatchObject({depasse: true, restant_s: Math.round(190 * 0.05 + 380 * 0.5 + 50)});
      expect(r.pct).toBeLessThanOrEqual(97);
      r = av({etape: "chargement", depuis: 10}, 20, {total: 3, fait: 1, quand});
      expect(r.detail).toMatch(/voix 2 sur 3$/); expect(r.restant_s).toBe(350 - 10 + 350);
      // une étape d'une création précédente ne compte pas
      etape({etape: "relecture", quand: t0 - 100}); expect(A.avancementAtelier("c", {total: 1, fait: 0, quand}, t0 + 5).detail).toBe("je commence");
    });
    it("une voix arrivée : le temps réel de chaque étape est noté, et sert la fois suivante", () => {
      const {A, etape, durees} = monter();
      const now = Date.now() / 1000;
      etape({etapes: [["attente", now - 1000], ["chargement", now - 990, null], ["essai", now - 600, 1], ["essai", now - 100, 2], ["relecture", now - 60, null]]});
      A.noterEtapesAtelier("c");
      const D = durees();
      expect(D["atelier:chargement"]).toEqual([390]); expect(D["atelier:essai1"]).toEqual([500]); expect(D["atelier:essai"]).toEqual([40]);
      expect(Math.abs(D["atelier:relecture"][0] - 60)).toBeLessThanOrEqual(1);
      expect(D["voix_gratuites:1"]).toBeUndefined();
      expect(A.etapesAtelier()).toMatchObject({chargement: 390, essai1: 500, essai: 40});
    });
  });

  it("la création écrit ses étapes (attente, chargement, essai k, relecture) dans le fichier que donne le serveur", () => {
    const v = lire("outils/voix_libre.py"), f = entre(v, "def creer(", "def secours_base(");
    expect(f.indexOf("avancer('attente')")).toBeLessThan(f.indexOf("systeme.tour('voix'"));
    expect(f).toContain("avancer('chargement'); charger('design')");
    expect(f).toContain("k[0] += 1; avancer('essai', essai=k[0], essais=essais)");
    expect(f.indexOf("avancer('relecture')")).toBeLessThan(f.indexOf("lire_extrait(compte, vid, phrase, code)"));
    expect(v).toContain("print('Je télécharge le créateur de voix (une seule fois, environ 4,3 Go, gratuit)…', flush=True); avancer('telechargement')");
    expect(S).toContain("env: {...ENV_CLAUDE, CLAP_AVANCEMENT_VOIX: avAtelier(c)}");
    // pour de vrai : les étapes s'enchaînent dans l'historique, une nouvelle création repart de zéro
    const d = fs.mkdtempSync(path.join(os.tmpdir(), "clap-avancer-")), F = path.join(d, "av.json");
    const code = `import sys, os; sys.argv = ['x', '--aide']; sys.path.insert(0, '${path.join(KIT, "outils")}')\nimport importlib.util\n` +
      `src = open('${path.join(KIT, "outils/voix_libre.py")}', encoding='utf-8').read(); i = src.index('def avancer('); j = src.index('def creer(')\n` +
      `import json, time, pathlib; exec(src[i:j])\nos.environ['CLAP_AVANCEMENT_VOIX'] = '${F}'\navancer('attente'); avancer('chargement'); avancer('essai', essai=1, essais=5); avancer('essai', essai=2, essais=5)\nprint(open('${F}').read())`;
    const x = JSON.parse(execFileSync("python3", ["-c", code]).toString());
    expect(x).toMatchObject({etape: "essai", essai: 2, essais: 5});
    expect(x.etapes.map((e: any) => [e[0], e[2]])).toEqual([["attente", null], ["chargement", null], ["essai", 1], ["essai", 2]]);
    const y = JSON.parse(execFileSync("python3", ["-c", code.replace("avancer('chargement'); avancer('essai', essai=1, essais=5); avancer('essai', essai=2, essais=5)", "avancer('attente')")]).toString());
    expect(y.etapes).toHaveLength(1);
    fs.rmSync(d, {recursive: true, force: true});
  });

  it("une voix créée dans l'atelier rejoint la troupe ; une voix prête proche se prend en un clic, réglée au besoin", async () => {
    const d = fs.mkdtempSync(path.join(os.tmpdir(), "clap-troupe-298-"));
    const bloc = entre(S, "const TROUPE_MAX = 8;", "// ——— la musique composée : outils/musique.py");
    const CAT = [{id: "q-copine", nom: "La copine", genre: "femme", description: "complice", pour: "Vie quotidienne"}];
    const etat: any = {troupe: [{id: "q-copine", nom: "La copine", genre: "femme"}], voix_proposees: [{id: "q-ma-voix-1a2b", nom: "Ma voix", description: "Homme, adulte", moteur: "qwen", genre: "homme", extrait: "voix/q-ma-voix-1a2b/extrait.mp3"}]};
    fs.mkdirSync(path.join(d, "voix", "q-ma-voix-1a2b"), {recursive: true});
    fs.writeFileSync(path.join(d, "voix", "q-ma-voix-1a2b", "voix.json"), JSON.stringify({moteur: "qwen", id: "q-ma-voix-1a2b", nom: "Ma voix", genre: "homme"}));
    const routes: any = {}, res: any = {}, appels: string[][] = [];
    const json = (f: string, x: any) => { try { return JSON.parse(fs.readFileSync(f, "utf8")); } catch { return x; } };
    const spawn = (_py: string, args: string[]) => { appels.push(args); const ev: any = {}; const p: any = {stdout: {on() {}}, stderr: {on() {}}, on: (n: string, f: any) => { ev[n] = f; if (n === "close") setTimeout(() => f(0), 1); }}; return p; };
    new Function("routes", "corpsJson", "compteDe", "envoyer", "catalogueVoix", "lire", "rangerCatalogue", "modifier", "path", "dossier", "json", "ecrireJson", "voixGratuite", "D", "spawn", "PY", "VOIX_LIBRE", "RACINE", "ENV_CLAUDE", "EXECUTEES", "journal", bloc)(
      routes, async (r: any) => r.corps, (x: string) => x, (_r: any, code: number, corps: string) => { res.code = code; res.corps = JSON.parse(corps); },
      () => CAT, () => etat, (_c: string, id: string) => { const x = CAT.find((y) => y.id === id)!; return {id, nom: x.nom, description: x.description, extrait: `voix/${id}/extrait.mp3`}; },
      (_c: string, f: any) => f(etat), path, () => d, json, () => {}, () => true, d, spawn, "python3", "voix_libre.py", d, {}, {choisir_voix: () => "choisie"}, () => {});
    await routes["POST /api/troupe"]({corps: {compte: "c", action: "ajouter", voix: "q-ma-voix-1a2b"}}, {});
    expect(res.code).toBe(200);
    expect(etat.troupe[1]).toMatchObject({id: "q-ma-voix-1a2b", nom: "Ma voix", genre: "homme", extrait: "voix/q-ma-voix-1a2b/extrait.mp3"});
    expect(etat.voix_proposees).toEqual([]);
    await routes["POST /api/troupe"]({corps: {compte: "c", action: "ajouter", voix: "q-inconnue"}}, {});
    expect(res.code).toBe(400);
    // la voix proche : déjà dans la troupe → refus ; réglée plus grave → le réglage rapide est lancé
    await routes["POST /api/voix-proche"]({corps: {compte: "c", voix: "q-copine", hauteur: 0.94}}, {});
    expect(res.corps.erreur).toContain("fait déjà partie de ta troupe");
    etat.troupe = [{id: "q-autre", nom: "Autre", genre: "homme"}];
    await routes["POST /api/voix-proche"]({corps: {compte: "c", voix: "q-copine", hauteur: 0.94}}, {});
    expect(res.code).toBe(200);
    expect(etat.troupe.map((x: any) => x.id)).toEqual(["q-autre", "q-copine"]);
    expect(appels.at(-1)).toEqual(["voix_libre.py", "--regler", "c", "--id", "q-copine", "--hauteur", "0.94", "--vite"]);
    expect(res.corps.message).toMatch(/un peu plus grave/);
    await routes["POST /api/voix-proche"]({corps: {compte: "c", voix: "q-copine", hauteur: 1.5}}, {});
    expect(res.code).toBe(400);
    fs.rmSync(d, {recursive: true, force: true});
  });

  it("le réglage rapide monte ou descend l'extrait en quelques secondes, sans relire, et repart toujours de l'extrait d'origine", () => {
    let ok = true; try { execFileSync("python3", ["-c", "import librosa"]); } catch { ok = false; }
    if (!ok) return;
    const k = fs.mkdtempSync(path.join(os.tmpdir(), "clap-vite-"));
    fs.cpSync(path.join(KIT, "outils"), path.join(k, "outils"), {recursive: true, filter: (f) => !/__pycache__|\/cosy\b/.test(f)});
    fs.mkdirSync(path.join(k, "voix-gratuites", "q-copine"), {recursive: true});
    fs.copyFileSync(path.join(KIT, "voix-gratuites", "catalogue.json"), path.join(k, "voix-gratuites", "catalogue.json"));
    const V = path.join(k, "donnees", "comptes", "essai", "voix", "q-copine"); fs.mkdirSync(V, {recursive: true});
    for (const f of ["reference.flac", "reference.txt", "extrait.mp3"]) fs.copyFileSync(path.join(KIT, "voix-gratuites", "q-copine", f), path.join(V, f));
    fs.copyFileSync(path.join(V, "extrait.mp3"), path.join(k, "voix-gratuites", "q-copine", "extrait.mp3"));
    fs.writeFileSync(path.join(V, "voix.json"), JSON.stringify({moteur: "qwen", id: "q-copine", nom: "La copine", catalogue: true, modele: "qwen3"}));
    const regler = (h: string) => JSON.parse(execFileSync("python3", [path.join(k, "outils", "voix_libre.py"), "--regler", "essai", "--id", "q-copine", "--hauteur", h, "--vite"], {timeout: 120000}).toString().trim().split("\n").pop()!);
    const debut = Date.now();
    expect(regler("0.9").reglages).toEqual({hauteur: 0.9});
    expect(Date.now() - debut).toBeLessThan(90000);
    const fiche = JSON.parse(fs.readFileSync(path.join(V, "voix.json"), "utf8"));
    expect(fiche).toMatchObject({reglages: {hauteur: 0.9}, extrait_regle: true});
    const base = fs.readFileSync(path.join(V, "extrait-base.mp3")), orig = fs.readFileSync(path.join(k, "voix-gratuites", "q-copine", "extrait.mp3"));
    expect(base.equals(orig)).toBe(true);
    expect(fs.readFileSync(path.join(V, "extrait.mp3")).equals(orig)).toBe(false);
    regler("1");   // revenue à 1 : l'extrait d'origine, à l'octet près
    expect(fs.readFileSync(path.join(V, "extrait.mp3")).equals(orig)).toBe(true);
    expect(fs.existsSync(path.join(k, "donnees", "voix-occupee.verrou"))).toBe(false);   // jamais pris le tour de la voix
    fs.rmSync(k, {recursive: true, force: true});
  }, 180000);
});

describe("4. le sujet « Affaires criminelles »", () => {
  const CH = new Function(lire("app/choix.js") + "\nreturn {CLAP_SUJETS, CLAP_REGLES_SUJET, CLAP_COMPAT, clapVaAvec, clapChercherSujets, clapFamille};")();
  it("est dans « Histoire et passé », avec ses mots de recherche et sa règle", () => {
    expect(CH.CLAP_SUJETS.find((s: string[]) => s[0] === "crimes")).toEqual(["crimes", "🔍", "Affaires criminelles", "Les grandes affaires : l’enquête, les indices, le procès, les disparitions", "passe"]);
    expect(CH.clapChercherSujets("tueur en série")).toEqual(["crimes"]);
    expect(CH.clapChercherSujets("meurtrier")).toEqual(["crimes"]);
    // 3.17 : ouvert aux grandes affaires, jugées ou non (présomption d’innocence)
    expect(CH.CLAP_REGLES_SUJET.crimes).toMatch(/largement couvertes par la presse sérieuse.*Jugée : « condamné pour… ».*présomption d’innocence.*Jamais de sang, de détail morbide.*jamais un criminel présenté en héros ; jamais le nom d’une victime d’une affaire de moins de 50 ans, sauf s’il est indispensable/);
  });
  it("va avec les styles qui racontent sérieusement, jamais avec ceux qui font rire ou peur", () => {
    for (const st of ["dessin", "reel", "quiz", "histoire_ecran", "vraifaux", "top", "carte", "pov", "presentateur", "fondhypnotique"]) expect(CH.clapVaAvec(st, "crimes"), st).toBe(true);
    for (const st of ["bonhommes", "peur", "emojis", "preferes", "duel", "sms", "etsi", "chiffres", "avantapres", "expression", "astuce"]) expect(CH.clapVaAvec(st, "crimes"), st).toBe(false);
  });
  it("les recettes et les consignes le disent : grandes affaires jugées ou non, rien de morbide, et un sujet libre sur les tueurs en série n'est plus refusé", () => {
    const cat = lire("recettes/categories.md");
    expect(cat).toMatch(/\*\*largement couverte par la presse sérieuse\*\*, jugée ou non/);
    expect(cat).toMatch(/\*\*la présomption d'innocence\*\* \(article 9-1 du Code civil\)/);
    expect(cat).not.toMatch(/\*\*Rien sur une affaire pas encore jugée\*\*/);
    expect(cat).toMatch(/\*\*Jamais de sang, de détail morbide ni de violence décrite\*\*/);
    expect(cat).toMatch(/\*\*Jamais un criminel présenté en héros, en génie ni en modèle\*\*/);
    expect(cat).toMatch(/jamais le nom\s+d'une victime d'une affaire de moins de 50 ans/);
    expect(cat).toMatch(/Un sujet libre qui parle de crimes, de tueurs en\s+série, d'enquêtes ou de procès .* n'est pas interdit\*\*/s);
    expect(cat).toMatch(/sauf\s+« Affaires criminelles » \(`crimes`\), qui a ses règles à elle/);
    expect(C).toMatch(/Il y en a \*\*52, en 7 familles\*\*/);   // 52 depuis 3.29 (politique)
    expect(C).toMatch(/\*\*« Affaires criminelles »\*\* \(`crimes`\)/);
    expect(lire("recettes/styles.md")).toMatch(/^\| `presentateur` \|.*`crimes`/m);   // la table dit quels styles racontent une affaire
  });
  it("la relecture du texte bloque le détail morbide et le criminel en héros, pas le récit sobre de l'enquête", () => {
    const code = "import sys, json; sys.path.insert(0, sys.argv[1]); import ecriture; print(json.dumps([len(ecriture.regles_sujet('crimes', t, {'jugee': True})) for t in json.loads(sys.argv[2])]))";
    const cas = ["Entre 1987 et 1990, il a tué six personnes. Une empreinte sur un ticket de bus a tout changé.",
      "Le corps a été découpé en morceaux.", "On l'appelait le génie du crime.", "C'est le plus grand tueur de l'histoire de France.",
      "Le procès a duré trois semaines, et le jury a délibéré deux jours."];
    expect(JSON.parse(execFileSync("python3", ["-c", code, path.join(KIT, "outils"), JSON.stringify(cas)]).toString())).toEqual([0, 1, 1, 1, 0]);
  });
});
