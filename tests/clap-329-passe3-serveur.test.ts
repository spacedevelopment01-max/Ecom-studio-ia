// Clap 3.29, troisième relecture du serveur (15 décembre 2026) : un relecteur neuf a rejoué les vraies fonctions du serveur sur
// des états fabriqués. Un défaut d'argent (Pilote pouvait payer la voix d'un texte pas fini), trois défauts gênants, quatre mineurs.
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const KIT = path.join(__dirname, "..", "fabrique-videos", "kit");
const lire = (f: string) => fs.readFileSync(path.join(KIT, f), "utf8");
const S = lire("app/serveur.mjs");
const AUTO = lire("app/auto.mjs");
const P: any = new Function(lire("app/plateau.js") + "\nreturn {clapAToi, clapPrix, clapSansVoix, clapDemandesVideo, clapPendante, clapDansPlafond, clapMontee};")();
function entre(t: string, a: string, b: string) {
  const i = t.indexOf(a), j = t.indexOf(b, i + a.length);
  if (i < 0 || j < 0) throw new Error(`repère introuvable : ${i < 0 ? a : b}`);
  return t.slice(i, j);
}
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), "clap-passe3-"));

describe("Clap 3.29 (3e relecture) : jamais un prix, donc jamais une voix, sur une vidéo que Clap écrit encore", () => {
  /** les vraies fonctions du prix, avec un faux outil de voix et de vrais dossiers de vidéos */
  function monter(etats: Record<string, any>, ecrites: string[]) {
    const racine = tmp(), lances: string[] = [];
    for (const k of ecrites) { const [c, v] = k.split("/"); fs.mkdirSync(path.join(racine, c, "videos", v), { recursive: true }); fs.writeFileSync(path.join(racine, c, "videos", v, "texte_joue.txt"), "bonjour"); }
    const f = new Function("lancerVoix", "journal", "modifier", "dossier", "path", "liste", "lire", "idSur", "P", "voixSurDisque", "fs",
      entre(S, "const prixEnCours = new Map();", "// ——— la musique composée") + "\nreturn {prixVoixVideo, prixManquants, ecritureEnRoute, texteADire, ECRITURE_PAS_FINIE, ECRITURE_EN_COURS};");
    const o = f(async (a: string[]) => { lances.push(path.basename(path.dirname(path.dirname(a[0]))) + "/" + path.basename(a[0])); return { code: 0, out: "Texte : 612 caractères. Prix estimé : environ 0.27 €." }; },
      () => {}, (c: string, g: any) => g(etats[c]), (c: string) => path.join(racine, c), path, () => ({ comptes: Object.keys(etats).map((id) => ({ id })) }), (c: string) => etats[c],
      (x: string) => /^[a-z0-9_-]+$/.test(String(x)), P, () => null, fs);
    return { ...o, lances };
  }
  const attendre = () => new Promise((r) => setTimeout(r, 20));

  it("une série en cours d'écriture : la partie 2 (texte déjà sur le disque) et la partie 3 (pas encore) ne reçoivent ni prix ni erreur", async () => {
    const etats = { c: { videos: { p1: { id: "p1", texte: [1] }, p2: { id: "p2", texte: [1] }, p3: { id: "p3", texte: [1] } },
      demandes: [{ id: "d1", type: "nouvelle_video", video: "p1", statut: "en_cours", lancements: 1 }] } };
    const m = monter(etats, ["c/p2"]);
    expect(m.ecritureEnRoute("c")).toBe(true);
    m.prixManquants(); await attendre();
    expect(m.lances).toEqual([]);
    for (const v of Object.values(etats.c.videos) as any[]) { expect(v.prix_voix).toBeUndefined(); expect(v.prix_voix_erreur).toBeUndefined(); }
    // la carte ne devient donc pas « Je paie la voix », et le téléphone n'est pas alerté
    expect(P.clapAToi(etats.c, etats.c.videos.p2, false)).not.toBe("payer");
    expect(P.clapAToi(etats.c, etats.c.videos.p3, false)).not.toBe("prix");
  });
  it("pareil pour une demande coupée puis remise en attente, un message en cours, et une traduction vers cette chaîne", () => {
    const base = () => ({ videos: { a: { id: "a", texte: [1] } }, demandes: [] as any[] });
    const coupee = { c: { ...base(), demandes: [{ type: "nouvelle_video", statut: "en_attente", lancements: 2 }] } };
    expect(monter(coupee, []).ecritureEnRoute("c")).toBe(true);
    const message = { c: { ...base(), demandes: [{ type: "message", statut: "en_cours" }] } };
    expect(monter(message, []).ecritureEnRoute("c")).toBe(true);
    const traduction = { fr: { ...base(), demandes: [{ type: "traduire", video: "a", vers_compte: "en", statut: "en_cours" }] }, en: base(), es: base() };
    const m = monter(traduction, []);
    expect(m.ecritureEnRoute("en")).toBe(true);
    expect(m.ecritureEnRoute("fr")).toBe(true);
    expect(m.ecritureEnRoute("es")).toBe(false);
  });
  it("une demande qui attend sans avoir jamais commencé n'a rien écrit : elle ne retient pas le calcul", async () => {
    const etats = { c: { videos: { a: { id: "a", texte: [1] } }, demandes: [{ type: "nouvelle_video", statut: "en_attente" }, { type: "nouvelle_video", statut: "attente_moteur" }, { type: "nouvelle_video", statut: "faite", lancements: 1 }] } };
    const m = monter(etats, ["c/a"]);
    expect(m.ecritureEnRoute("c")).toBe(false);
    m.prixManquants(); await attendre();
    expect(m.lances).toEqual(["c/a"]);
    expect(etats.c.videos.a).toMatchObject({ prix_voix: 0.27, prix_secours: true });
  });
  it("sans le texte à dire sur le disque, rien n'est calculé et rien n'est écrit (avant : fausse carte « Recalculer le prix » et alerte)", async () => {
    const etats = { c: { videos: { a: { id: "a", texte: [1] } }, demandes: [] } };
    const m = monter(etats, []);
    expect(m.texteADire("c", "a")).toBe(false);
    m.prixManquants(); await attendre();
    expect(m.lances).toEqual([]);
    expect(etats.c.videos.a).toEqual({ id: "a", texte: [1] });
  });
  it("le prix que Claude écrit ensuite efface l'ancienne erreur de calcul", () => {
    const etats = { c: { videos: { a: { id: "a", texte: [1], prix_voix: 0.3, prix_voix_erreur: "x" }, b: { id: "b", texte: [1], prix_voix_erreur: "x" } }, demandes: [{ type: "message", statut: "en_cours" }] } };
    monter(etats, []).prixManquants();
    expect((etats.c.videos.a as any).prix_voix_erreur).toBeUndefined();
    expect(etats.c.videos.b.prix_voix_erreur).toBe("x");
  });
  it("« Recalculer le prix » : refusé avec une phrase claire tant que Clap écrit ou que la vidéo n'est pas finie d'écrire", () => {
    const r = entre(S, "routes['POST /api/prix-voix'] = async (req, res) => {", "routes['POST /api/voix-video']");
    expect(r).toContain("if (ecritureEnRoute(c)) return envoyer(res, 400, JSON.stringify({erreur: ECRITURE_EN_COURS}));");
    expect(r).toContain("if (!texteADire(c, video)) return envoyer(res, 400, JSON.stringify({erreur: ECRITURE_PAS_FINIE}));");
    expect(r.indexOf("texteADire(c, video)")).toBeLessThan(r.indexOf("delete x.prix_voix_erreur"));
    const m = monter({ c: { videos: {}, demandes: [] } }, []);
    expect(m.ECRITURE_PAS_FINIE).toContain("« Dire quelque chose à Clap »");
    expect(lire("app/page.html")).toContain("Dire quelque chose à Clap");
  });
  it("Pilote ne paie jamais tout seul un prix que Clap a dû calculer lui-même, et ne recrée pas sans fin une demande finie sans voix", () => {
    const d = entre(AUTO, "function decisionsPilote() {", "} else if (a === 'publier') {");
    expect(d).toContain("if (v.prix_secours) continue;");
    expect(d.indexOf("if (v.prix_secours) continue;")).toBeLessThan(d.indexOf("const d = modifier(cpt.id"));
    expect(d).toContain("d.source === 'pilote' && d.statut === 'faite' && Date.now() - new Date(d.quand).getTime() < 6 * 3600e3).length >= 2) continue;");
  });
});

describe("Clap 3.29 (3e relecture) : le vrai Pilote, sur des états fabriqués", () => {
  /** decisionsPilote sorti d'auto.mjs et lancé avec de faux alentours */
  function pilote(e: any, o: any = {}) {
    const corps = entre(AUTO, "\tfunction decisionsPilote() {", "\tsetInterval_(() => { try { decisionsPilote(); }");
    const journal: string[] = [];
    const f = new Function("liste", "lire", "P", "controleOk", "voixPayee", "ctx", "moteurPret", "lancerReparation", "json", "path", "dossier", "modifier", "nouvelId", "journal", "executer", corps + "\nreturn decisionsPilote;");
    let n = 0;
    const d = f(() => ({ comptes: [{ id: "c" }] }), () => e, P, () => false, () => !!o.voixPayee, { style3dImpossible: () => false, ordre: { rangJour: () => 3, jourVideo: () => null, peutContinuer: () => o.peutContinuer !== false } }, () => true, () => {}, () => [], path, () => "/x",
      (_c: string, g: any) => g(e), () => "n" + ++n, (...a: any[]) => journal.push(a.join(" ")), () => ({}));
    d();
    return (e.demandes || []).filter((x: any) => x.type === "payer_voix" && x.statut === "en_attente");
  }
  const etat = (v: any, demandes: any[] = []) => ({ pilote: { actif: true, plafond_mois: 20 }, ordre_videos: ["a"], videos: { a: { id: "a", texte: [1], accroches: [{}], ...v } }, demandes });
  it("un prix normal (écrit par Claude à la fin de l'écriture) : Pilote paie, comme avant", () => {
    expect(pilote(etat({ prix_voix: 0.2 }))).toHaveLength(1);
  });
  it("3.37 : une vidéo d'un jour lointain, ou une autre pas finie (app/ordre.mjs) : Pilote ne lance pas sa voix", () => {
    expect(pilote(etat({ prix_voix: 0.2 }), { peutContinuer: false })).toHaveLength(0);
  });
  it("un prix de secours : la carte attend le client", () => {
    expect(pilote(etat({ prix_voix: 0.2, prix_secours: true }))).toHaveLength(0);
  });
  it("une demande de Pilote finie sans voix : une relance, pas trois", () => {
    const q = (m: number) => new Date(Date.now() - m * 60000).toISOString();
    const faite = (m: number) => ({ type: "payer_voix", video: "a", source: "pilote", statut: "faite", quand: q(m) });
    expect(pilote(etat({ prix_voix: 0.2 }, [faite(5)]))).toHaveLength(1);
    expect(pilote(etat({ prix_voix: 0.2 }, [faite(9), faite(5)]))).toHaveLength(0);
    expect(pilote(etat({ prix_voix: 0.2 }, [faite(9 * 60), faite(5)]))).toHaveLength(1);   // après 6 heures, elle a de nouveau sa chance
  });
});

describe("Clap 3.29 (3e relecture) : « Je ne retrouve plus son fichier » ne reste plus collé à la vidéo", () => {
  it("le fichier est revenu : la marque s'efface et le contrôle repart ; une deuxième disparition est de nouveau signalée", () => {
    const racine = tmp(); fs.mkdirSync(path.join(racine, "videos", "a"), { recursive: true });
    const f = path.join(racine, "videos", "a", "video.mp4"); fs.writeFileSync(f, "x");
    const etat: any = { demandes: [], videos: { a: { id: "a", voix: { fichier: "v" }, video: { fichier: "videos/a/video.mp4" }, remontage_auto: new Date().toISOString(),
      controle: { statut: "erreur", fichier_absent: true, resume: "Le fichier de cette vidéo n’est plus sur ton ordinateur." } } } };
    const chef: any = { postes: new Map() }, journal: string[] = [];
    const corps = entre(S, "const FICHIER_ABSENT = ", "function outil(");
    const o = new Function("chef", "liste", "lire", "modifier", "P", "dossier", "path", "fs", "crypto", "journal", "nouvelId", "fichierVideo", "videoOccupee", "bloqueeSurDebut", "Date",
      corps + "\nreturn {aControler, videoSansFichier};")(chef, () => ({ comptes: [{ id: "c" }] }), () => JSON.parse(JSON.stringify(etat)), (_c: string, g: any) => g(etat), P, () => racine, path, fs,
      require("node:crypto"), (...a: any[]) => journal.push(a.join(" ")), () => "n1", (_c: string, v: any) => (fs.existsSync(path.join(racine, v.video.fichier)) ? path.join(racine, v.video.fichier) : null),
      () => false, () => false, Date);
    const k = o.aControler();
    expect(etat.videos.a.controle).toBeUndefined();          // plus de marque : le vrai résultat du contrôle pourra s'afficher
    expect(k?.v?.id).toBe("a");                               // et la vidéo passe au contrôle
    expect(journal.join("\n")).toContain("vidéo dont le fichier est revenu");
    // le fichier disparaît de nouveau : Clap s'en occupe encore (avant : plus rien, pour toujours)
    fs.unlinkSync(f);
    o.aControler(); expect(chef.absentes.has("c/a")).toBe(true);
  });
});

describe("Clap 3.29 (3e relecture) : après « compte à relier », Clap relance une fois ce qui s'était arrêté pour ça", () => {
  const corps = S.slice(S.indexOf("function relancerApresCompte() {"), S.indexOf("\n", S.indexOf("const COMPTE_A_RELIER = ")));
  const faire = (demandes: any[]) => {
    const etat = { demandes }, chef: any = { aRelancer: true };
    const o = new Function("chef", "liste", "lire", "modifier", "P", "journal", "REPRISE", corps + "\nreturn {relancerApresCompte, COMPTE_A_RELIER};")(
      chef, () => ({ comptes: [{ id: "c" }] }), () => etat, (_c: string, g: any) => g(etat), P, () => {}, "Je reprends ce travail");
    return { o, etat, chef };
  };
  it("la demande arrêtée repart, une seule fois ; jamais une dépense, jamais une vieille demande, jamais un doublon", () => {
    const il_y_a = (h: number) => new Date(Date.now() - h * 3600e3).toISOString();
    const { o, etat, chef } = faire([]);
    const R = o.COMPTE_A_RELIER;
    etat.demandes.push(
      { id: "a", type: "nouvelle_video", statut: "erreur", reponse: R, quand: il_y_a(3), deconnexions: 3 },
      { id: "b", type: "payer_voix", prix: 0.4, video: "v1", statut: "erreur", reponse: R, quand: il_y_a(3) },
      { id: "c", type: "payer_voix", prix: 0, video: "v2", statut: "erreur", reponse: R, quand: il_y_a(3) },
      { id: "d", type: "extrait_voix", statut: "erreur", reponse: R, quand: il_y_a(3) },
      { id: "e", type: "monter", video: "v3", statut: "erreur", reponse: R, quand: il_y_a(72) },
      { id: "f", type: "monter", video: "v4", statut: "erreur", reponse: R, quand: il_y_a(3) }, { id: "f2", type: "monter", video: "v4", statut: "en_attente" },
      { id: "g", type: "monter", video: "v5", statut: "erreur", reponse: "autre chose", quand: il_y_a(3) },
      { id: "h", type: "message", statut: "erreur", reponse: R, quand: il_y_a(3), relance_compte: 1 });
    o.relancerApresCompte();
    const st = Object.fromEntries(etat.demandes.map((d: any) => [d.id, d.statut]));
    expect(st).toMatchObject({ a: "en_attente", b: "erreur", c: "en_attente", d: "erreur", e: "erreur", f: "erreur", g: "erreur", h: "erreur" });
    expect(etat.demandes[0]).toMatchObject({ relance_compte: 1, deconnexions: 0, reponse: "Je reprends ce travail" });
    expect(chef.aRelancer).toBe(false);
  });
  it("elle part quand le compte a vraiment travaillé (pas sur un simple « connecté »)", () => {
    const t = entre(S, "async function traiter(", "\nfunction ");
    expect(t).toContain("if ((ctx.conso?.tours || 0) > 0 && !ctx.deconnecte && !ctx.introuvable) { chef.essaiRelier = false; chef.relierPas = 0; if (chef.aRelancer) { try { relancerApresCompte(); }");
  });
});

describe("Clap 3.29 (3e relecture) : les crédits tombés au milieu d'un travail", () => {
  it("la demande repart avec le modèle du forfait ET la mention « déjà commencée » (avant : de zéro, risque d'une deuxième vidéo)", () => {
    const c = entre(S, "function claudeTache(", "p.on('error', (e) => { journal('claude introuvable :'");
    expect(c).toContain("const suite = (ctx.conso?.tours || 0) > 1 && consigne.includes('\\nLa demande : ') && !consigne.includes(DEJA_COMMENCEE) ? consigne.replace('\\nLa demande : ', '\\n' + DEJA_COMMENCEE + '\\nLa demande : ') : consigne;");
    expect(c).toContain("return ok(claudeTache(suite, id, poste, type, cwd).then((c2) => {");
    // la consigne d'une demande porte bien ce repère, et pas celles du contrôleur
    expect(entre(S, "async function traiter(", "\nfunction ")).toMatch(/\$\{lancements > 1 && !d\.reprise_de \? DEJA_COMMENCEE \+ '\\n' : ''\}La demande : \$\{JSON\.stringify\(d\)\}`;/);
    const DEJA = "DEJA", consigne = "consigne\nLa demande : {}";
    const suite = (tours: number, k: string) => (tours > 1 && k.includes("\nLa demande : ") && !k.includes(DEJA) ? k.replace("\nLa demande : ", "\n" + DEJA + "\nLa demande : ") : k);
    expect(suite(12, consigne)).toBe("consigne\nDEJA\nLa demande : {}");
    expect(suite(1, consigne)).toBe(consigne);
    expect(suite(12, "Relis cette vidéo")).toBe("Relis cette vidéo");
    expect(suite(12, suite(12, consigne))).toBe("consigne\nDEJA\nLa demande : {}");
  });
});

describe("Clap 3.29 (3e relecture) : les styles en 3D impossibles sont refusés partout, avec le bon message", () => {
  it("refusés au moment du travail aussi (le programme de Pilote, les demandes que Clap crée lui-même), avant tout appel à Claude", () => {
    const t = entre(S, "async function traiter(", "\nfunction ");
    const i = t.indexOf("const refus3d = "), j = t.indexOf("const ctx = await claudeTache(consigne, d.id, poste, d.type);");
    expect(i).toBeGreaterThan(0); expect(i).toBeLessThan(j);
    expect(t).toContain("d.type === 'nouvelle_video' ? (d.style && style3dImpossible(d.style) ? STYLE_3D_NEUF : null)");
    expect(t).toContain("(d.type === 'payer_voix' || d.type === 'monter') && style3dImpossible(lire(d.compte).videos?.[d.video]?.style) ? style3dVideo(d.compte, d.video) : null;");
    expect(t).toMatch(/if \(refus3d\) \{ modifier\(d\.compte, \(e\) => \{ const y = e\.demandes\.find\(\(z\) => z\.id === d\.id\); if \(y\) \{ y\.statut = 'erreur'; y\.reponse = refus3d; \} \}\);[^\n]*fermer\(\); return; \}/);
  });
  it("« Rien n'est payé » n'est plus dit quand la voix existe déjà", () => {
    const f = (v: any, disque: boolean) => new Function("resultatMoteur", "versionClap", "lire", "voixSurDisque", entre(S, "const STYLES_3D = ", "function etatMoteur()") + "\nreturn {style3dVideo, STYLE_3D_VIDEO, STYLE_3D_VOIX_GARDEE};")(
      () => null, () => "3.29", () => ({ videos: { a: v } }), () => (disque ? "voix.mp3" : null));
    const sans = f({ id: "a" }, false); expect(sans.style3dVideo("c", "a")).toBe(sans.STYLE_3D_VIDEO);
    const avec = f({ id: "a", voix: { fichier: "x" } }, false); expect(avec.style3dVideo("c", "a")).toBe(avec.STYLE_3D_VOIX_GARDEE);
    const disque = f({ id: "a" }, true); expect(disque.style3dVideo("c", "a")).toBe(disque.STYLE_3D_VOIX_GARDEE);
    expect(avec.STYLE_3D_VOIX_GARDEE).toMatch(/Sa voix est gardée : rien ne sera repayé\./);
    expect(avec.STYLE_3D_VOIX_GARDEE).not.toMatch(/Rien n’est payé/);
  });
});

describe("Clap 3.29 (3e relecture) : les textes de publication manquants ne partent plus tous d'un coup", () => {
  it("une seule vidéo à la fois par chaîne, et une vidéo montée il y a plus de 30 jours attend le clic du client", () => {
    const a = entre(S, "function aControler() {", "function outil(");
    expect(a).toContain("if ((lire(cpt.id).demandes || []).some((d) => d.textes === true && P.clapPendante(d))) continue;");
    expect(a).toContain("const vieille = Date.now() - Number(s.video) > 30 * 24 * 3600e3;");
    expect(a).toContain("vv.controle.textes_demandes = s.video; if (vieille) return;");
    // la page offre « Écrire les textes » à toute vidéo validée sans textes : la vieille vidéo garde donc son bouton
    expect(lire("app/page.html")).toContain('data-a="ecrireTextes"');
  });
  it("par exécution : trois vidéos récentes validées sans textes et une vieille, une demande au premier passage, la suivante seulement quand la première est finie", () => {
    const racine = tmp(), etat: any = { demandes: [], videos: {} };
    const sansTextes = require("node:crypto").createHash("sha1").update(JSON.stringify(null)).digest("hex").slice(0, 12);
    for (const id of ["a", "b", "c", "vieille"]) { fs.mkdirSync(path.join(racine, "videos", id), { recursive: true }); const f = path.join(racine, "videos", id, "video.mp4"); fs.writeFileSync(f, "x");
      if (id === "vieille") { const t = new Date(Date.now() - 40 * 24 * 3600e3); fs.utimesSync(f, t, t); }
      const m = String(Math.round(fs.statSync(f).mtimeMs));
      etat.videos[id] = { id, voix: { fichier: "v" }, video: { fichier: `videos/${id}/video.mp4` }, controle: { statut: "ok", sig_video: m, sig_textes: sansTextes } }; }
    const chef: any = { postes: new Map() };
    let n = 0;
    const o = new Function("chef", "liste", "lire", "modifier", "P", "dossier", "path", "fs", "crypto", "journal", "nouvelId", "fichierVideo", "videoOccupee", "bloqueeSurDebut", "Date",
      entre(S, "const FICHIER_ABSENT = ", "function outil(") + "\nreturn {aControler};")(chef, () => ({ comptes: [{ id: "c" }] }), () => JSON.parse(JSON.stringify(etat)), (_c: string, g: any) => g(etat), P, () => racine, path, fs,
      require("node:crypto"), () => {}, () => "n" + ++n, (_c: string, v: any) => path.join(racine, v.video.fichier), () => false, () => false, Date);
    o.aControler();
    const textes = () => etat.demandes.filter((d: any) => d.textes === true);
    expect(textes()).toHaveLength(1);
    o.aControler(); o.aControler();
    expect(textes()).toHaveLength(1);                       // tant qu'elle est en route, aucune autre
    textes()[0].statut = "faite";
    o.aControler();
    expect(textes()).toHaveLength(2);
    textes()[1].statut = "erreur"; o.aControler(); textes()[2].statut = "faite"; o.aControler(); o.aControler();
    expect(textes()).toHaveLength(3);                       // les trois récentes, jamais deux fois la même, jamais la vieille
    expect(new Set(textes().map((d: any) => d.video))).toEqual(new Set(["a", "b", "c"]));
    expect(etat.videos.vieille.controle.textes_demandes).toBeTruthy();   // marquée : son bouton « Écrire les textes » attend le client
  });
});

describe("Clap 3.29 (3e relecture) : « Vérifier mon installation » et la fin de mise à jour ne se marchent plus dessus", () => {
  it("la vérification attend la fin de la mise à jour du démarrage, et celle-ci ne masque plus une réparation en route", () => {
    const v = entre(S, "async function verifierKitDirect(d, poste) {", "const r = await lancerReparation({force: true, essai: true});");
    expect(v).toContain("while (!moteur.demarre && Date.now() - debut < 31 * 60000 && !poste.arrete) await pause(2000);");
    expect(S).toContain("const moteurDemarrage = () => { if (demarre) return; demarre = true; moteur.demarre = true; if (!reparationEnCours) moteur.travail = null; lancerReparation({force: true}); };");
  });
});

describe("Clap 3.29 (3e relecture) : la marque « appel resté sans réponse »", () => {
  const marque = entre(S, "const marquePaiement = ", "\n");
  const faire = (racine: string, disque = false) => {
    const journal: string[] = [];
    const corps = marque + "\n" + entre(S, "function sonDeLaMarqueArrive(m) {", "/** le fichier de la voix à écouter dans la page");
    return { journal, ...new Function("path", "fs", "dossier", "idSur", "voixSurDisque", "journal", corps + "\nreturn {sonDeLaMarqueArrive, extraitSansReponse, paiementSansReponse, EXTRAIT_SANS_REPONSE};")(
      path, fs, () => racine, (x: string) => /^[A-Za-z0-9_-]+$/.test(String(x)), () => (disque ? "voix.mp3" : null), (...a: any[]) => journal.push(a.join(" "))) };
  };
  it("la vidéo : lue comme par l'outil de voix (un morceau bien arrivé n'est pas « sans réponse »), sinon la marque tient", () => {
    const racine = tmp(), dv = path.join(racine, "videos", "a"); fs.mkdirSync(dv, { recursive: true });
    const o = faire(racine);
    expect(o.paiementSansReponse("c", "a")).toBe(false);
    fs.writeFileSync(path.join(dv, "paiement_en_route.json"), JSON.stringify({ fichier: "morceau-ab12.mp3" }));
    expect(o.paiementSansReponse("c", "a")).toBe(true);                       // le son n'est pas arrivé : jamais de reprise toute seule
    fs.writeFileSync(path.join(dv, "morceau-ab12.mp3"), "x".repeat(500));
    expect(o.paiementSansReponse("c", "a")).toBe(true);                       // un fichier trop petit n'est pas un son
    fs.writeFileSync(path.join(dv, "morceau-ab12.mp3"), "x".repeat(5000));
    expect(o.paiementSansReponse("c", "a")).toBe(false);                      // il est arrivé : rien n'est resté sans réponse
    fs.writeFileSync(path.join(dv, "paiement_en_route.json"), "pas du json");
    expect(o.paiementSansReponse("c", "a")).toBe(true);                       // marque illisible : dans le doute, elle tient
    fs.writeFileSync(path.join(dv, "paiement_en_route.json"), JSON.stringify({ fichier: "../../ailleurs.mp3" }));
    fs.writeFileSync(path.join(racine, "ailleurs.mp3"), "x".repeat(5000));
    expect(o.paiementSansReponse("c", "a")).toBe(true);                       // jamais un fichier hors du dossier de la vidéo
  });
  it("l'extrait payant : le premier nouveau clic dit ce qui s'est passé, le suivant (donné en le sachant) retire la marque", () => {
    const racine = tmp(), dv = path.join(racine, "voix", "Abc123"); fs.mkdirSync(dv, { recursive: true });
    const m = path.join(dv, "paiement_en_route.json"), o = faire(racine);
    expect(o.extraitSansReponse("c", "Abc123")).toBeNull();                   // pas de marque : la demande part
    fs.writeFileSync(m, JSON.stringify({ fichier: "extrait.mp3", le: "2026-12-15T10:00:00" }));
    expect(o.extraitSansReponse("c", "Abc123")).toBe(o.EXTRAIT_SANS_REPONSE); // premier clic : refusé, avec l'explication
    expect(fs.existsSync(m)).toBe(true);
    expect(JSON.parse(fs.readFileSync(m, "utf8"))).toMatchObject({ fichier: "extrait.mp3", dit: true });
    expect(o.extraitSansReponse("c", "Abc123")).toBeNull();                   // deuxième clic : nouvel accord, la marque part
    expect(fs.existsSync(m)).toBe(false);
    expect(o.journal.join("\n")).toContain("nouvel accord du client");
    expect(o.EXTRAIT_SANS_REPONSE).toMatch(/resté sans réponse.*0,03 €.*une deuxième fois/);
    // l'extrait est bien arrivé : la marque restée par accident part sans rien demander
    fs.writeFileSync(m, JSON.stringify({ fichier: "extrait.mp3" })); fs.writeFileSync(path.join(dv, "extrait.mp3"), "x".repeat(5000));
    expect(o.extraitSansReponse("c", "Abc123")).toBeNull(); expect(fs.existsSync(m)).toBe(false);
    expect(o.extraitSansReponse("c", "../x")).toBeNull();
  });
  it("la route le demande avant de créer la demande d'extrait", () => {
    const route = entre(S, "async 'POST /api/demande'(req, res) {", "async 'POST /api/journal-page'");
    expect(route).toContain("if (d.type === 'extrait_voix') { const sr = extraitSansReponse(c, d.voix); if (sr) return envoyer(res, 400, JSON.stringify({erreur: sr})); }");
    expect(route.indexOf("extraitSansReponse(c, d.voix)")).toBeGreaterThan(route.indexOf("const pareille = doublon(lire(c), d);"));
  });
});

describe("Clap 3.29 (3e relecture) : une installation de voix « en cours » que ce Clap n'a pas lancée", () => {
  it("est relue une fois par l'outil de la voix, qui sait si son programme vit encore", () => {
    const e = entre(S, "function etatVoixLibre() {", "const ancienne = voixLibreAncienne(f);");
    expect(e).toContain("else if ((f.etat === 'installation' || f.etat === 'essai') && !installVoix && f.pid && arretVoixVu !== 'vivant-' + f.pid) { arretVoixVu = 'vivant-' + f.pid; lireMaterielVoix(); }");
  });
});

describe("Clap 3.29 (retours des relectures d'installation) : le programme Claude est là mais ne répond pas", () => {
  const { EventEmitter } = require("node:events");
  /** un faux programme : « sortie » est ce qu'il écrit, « code » ce qu'il rend */
  const faux = (sortie: string, code: number) => { const p: any = new EventEmitter(); p.stdout = new EventEmitter(); p.stderr = new EventEmitter(); p.stdin = { on() {}, end() {} };
    setTimeout(() => { p.stdout.emit("data", sortie); p.emit("close", code); }, 1); return p; };
  function monter(racine: string, reponses: { statut: [string, number]; version?: number }) {
    const chef: any = {}, lances: string[] = [];
    const o = new Function("lancer", "journal", "tuer", "chef", "claudeManque", "claudePresent", "fs", "path", "RACINE",
      entre(S, "function connecte() {", "\nconst claudeManque = ") + "\nreturn {connecte, claudeRepond, MARQUE_OUTIL};")(
      (_c: string, a: string[]) => { lances.push(a.join(" ")); return a[0] === "--version" ? faux("2.0.0", reponses.version ?? 0) : faux(...reponses.statut); },
      () => {}, () => {}, chef, (code: number) => code === 9009 || code === 127, () => true, fs, path, racine);
    return { ...o, chef, lances };
  }
  it("sans la note de l'installation : un compte déconnecté reste un compte à relier (rien ne change)", async () => {
    const racine = tmp(); fs.mkdirSync(path.join(racine, "systeme"));
    const m = monter(racine, { statut: ['{"loggedIn":false}', 1] });
    expect(await m.connecte()).toBe(false);
    expect(m.chef.claudeAbsent).toBe(false);
    expect(m.lances).toEqual(["auth status --json"]);
  });
  it("avec la note, et un programme qui ne répond pas : Clap le voit comme absent (il le remet lui-même, la page le dit)", async () => {
    const racine = tmp(); fs.mkdirSync(path.join(racine, "systeme")); fs.writeFileSync(path.join(racine, "systeme", "outil-a-reparer"), "");
    const m = monter(racine, { statut: ["", 1], version: 1 });
    expect(await m.connecte()).toBe(false);
    expect(m.chef.claudeAbsent).toBe(true);
    expect(fs.existsSync(m.MARQUE_OUTIL)).toBe(true);
  });
  it("avec une note restée alors que le programme répond : la note part, et c'est bien le compte qui est à relier", async () => {
    const racine = tmp(); fs.mkdirSync(path.join(racine, "systeme")); fs.writeFileSync(path.join(racine, "systeme", "outil-a-reparer"), "");
    const m = monter(racine, { statut: ['{"loggedIn":false}', 1], version: 0 });
    expect(await m.connecte()).toBe(false);
    expect(m.chef.claudeAbsent).toBe(false);
    expect(fs.existsSync(m.MARQUE_OUTIL)).toBe(false);
  });
  it("un compte relié ne lance jamais la question de plus", async () => {
    const racine = tmp(); fs.mkdirSync(path.join(racine, "systeme")); fs.writeFileSync(path.join(racine, "systeme", "outil-a-reparer"), "");
    const m = monter(racine, { statut: ['{"loggedIn":true}', 0] });
    expect(await m.connecte()).toBe(true);
    expect(m.chef.claudeAbsent).toBe(false);
    expect(m.lances).toEqual(["auth status --json"]);
  });
  it("la réparation réussie retire la note, et n'installe jamais le programme en même temps que la mise à niveau des outils", async () => {
    const corps = entre(S, "let reparationClaude = null;", "function enAttente()");
    expect(corps).toContain("if (code === 0) { try { fs.unlinkSync(MARQUE_OUTIL); } catch {} }");
    const racine = tmp(); fs.mkdirSync(path.join(racine, "systeme"));
    const lances: string[] = [];
    const rep = () => new Function("fs", "path", "RACINE", "lancer", "journal", "WIN", "tuer", "MARQUE_OUTIL", corps + "\nreturn reparerClaude;")(
      fs, path, racine, (c: string) => { lances.push(c); return faux("", 0); }, () => {}, false, () => {}, path.join(racine, "systeme", "outil-a-reparer"));
    const trace = path.join(racine, "systeme", "outils-en-cours.txt");
    fs.writeFileSync(trace, "git\r\nclaude\r\n");
    expect(await rep()()).toBe(false); expect(lances).toEqual([]);                 // la mise à niveau le pose : on attend
    const vieux = new Date(Date.now() - 3 * 3600e3); fs.utimesSync(trace, vieux, vieux);
    fs.writeFileSync(path.join(racine, "systeme", "outil-a-reparer"), "");
    expect(await rep()()).toBe(true); expect(lances).toEqual(["npm"]);              // une vieille trace est un reste : on répare
    expect(fs.existsSync(path.join(racine, "systeme", "outil-a-reparer"))).toBe(false);
    fs.writeFileSync(trace, "git\n"); const r2 = rep();
    expect(await r2()).toBe(true);                                                  // la trace ne parle pas de ce programme : on répare
  });
});

describe("Clap 3.29 (retours du correcteur de la page) : ce que la page attendait du serveur", () => {
  const PAGE = lire("app/page.html");
  it("une vidéo validée dont les textes n'ont pas pu s'écrire tout seuls devient une carte « À toi »", () => {
    const base = { id: "a", texte: [1], voix: { fichier: "v" }, video: { fichier: "f" } };
    const e = { demandes: [] as any[] };
    expect(P.clapAToi(e, { ...base, controle: { statut: "ok", textes_demandes: "123" } }, true)).toBe("textes");
    expect(P.clapAToi(e, { ...base, controle: { statut: "ok" } }, true)).toBeNull();                      // Clap va d'abord essayer tout seul
    expect(P.clapAToi(e, { ...base, publication: { titre: "t" }, controle: { statut: "ok", textes_demandes: "123" } }, true)).toBe("publier");
    expect(P.clapAToi({ demandes: [{ video: "a", statut: "en_cours", type: "corriger" }] }, { ...base, controle: { statut: "ok", textes_demandes: "123" } }, true)).toBeNull();
    expect(lire("app/notifier.mjs")).toContain("textes: 'les textes de publication à écrire'");
    expect(PAGE).toContain("if (a === 'moteur' || a === 'prix' || a === 'textes') return {txt: 'À toi', cls: ''};");
    expect(PAGE).toContain("if (a === 'textes') return 'Il manque ses textes de publication : ouvre-la pour les faire écrire';");
    // Pilote n'agit toujours que sur « payer » et « publier »
    const d = entre(AUTO, "function decisionsPilote() {", "setInterval_(() => { try { decisionsPilote(); }");
    expect(d.match(/a === '[a-z]+'/g)).toEqual(["a === 'payer'", "a === 'publier'"]);
  });
  it("« Retirer » une prise que Clap n'a pas pu tourner : Clap le retient (plus seulement ce navigateur), sans la rendre à Pilote", () => {
    const r = entre(S, "async 'POST /api/annuler'(req, res) {", "async 'POST /api/compte'");
    const etat = { demandes: [
      { id: "a", type: "nouvelle_video", statut: "erreur", reponse: "refusée" },
      { id: "b", type: "nouvelle_video", statut: "erreur", video: "v1" },
      { id: "c", type: "payer_voix", statut: "erreur", video: "v1" },
      { id: "d", type: "nouvelle_video", statut: "en_attente" }] as any[] };
    const faire = async (id: string) => new Function("corpsJson", "modifier", "compteDe", "envoyer", "annulerSuitesOrphelines", `return ({${r}})['POST /api/annuler'];`)(
      async () => ({ id, compte: "c" }), (_c: string, g: any) => g(etat), (x: string) => x, () => {},
      new Function(entre(S, "function annulerSuitesOrphelines(e) {", "/** ce qu'une demande occupe") + "\nreturn annulerSuitesOrphelines;")())({}, {});
    return (async () => {
      for (const id of ["a", "b", "c", "d"]) await faire(id);
      expect(etat.demandes[0]).toMatchObject({ statut: "erreur", retiree: true, reponse: "refusée" });   // toujours « en erreur » : la case du programme reste « lancée »
      expect(etat.demandes[1].retiree).toBeUndefined();     // rattachée à une vidéo : sa carte a ses propres boutons
      expect(etat.demandes[2].retiree).toBeUndefined();
      expect(etat.demandes[3].statut).toBe("annulee");      // l'annulation d'avant ne change pas
      expect(lire("outils/pilote.py")).toContain("d.get('statut') != 'annulee'");
      expect(PAGE).toContain("d.statut === 'erreur' && !d.retiree && !R.has(d.id)");
      expect(PAGE).toContain("Promise.resolve(poster('/api/annuler', {id: b.dataset.id, compte: E.compte})).catch(() => {});");
    })();
  });
  it("une vidéo dont l'écriture s'est arrêtée avant la fin : la salle le dit et offre « Finir l'écriture » (avant : « Je calcule le prix » pour toujours)", () => {
    const etat = entre(S, "let ecrit = null;", "if (v.voix?.fichier || v.voix_disque) v.voix_lecture");
    expect(etat).toContain("&& !P.clapDemandesVideo(e, v.id).length && !texteADire(c, v.id) && !(ecrit ??= ecritureEnRoute(c))) v.ecriture_a_finir = true;");
    expect(etat).toMatch(/else if \(idSur\(v\.id\) && \(v\.texte \|\| \[\]\)\.length && !v\.voix && !v\.voix_disque && !v\.video && !v\.publiee && !v\.arretee && v\.prix_voix == null && !v\.prix_voix_erreur && !P\.clapSansVoix\(v\)/);
    expect(PAGE).toContain("else if (libre && !enErreur && v.ecriture_a_finir) {");
    expect(PAGE).toContain('data-a="finirEcriture"');
    expect(PAGE).toMatch(/finirEcriture: async \(b\) => \{[^\n]*\n\t\tconst j = await demander\('message', \{video: v\.id, message: 'Cette vidéo n’a pas fini d’être écrite/);
    expect(PAGE).toContain("if (libre && !enErreur && prixAttendu(v) && !v.ecriture_a_finir) {");
  });
});

describe("Clap 3.29 (3e relecture) : le journal ne grossit pas sans fin", () => {
  it("un etat.json abîmé n'écrit qu'une ligne au journal, pas une à chaque lecture", () => {
    const racine = tmp(), lignes: string[] = [];
    fs.mkdirSync(path.join(racine, "c1"), { recursive: true });
    fs.writeFileSync(path.join(racine, "c1", "etat.json"), "{abîmé");
    fs.writeFileSync(path.join(racine, "c1", "etat.json.bak"), JSON.stringify({ videos: [{ id: "v1" }] }));
    const f = new Function("fs", "path", "dossier", "lireTexte", "journal", "VIDE", "SOMMEIL", "Atomics",
      entre(S, "const secoursDit = new Map();", "const lire = (c) => lireEtat(c);") + "\nreturn lireEtat;");
    const lireEtat = f(fs, path, (c: string) => path.join(racine, c), (p: string) => fs.readFileSync(p, "utf8"), (...m: string[]) => lignes.push(m.join(" ")),
      { videos: [] }, null, { wait: () => {} });
    for (let i = 0; i < 50; i++) expect(lireEtat("c1").videos[0].id).toBe("v1");
    expect(lignes).toHaveLength(1);
    expect(lignes[0]).toContain("copie de secours reprise");
  });
  it("au démarrage, un journal de plus de 4 Mo ne garde que sa fin, coupée sur une ligne entière", () => {
    const m = S.match(/\ntry \{ if \(fs\.statSync\(JOURNAL\)\.size > 4e6\) \{[^\n]+\n/);
    expect(m).not.toBeNull();
    expect(S.indexOf(m![0])).toBeLessThan(S.indexOf("let pret = false;"));
    const racine = tmp(), JOURNAL = path.join(racine, "chef.log");
    const ligne = (i: number) => `[2026-12-15T10:00:00.000Z] ligne numéro ${i} avec des accents é à ç\n`;
    let t = ""; for (let i = 0; t.length < 5e6; i++) t += ligne(i);
    fs.writeFileSync(JOURNAL, t);
    new Function("fs", "JOURNAL", m![0])(fs, JOURNAL);
    const apres = fs.readFileSync(JOURNAL, "utf8");
    expect(apres.length).toBeLessThan(1.1e6);
    expect(apres.length).toBeGreaterThan(0.8e6);
    expect(apres.startsWith("[2026-12-15T10:00:00.000Z] ligne numéro ")).toBe(true);
    expect(t.endsWith(apres)).toBe(true);
    // un petit journal n'est pas touché
    fs.writeFileSync(JOURNAL, ligne(1));
    new Function("fs", "JOURNAL", m![0])(fs, JOURNAL);
    expect(fs.readFileSync(JOURNAL, "utf8")).toBe(ligne(1));
  });
});

describe("Clap 3.29 (3e relecture de la page) : ce que le serveur répond aux boutons de la salle", () => {
  /** la vraie route « POST /api/controle », avec un état fabriqué */
  function route(etat: any, signature: (c: string, v: any) => any = () => ({ video: 1765000000000, textes: "t" })) {
    const corps = entre(S, "async 'POST /api/controle'(req, res) {", "\t// ——— le programme à la main");
    const f = new Function("corpsJson", "compteDe", "envoyer", "arreterControle", "modifier", "P", "signature", "TEXTES_MANQUANTS", "nouvelId", "journal", "FICHIER_VIDEO_PERDU", "FICHIER_ABSENT",
      `return ({ ${corps} });`);
    const rep: { code: number; corps: any }[] = [], lignes: string[] = []; let n = 0;
    const o = f(async (r: any) => r, (c: string) => c || "c", (_res: any, code: number, t: string) => { rep.push({ code, corps: JSON.parse(t) }); }, () => false,
      (_c: string, g: any) => g(etat), P, signature, "TEXTES", () => "n" + (++n), (...a: any[]) => { lignes.push(a.join(" ")); },
      S.match(/const FICHIER_VIDEO_PERDU = '([^']+)';/)![1], S.match(/const FICHIER_ABSENT = '([^']+)';/)![1]);
    return { appeler: async (d: any) => { await o["POST /api/controle"]({ compte: "c", ...d }, {}); return rep.at(-1)!; }, lignes };
  }
  const validee = (plus: any = {}) => ({ id: "v", video: { fichier: "videos/v/video.mp4" }, controle: { statut: "ok", valide: true, sig_video: 1765000000000, textes_demandes: 1765000000000 }, ...plus });

  it("« Écrire les textes » crée la demande lui-même, même pour une vidéo montée il y a plus de 30 jours (avant : le bouton ne faisait rien, pour toujours, en répondant « réussi »)", async () => {
    const vieux = Date.now() - 90 * 24 * 3600e3;
    const etat: any = { videos: { v: validee({ controle: { statut: "acceptee", sig_video: vieux, textes_demandes: vieux } }) }, demandes: [] };
    const r = route(etat, () => ({ video: vieux, textes: "t" }));
    expect(await r.appeler({ video: "v", action: "textes" })).toEqual({ code: 200, corps: { ok: true, deja: false } });
    expect(etat.demandes).toHaveLength(1);
    expect(etat.demandes[0]).toMatchObject({ type: "corriger", video: "v", textes: true, source: "controleur", message: "TEXTES", statut: "en_attente", compte: "c", id: "n1" });
    expect(etat.videos.v.controle.textes_demandes).toBe(vieux);   // le contrôleur ne la redemande pas en double
    expect(r.lignes.join("\n")).toContain("textes de publication demandés par le client");
  });
  it("un deuxième clic ne crée pas une deuxième demande : « déjà en route »", async () => {
    const etat: any = { videos: { v: validee() }, demandes: [] };
    const r = route(etat);
    await r.appeler({ video: "v", action: "textes" });
    expect(await r.appeler({ video: "v", action: "textes" })).toEqual({ code: 200, corps: { ok: true, deja: true } });
    expect(etat.demandes).toHaveLength(1);
  });
  it("un autre travail en route sur la vidéo, ou des textes déjà là : un refus avec sa phrase, jamais « réussi »", async () => {
    const occupee: any = { videos: { v: validee() }, demandes: [{ id: "d", type: "monter", video: "v", statut: "en_cours" }] };
    expect(await route(occupee).appeler({ video: "v", action: "textes" })).toEqual({ code: 400, corps: { erreur: "Clap travaille déjà sur cette vidéo : attends qu’il ait fini, puis redemande ses textes." } });
    expect(occupee.demandes).toHaveLength(1);
    const prete: any = { videos: { v: validee({ publication: { titre: "t" } }) }, demandes: [] };
    expect(await route(prete).appeler({ video: "v", action: "textes" })).toEqual({ code: 400, corps: { erreur: "Cette vidéo a déjà ses textes de publication." } });
    expect(prete.demandes).toEqual([]);
  });
  it("une demande de textes finie (ou en erreur) n'empêche pas de les redemander", async () => {
    const etat: any = { videos: { v: validee() }, demandes: [{ id: "d", type: "corriger", video: "v", textes: true, statut: "erreur" }] };
    expect((await route(etat).appeler({ video: "v", action: "textes" })).corps).toEqual({ ok: true, deja: false });
    expect(etat.demandes).toHaveLength(2);
  });
  it("« Elle me va comme ça » sur une vidéo dont le fichier manque : le refus dit pourquoi, et la carte offre tout de suite « Reprendre le montage » (avant : « Ça n'a pas marché. »)", async () => {
    const etat: any = { videos: { v: validee({ controle: undefined, texte: [1], voix: { fichier: "videos/v/voix.mp3" } }) }, demandes: [] };
    const r = await route(etat, () => null).appeler({ video: "v", action: "accepter" });
    expect(r.code).toBe(400);
    expect(r.corps.erreur).toBe("Je ne retrouve plus le fichier de cette vidéo : je ne peux pas la valider telle quelle. Clique « Reprendre le montage » : je la remonte, sans rien repayer.");
    expect(etat.videos.v.controle).toMatchObject({ statut: "erreur", fichier_absent: true });
    // un travail déjà en route sur la vidéo : on ne la marque pas
    const occupee: any = { videos: { v: validee({ controle: undefined, texte: [1], voix: { fichier: "videos/v/voix.mp3" } }) }, demandes: [{ id: "d", type: "monter", video: "v", statut: "en_cours" }] };
    await route(occupee, () => null).appeler({ video: "v", action: "accepter" });
    expect(occupee.videos.v.controle).toBeUndefined();
    delete etat.videos.v.controle;
    expect((await route(etat).appeler({ video: "absente", action: "accepter" })).corps.erreur).toBe("Je ne retrouve pas cette vidéo. Recharge la page.");
    // et quand le fichier est là, l'acceptation passe comme avant
    expect(await route(etat).appeler({ video: "v", action: "accepter" })).toEqual({ code: 200, corps: {} });
    expect(etat.videos.v.controle).toMatchObject({ statut: "acceptee", sig_video: 1765000000000, sig_textes: "t" });
  });

  /** le vrai garde-fou de « POST /api/demande » sur un montage demandé trop tôt */
  function montage(v: any, d: any, surDisque = false) {
    const garde = entre(S, "\t\tif (d.type === 'monter' && d.sans_voix !== true) {", "\t\t// 3.29 : une voix payante sans clé ElevenLabs");
    const f = new Function("d", "lire", "c", "P", "voixSurDisque", "envoyer", "res", "PAS_ENCORE_DE_VOIX", garde + "\nreturn null;");
    return f({ video: "v", ...d }, () => ({ videos: { v } }), "c", P, () => surDisque, (_r: any, code: number, t: string) => ({ code, ...JSON.parse(t) }), {}, S.match(/const PAS_ENCORE_DE_VOIX = '([^']+)';/)![1]);
  }
  it("un montage demandé pour une vidéo à voix qui n'a pas encore sa voix est refusé avec sa phrase (avant : le travail partait et revenait au même point)", () => {
    const refus = { code: 400, erreur: "Cette vidéo n’a pas encore sa voix : le montage se lance tout seul dès qu’elle est faite." };
    expect(montage({ id: "v", style: "dessin", texte: [1] }, { type: "monter" })).toEqual(refus);
    expect(montage({ id: "v", style: "dessin", texte: [1], prix_voix: 0.3 }, { type: "monter" })).toEqual(refus);
  });
  it("« Plutôt à lire », une vidéo sans voix, une voix faite (dans l'état ou sur le disque), une vidéo déjà montée : le montage passe comme avant", () => {
    expect(montage({ id: "v", style: "dessin", texte: [1] }, { type: "monter", sans_voix: true })).toBeNull();
    expect(montage({ id: "v", style: "quiz", sans_voix: true, texte: [1] }, { type: "monter" })).toBeNull();
    expect(montage({ id: "v", style: "pixels", texte: [1] }, { type: "monter" })).toBeNull();
    expect(montage({ id: "v", style: "dessin", texte: [1], voix: { fichier: "videos/v/voix.mp3" } }, { type: "monter" })).toBeNull();
    expect(montage({ id: "v", style: "dessin", texte: [1] }, { type: "monter" }, true)).toBeNull();
    expect(montage({ id: "v", style: "dessin", texte: [1], video: { fichier: "videos/v/video.mp4" } }, { type: "monter" })).toBeNull();
    expect(montage({ id: "v", style: "dessin", texte: [1] }, { type: "payer_voix" })).toBeNull();
  });
});

describe("Clap 3.29 (retour du correcteur des outils) : « Le son » dit quand l'effet sur la voix n'a pas pu être posé", () => {
  it("l'outil de montage finit par cette ligne, et le serveur l'écrit sur la vidéo au lieu de « c'est fait » tout court", () => {
    const rendu = lire("outils/rendu.py");
    expect(rendu).toContain("Effet sur la voix impossible");
    expect(S).toContain("if (!k && s.includes('Effet sur la voix impossible')) { journal('son réglé : effet sur la voix impossible', c, id); modifier(c, (e) => { if (e.videos?.[id]) e.videos[id].musique_erreur = EFFET_VOIX_IMPOSSIBLE; }); }");
    // (quatrième relecture) « Une autre musique » remonte aussi la vidéo : même signal, même phrase
    expect(S).toContain("if (!k && s.includes('Effet sur la voix impossible')) { journal('autre musique : effet sur la voix impossible', c, id); modifier(c, (e) => { if (e.videos?.[id]) e.videos[id].musique_erreur = EFFET_VOIX_IMPOSSIBLE; }); }");
    const phrase = S.match(/const EFFET_VOIX_IMPOSSIBLE = '([^']+)';/)![1];
    expect(phrase).toBe("La vidéo est remontée, mais l’effet sur la voix n’a pas pu être posé : la mémoire de ton ordinateur manque sans doute. Ferme les autres programmes, puis règle le son de nouveau.");
    // ce champ est celui que « Le son » montre déjà au client (comme pour un remontage raté)
    expect(S).toContain("if (v.musique_erreur) x.erreur = v.musique_erreur;");
  });
});

describe("Clap 3.29 (4e relecture) : la page sait quand Clap écrit encore sur la chaîne", () => {
  it("l'état envoyé à la page porte ecriture_en_route, calculé comme le refus de « Calculer le prix »", () => {
    expect(S).toContain("e.ecriture_en_route = ecritureEnRoute(c);");
    expect(S).toContain("if (ecritureEnRoute(c)) return envoyer(res, 400, JSON.stringify({erreur: ECRITURE_EN_COURS}));");
  });
});
