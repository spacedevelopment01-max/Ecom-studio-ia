// Clap 3.29, deuxième relecture de la page (15 décembre 2026) : les parcours du client rejoués écran par écran ont trouvé des
// écrans sans issue (« Tu n'as rien à faire » pour toujours) et des messages faux. Ici, le côté serveur et outils de chaque
// correction ; le côté page est dans le même fichier, plus bas.
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";

const KIT = path.join(__dirname, "..", "fabrique-videos", "kit");
const lire = (f: string) => fs.readFileSync(path.join(KIT, f), "utf8");
const S = lire("app/serveur.mjs");
const PLATEAU = lire("app/plateau.js");
const P: any = new Function(PLATEAU + "\nreturn {clapAToi, clapPrix, clapSansVoix, clapDemandesVideo, clapPendante, clapDansPlafond};")();
function entre(t: string, a: string, b: string) {
  const i = t.indexOf(a), j = t.indexOf(b, i + a.length);
  if (i < 0 || j < 0) throw new Error(`repère introuvable : ${i < 0 ? a : b}`);
  return t.slice(i, j);
}
const py = (code: string) =>
  spawnSync("python3", ["-c", `import sys, json; sys.dont_write_bytecode = True; sys.path.insert(0, ${JSON.stringify(path.join(KIT, "outils"))})\n${code}`],
    { encoding: "utf8", cwd: KIT, env: { ...process.env, CLAP_SERVEUR_PID: "", CLAP_SANS_MODAL: "1" }, timeout: 120000 });
const dernier = (r: ReturnType<typeof py>) => { if (r.status !== 0) throw new Error(r.stderr || r.stdout); return JSON.parse(r.stdout.trim().split("\n").pop() as string); };
const route = entre(S, "async 'POST /api/demande'(req, res) {", "async 'POST /api/journal-page'");

describe("Clap 3.29 : une vidéo écrite sans prix n'attend plus pour toujours", () => {
  /** le calcul du prix, avec un faux outils/voix.py : « sorties » dit ce qu'il répond à chaque lancement */
  function monter(etat: any, sorties: (string | Error)[]) {
    const lances: string[] = [], journal: string[] = [], attentes: ((x: any) => void)[] = [];
    const f = new Function("lancerVoix", "journal", "modifier", "dossier", "path", "liste", "lire", "idSur", "P", "voixSurDisque", "fs",
      entre(S, "const prixEnCours = new Map();", "// ——— la musique composée") + "\nreturn {prixVoixVideo, prixManquants, prixEnCours, PRIX_PAS_CALCULE};");
    const o = f(
      (a: string[], _p: any, limite: number) => { lances.push(path.basename(a[0]) + ":" + limite); const s = sorties.shift();
        if (s instanceof Error) throw s;
        return new Promise((ok) => { if (s === "ATTENDS") attentes.push(ok); else ok({ code: 0, out: s ?? "" }); }); },
      (...a: any[]) => journal.push(a.join(" ")), (_c: string, g: any) => g(etat), () => "/chaine", path, () => ({ comptes: [{ id: "c" }] }), () => etat,
      (x: string) => /^[a-z0-9_-]+$/.test(String(x)), P, (_c: string, id: string) => (etat.videos[id]?.disque ? "voix.mp3" : null),
      // le texte à dire est sur le disque, sauf pour une vidéo marquée « pas_ecrite »
      { existsSync: (f: string) => path.basename(f) === "texte_joue.txt" && !etat.videos[path.basename(path.dirname(f))]?.pas_ecrite });
    return { ...o, lances, journal, attentes };
  }
  const OK = "Texte : 612 caractères. Prix estimé : environ 0.18 €. Voix x, modèle y.";

  it("un calcul qui réussit écrit le prix et efface l'ancienne erreur ; deux minutes au plus", async () => {
    const etat: any = { videos: { a: { id: "a", texte: [1], prix_voix_erreur: "avant" } }, demandes: [] };
    const m = monter(etat, [OK]);
    expect(await m.prixVoixVideo("c", "a")).toBe(true);
    expect(etat.videos.a).toMatchObject({ prix_voix: 0.18, caracteres: 612 });
    expect(etat.videos.a.prix_voix_erreur).toBeUndefined();
    expect(m.lances).toEqual(["a:120000"]);
    expect(m.prixEnCours.size).toBe(0);
  });
  it("un calcul qui échoue s'écrit dans la vidéo (avant : seulement dans le journal, et la salle disait « Tu n'as rien à faire »)", async () => {
    for (const sortie of ["Traceback (most recent call last):\nFileNotFoundError: texte_joue.txt", new Error("spawn python ENOENT")]) {
      const etat: any = { videos: { a: { id: "a", texte: [1] } }, demandes: [] };
      const m = monter(etat, [sortie]);
      expect(await m.prixVoixVideo("c", "a")).toBe(false);
      expect(etat.videos.a.prix_voix).toBeUndefined();
      expect(etat.videos.a.prix_voix_erreur).toBe(m.PRIX_PAS_CALCULE);
      expect(m.journal.join("\n")).toContain("prix de la voix pas recalculé");
      expect(m.prixEnCours.size).toBe(0);   // jamais « en cours » pour toujours
    }
    expect(monter({ videos: {} }, []).PRIX_PAS_CALCULE).toMatch(/^Je n’ai pas réussi à calculer le prix/);
  });
  it("la voix changée pendant le calcul : il est refait à la fin, et c'est le dernier prix qui reste", async () => {
    const etat: any = { videos: { a: { id: "a", texte: [1] } }, demandes: [] };
    const m = monter(etat, ["ATTENDS", "Texte : 700 caractères. Prix estimé : environ 0.21 €."]);
    const un = m.prixVoixVideo("c", "a");
    await Promise.resolve();
    expect(await m.prixVoixVideo("c", "a")).toBeNull();   // pas deux calculs à la fois sur la même vidéo
    m.attentes[0]({ code: 0, out: OK });
    expect(await un).toBe(true);
    expect(m.lances).toHaveLength(2);
    expect(etat.videos.a.prix_voix).toBe(0.21);
  });
  it("une voix déjà faite n'est pas touchée", async () => {
    const etat: any = { videos: { a: { id: "a", texte: [1], voix: { fichier: "x" }, prix_voix: 0.4 } }, demandes: [] };
    await monter(etat, [OK]).prixVoixVideo("c", "a");
    expect(etat.videos.a.prix_voix).toBe(0.4);
  });
  it("Clap calcule tout seul le prix qui manque, une fois : jamais sur une vidéo en travail, sans voix, déjà lue ou déjà en erreur", async () => {
    const etat: any = { videos: {
      manque: { id: "manque", texte: [1] },
      erreur: { id: "erreur", texte: [1], prix_voix_erreur: "x" },
      prixla: { id: "prixla", texte: [1], prix_voix: 0 },
      idee: { id: "idee" },
      muette: { id: "muette", texte: [1], style: "decoupe" },
      lue: { id: "lue", texte: [1], voix: { fichier: "v" } },
      disque: { id: "disque", texte: [1], disque: true },
      occupee: { id: "occupee", texte: [1] },
      arretee: { id: "arretee", texte: [1], arretee: true } },
      demandes: [{ type: "corriger", video: "occupee", statut: "en_cours" }] };
    const m = monter(etat, [OK]);
    m.prixManquants();
    await new Promise((r) => setTimeout(r, 10));
    expect(m.lances).toEqual(["manque:120000"]);
    expect(etat.videos.manque.prix_voix).toBe(0.18);
    expect(S).toMatch(/setInterval\(\(\) => \{ try \{ prixManquants\(\); \}/);
  });
  it("la carte : « payer » seulement avec un prix (Pilote ne paie jamais une voix au prix inconnu), « prix » quand le calcul a échoué", () => {
    const e = { demandes: [] };
    expect(P.clapAToi(e, { id: "a", texte: [1], prix_voix: 0.2 }, false)).toBe("payer");
    expect(P.clapAToi(e, { id: "a", texte: [1], prix_voix: 0 }, false)).toBe("payer");
    expect(P.clapAToi(e, { id: "a", texte: [1] }, false)).toBeNull();   // le calcul arrive : rien à faire
    expect(P.clapAToi(e, { id: "a", texte: [1], prix_voix_erreur: "non" }, false)).toBe("prix");
    expect(P.clapAToi(e, { id: "a", texte: [1], prix_voix_erreur: "non", style: "decoupe" }, false)).toBeNull();
    expect(P.clapAToi({ demandes: [{ video: "a", statut: "en_cours" }] }, { id: "a", texte: [1], prix_voix_erreur: "non" }, false)).toBeNull();
    // Pilote : seulement « payer »
    expect(lire("app/auto.mjs")).toContain("P.clapAToi(x, vv, controleOk(cpt.id, vv)) !== 'payer'");
    // l'alerte du téléphone a un mot pour chaque carte « À toi » (avant : « undefined » pour le moteur à réparer)
    const quoi = new Function("return " + lire("app/notifier.mjs").match(/const QUOI_ = (\{[^}]+\});/)![1])();
    for (const a of ["payer", "publier", "revoir", "moteur", "prix"]) expect(typeof quoi[a]).toBe("string");
  });
  it("« Recalculer le prix » a sa route, la page sait quand un calcul tourne, et une voix changée efface l'ancienne erreur", () => {
    const r = entre(S, "routes['POST /api/prix-voix'] = async (req, res) => {", "routes['POST /api/voix-video']");
    expect(r).toContain("delete x.prix_voix_erreur;");
    expect(r).toContain("const ok = await prixVoixVideo(c, video, true);");
    expect(r).toContain("if (v.voix || P.clapSansVoix(v) || !(v.texte || []).length) return envoyer(res, 400,");
    expect(S).toContain("if (prixEnCours.has(`${c}/${v.id}`)) v.prix_calcul = true;");
    expect(S.match(/delete v\.prix_voix_erreur/g)!.length).toBeGreaterThanOrEqual(3);
  });
});

describe("Clap 3.29 : une voix payante sans clé ElevenLabs est refusée avant de partir", () => {
  it("le refus vient du prix de la vidéo (pas de celui que la page envoie), avant toute création de demande", () => {
    expect(route).toContain("if (d.type === 'payer_voix' && !fs.existsSync(path.join(D, 'cle-elevenlabs.txt')) && !process.env.ELEVENLABS_API_KEY) {");
    expect(route).toContain("if (v0 && P.clapPrix(v0) > 0 && !voixSurDisque(c, d.video)) return envoyer(res, 400, JSON.stringify({erreur: 'Colle d’abord ta clé ElevenLabs : Coulisses › Argent et clés.'}));");
    expect(route.indexOf("P.clapPrix(v0) > 0")).toBeLessThan(route.indexOf("e.demandes.push(x)"));
    expect(P.clapPrix({ prix_voix: 0 })).toBe(0);   // une voix gratuite n'est jamais refusée pour ça
  });
});

describe("Clap 3.29 : une vidéo validée sans textes de publication n'est plus une impasse", () => {
  it("le contrôle automatique relève les textes manquants, et marque tout problème de textes", () => {
    const r = dernier(py(`import verifier as V
P = []; V.verifier_textes({'duree': 'courte', 'video': {'fichier': 'videos/a/video.mp4'}}, P)   # une vidéo montée (relecture 3 : avant « video », ce n'est qu'un rappel)
Q = []; V.verifier_textes({'duree': 'courte', 'publication': {'titre': 'x' * 130, 'description': 'd'}}, Q)
R = []; V.verifier_textes({'duree': 'courte', 'publication': {'titre': 'Un titre', 'description': 'd', 'tiktok': 't', 'commentaire': 'c'}}, R)
print(json.dumps({'P': P, 'Q': Q, 'R': R}))`));
    expect(r.P).toHaveLength(1);
    expect(r.P[0]).toMatchObject({ gravite: "a_corriger", textes: true });
    expect(r.P[0].quoi).toMatch(/^les textes de publication manquent/);
    expect(r.Q.length).toBeGreaterThan(0);
    expect(r.Q.every((p: any) => p.textes === true)).toBe(true);
    expect(r.R).toEqual([]);
    // le contrôle partiel (seuls les textes ont changé) garde ce problème
    expect(/publication|titre|hashtag/.test(r.P[0].quoi)).toBe(true);
  });
  it("des problèmes de textes seulement : la correction ne refait ni le rendu ni la voix", () => {
    expect(S).toContain("+ (aCorriger.every((p) => p.source === 'auto' && p.textes === true)");
    expect(S).toContain("Ces problèmes ne touchent que les textes de publication : corrige-les dans « publication » (outils/etat.py), sans refaire le rendu ni la voix");
  });
  it("une vidéo déjà validée (ou acceptée) sans textes : Clap les fait écrire, une fois par montage, puis le bouton « Écrire les textes » les redemande", () => {
    const a = entre(S, "function aControler()", "function outil(");
    expect(a).toContain("if (k && (k.statut === 'ok' || k.statut === 'acceptee') && !v.publication && k.sig_video === s.video && k.textes_demandes !== s.video) {");
    expect(a).toContain("x.demandes.push({type: 'corriger', video: v.id, message: TEXTES_MANQUANTS, source: 'controleur', textes: true,");
    expect(a).toContain("x.demandes.some((d) => d.video === v.id && P.clapPendante(d))");   // jamais deux demandes à la fois sur la vidéo
    expect(a.indexOf("k.textes_demandes !== s.video")).toBeLessThan(a.indexOf("k.statut !== 'a_refaire' && k.sig_video"));   // avant le « rien n'a changé, on attend »
    expect(S).toMatch(/const TEXTES_MANQUANTS = '[^']*Ne touche pas à la vidéo : pas de nouveau rendu, pas de nouvelle voix, rien à payer\.';/);
    const c = entre(S, "async 'POST /api/controle'(req, res) {", "async 'POST /api/programme/retirer'");
    expect(c).toContain("if (action === 'textes') {");
    // (troisième relecture) le clic crée lui-même la demande : rejoué dans tests/clap-329-passe3-serveur.test.ts
    expect(c).toContain("e.demandes.push({type: 'corriger', video, message: TEXTES_MANQUANTS, source: 'controleur', textes: true,");
    expect(c).not.toContain("delete v.controle.textes_demandes;");
  });
});

describe("Clap 3.29 : un outil de Clap en panne pendant le contrôle n'envoie plus la vidéo en correction", () => {
  const ctl = entre(S, "async function controler({c, v, s, partiel}, poste) {", "\nfunction placeDe(d) {");
  it("les deux pannes écrites par outils/verifier.py sont reconnues, et seulement elles", () => {
    const m = ctl.match(/const panneControle = \(p\) => (\/.+\/)\.test\(String\(p\?\.quoi \|\| ''\)\);/);
    expect(m).not.toBeNull();
    const re = new Function("return " + m![1])() as RegExp;
    const V = lire("outils/verifier.py");
    expect(V).toContain("f\"contrôle impossible (la durée de la vidéo) : {raison(x)}.");
    expect(V).toContain("f\"planches : les images de contrôle n’ont pas pu être préparées (");
    expect(re.test("contrôle impossible (la durée de la vidéo) : ffprobe introuvable. La vidéo elle-même n’est pas en cause")).toBe(true);
    expect(re.test("planches : les images de contrôle n’ont pas pu être préparées (Pillow manque) : la vidéo")).toBe(true);
    expect(re.test("planches : 2 image(s) de la vidéo n’ont pas pu être lues (à 0:12)")).toBe(false);   // un simple conseil
    expect(re.test("contrôle impossible (le son) : fichier vide. Si un fichier de la vidéo est cité, corrige-le")).toBe(false);   // la vidéo peut être en cause
    expect(re.test("silence complet de 0:04")).toBe(false);
  });
  it("ni relecteur ni correction : deux essais (le moteur se vérifie au deuxième), puis une phrase claire avec les deux boutons", () => {
    const i = ctl.indexOf("const panne = (ver.problemes || []).find(panneControle);");
    expect(i).toBeGreaterThan(0);
    expect(i).toBeLessThan(ctl.indexOf("const ctx = await claudeTache(consigneRelecture("));   // avant la relecture, qui coûte le forfait
    const bloc = ctl.slice(i, ctl.indexOf("try { fs.unlinkSync(path.join(dv, 'relecture.json'))", i));
    expect(bloc).toContain("if (n === 2) chef.reparerMoteur = true;");
    expect(bloc).toContain("statut: 'a_refaire', passages: passages - 1, pannes: n, reessai:");   // pas un passage compté
    expect(bloc).toMatch(/if \(n >= 3\) return maj\(\{statut: 'erreur', pannes: 0, problemes: \[\], resume: '[^']*« Vérifier et réparer le moteur vidéo » dans Coulisses › Aide[^']*« Elle me va comme ça »\.'\}\);/);
    expect(bloc).not.toContain("type: 'corriger'");
    expect(ctl).toContain("deconnexions: 0, reessai: null, pannes: 0, debut_non_juge: debutNonJuge");   // un contrôle qui aboutit remet le compteur à zéro
    const b = entre(S, "async function boucleChef()", "// ——— les demandes que le serveur fait lui-même");
    expect(b).toContain("if (chef.reparerMoteur && !moteur.travail) { chef.reparerMoteur = false; try { lancerReparation({force: true}); }");
  });
});

describe("Clap 3.29 : les styles en 3D sur un ordinateur qui ne sait pas les monter", () => {
  // 3.34 : plus aucun style n'est en 3D ; la règle reste pour un style qui le serait : l'essai en remet deux dans la liste du serveur
  const f = (m: any, liste: string[] | null = ["decoupe", "pixels"]) => { const r = new Function("resultatMoteur", "versionClap", entre(S, "const STYLES_3D = ", "function etatMoteur()") + "\nreturn {style3dImpossible, STYLE_3D_NEUF, STYLE_3D_VIDEO, STYLES_3D};")(() => m, () => "3.29"); for (const s of liste || []) r.STYLES_3D.add(s); return r; };
  it("3.34 : aucun style livré à tous n'est refusé sur un ordinateur qui ne sait pas monter la 3D", () => {
    const r = f({ version: "3.29", styles_3d: false }, null); expect(r.STYLES_3D.size).toBe(0); for (const s of fs.readdirSync(path.join(KIT, "exemples/styles"))) expect(r.style3dImpossible(s.replace(/\.tsx$/, "")), s).toBe(false);
  });
  it("refusés seulement quand l'essai en 3D a vraiment échoué avec cette version", () => {
    const non = f({ version: "3.29", styles_3d: false });
    for (const s of ["decoupe", "pixels"]) expect(non.style3dImpossible(s)).toBe(true);
    for (const s of ["dessin", "quiz", "decryptage", "", null, undefined]) expect(non.style3dImpossible(s)).toBe(false);
    expect(f({ version: "3.29", styles_3d: true }).style3dImpossible("pixels")).toBe(false);
    expect(f({ version: "3.29", styles_3d: null }).style3dImpossible("pixels")).toBe(false);   // pas encore essayé
    expect(f({ version: "3.29" }).style3dImpossible("pixels")).toBe(false);
    expect(f({ version: "3.28", styles_3d: false }).style3dImpossible("pixels")).toBe(false);   // l'essai d'une autre version ne vaut plus
    expect(f(null).style3dImpossible("pixels")).toBe(false);
    expect(non.STYLE_3D_VIDEO).toMatch(/Rien n’est payé\./);
    expect(non.STYLE_3D_NEUF).toMatch(/Choisis un autre style/);
  });
  it("ni écrits ni payés : la route et Pilote le regardent avant toute dépense, et la page le reçoit", () => {
    expect(route).toContain("if (d.type === 'nouvelle_video' && d.style && style3dImpossible(d.style)) return envoyer(res, 400, JSON.stringify({erreur: STYLE_3D_NEUF}));");
    expect(route).toContain("if ((d.type === 'payer_voix' || d.type === 'monter') && style3dImpossible(lire(c).videos?.[d.video]?.style)) return envoyer(res, 400, JSON.stringify({erreur: style3dVideo(c, d.video)}));");
    expect(route.indexOf("style3dImpossible(")).toBeLessThan(route.indexOf("e.demandes.push("));
    const auto = lire("app/auto.mjs");
    expect(auto).toContain("if (ctx.style3dImpossible?.(v.style)) continue;");
    expect(auto.indexOf("ctx.style3dImpossible?.(v.style)")).toBeLessThan(auto.indexOf("type: 'payer_voix', video: id"));
    expect(S).toMatch(/installer\(\{[^}]*style3dImpossible\}\)/);
    expect(S).toContain("styles_3d: aJour && typeof m.styles_3d === 'boolean' ? m.styles_3d : null};");
  });
});

describe("Clap 3.29 : le nom d'une chaîne qui existe déjà n'est plus oublié", () => {
  it("il est gardé dans l'état à la demande de bande-annonce, et repris au lancement quand Clap n'a proposé aucun nom", () => {
    expect(route).toContain("if (d.type === 'bande_annonce' && !d.partie) e.nom_existant = String(d.nom_existant || '').trim().slice(0, 80) || null;");
    expect(S).toContain("const existant = String(d.nom_existant || (!ba.noms?.length ? e.nom_existant : '') || '').trim().slice(0, 80);");
    expect(S).toContain("throw new Error('Il me manque le nom de ta chaîne : écris-le dans tes choix, juste au-dessus.');");
  });
});

describe("Clap 3.29 : les chemins et les noms de boutons cités sont les vrais", () => {
  it("serveur et outils : « Coulisses › Argent et clés », « Relier mon compte Claude » en haut de la page, les vrais noms de boutons", () => {
    expect(S).not.toMatch(/Relie-le dans Coulisses › Aide/);
    expect(S).toContain("'Clique « Relier mon compte Claude », en haut de la page.'");
    expect(S).not.toMatch(/« Une autre voix »|clique « Une autre » sur elle/);
    expect(S).toContain("utilise « Refaire avec une nouvelle voix » dans sa salle de montage.");
    expect(S).toContain("clique « Une voix de Clap » sur elle pour la remplacer.");
    const PAGE = lire("app/page.html");
    expect(PAGE).toContain("Refaire avec une nouvelle voix");
    expect(PAGE).toContain("Une voix de Clap");
    const voix = lire("outils/voix.py");
    expect(voix).not.toMatch(/Aide › Ma clé|ELEVENLABS_API_KEY\./);
    expect(voix).toContain("l'utilisateur la colle dans la page (Coulisses › Argent et clés).");
    expect(voix).toContain("La clé ElevenLabs est refusée : l'utilisateur la recolle dans Coulisses › Argent et clés.");
    expect(lire("outils/medias.py")).not.toMatch(/Aide › Ma clé/);
    expect(lire("outils/voix_libre.py")).toContain("« Installer la voix en {SECOURS[code]} · gratuit ».");
    expect(PAGE).toMatch(/data-a="installerSecours"[^>]*>Installer la voix en \$\{h\(langue\)\} · gratuit</);
  });
  it("une panne de deux heures ne nomme plus « Claude » tout court : seulement le compte du client", () => {
    expect(S).toContain("const PANNE_LONGUE = 'Ton compte Claude ne répond plus depuis plus de 2 heures. Ta demande n’est pas perdue : relance-la plus tard.';");
  });
});

describe("Clap 3.29 : les ordinateurs anciens et le moteur vidéo", () => {
  const M = lire("outils/moteur.py");
  it("numpy reste avant 2.4 (au-delà, il ne démarre plus sur un processeur ancien)", () => {
    expect(M).toContain("paquets = ['faster-whisper', 'numpy<2.4', 'pillow', 'truststore']");
  });
  it("un processeur trop ancien est dit tel quel, à la place de « la transcription n'est pas installée »", () => {
    const r = dernier(py(`import moteur
r = {'manque': ['transcription', 'ffmpeg'], 'details': ['faster-whisper ne se charge pas sur cet ordinateur : son processeur est trop ancien pour cette version (x)']}
r['messages'] = [moteur.MESSAGES.get(x, x) for x in r['manque']]
src = open(moteur.__file__, encoding='utf-8').read()
a = src.index("    if any('trop ancien' in str(x)"); b = src.index("    # 3.29 : les styles en 3D livrés à tous", a)
import textwrap; exec(textwrap.dedent(src[a:b]), {'r': r, 'PROCESSEUR_ANCIEN': moteur.PROCESSEUR_ANCIEN})
print(json.dumps({'r': r, 'ffmpeg': moteur.MESSAGES['ffmpeg']}))`));
    expect(r.r.processeur_ancien).toBe(true);
    expect(r.r.messages[0]).toMatch(/^Le processeur de cet ordinateur semble trop ancien/);
    expect(r.r.messages).toHaveLength(2);
    expect(r.r.messages[1]).toBe(r.ffmpeg);   // les autres manques restent dits
    expect(r.r.messages[0]).not.toMatch(/Installer Clap/);
  });
  it("sous Windows, les raccourcis vers le FFmpeg de Clap sont toujours écrits (un FFmpeg de l'ordinateur n'est plus pris de confiance)", () => {
    const b = entre(M, "def reparer_ffmpeg(faites):", "def reparer_transcription(faites):");
    expect(b).not.toContain("if ancien.exists() or not shutil.which(n):");
    expect(b).toMatch(/if WIN:\n\s+ancien = b \/ f'\{n\}\.cmd'\n(\s+#.*\n)+\s+ancien\.write_text\(/);
  });
  it("l'aperçu d'une image en 3D passe en rendu logiciel, écrit avec l'une ou l'autre sorte de guillemets", () => {
    const A = lire("outils/apercu.py");
    expect(A).toContain(`gl = ['--gl=swangle'] if re.search(r"""modules/3d['"]""", src.read_text(encoding='utf-8')) else []`);
    const re = /modules\/3d['"]/;
    for (const x of ["pixels", "decoupe", "decryptage", "quiz"]) expect(re.test(`import {X} from "../formats/${x}";`), x).toBe(false);   // 3.34 : leurs décors sont calculés d'avance
    expect(re.test(`import {X} from '../modules/3d';`)).toBe(true); expect(re.test(`import {X} from "../modules/3d";`)).toBe(true);
    expect(A).toMatch(/^import .*\bre\b/m);
  });
  it("le juge du début reçoit le mot de fin (son rapport s'y trouve quand le fichier n'a pas pu s'écrire)", () => {
    expect(S).toContain("envoyer(res, 200, JSON.stringify({fini: true, erreur: erreurJuge(ctx), texte: String(ctx.resultat || '').slice(0, 4000)}));");
    expect(lire("outils/juge_debut.py")).toContain("DERNIER['texte'] = str(j.get('texte') or '')");
  });
});

describe("Clap 3.29 : la tolérance « bruitage posé avant 3.29 sous Windows » ne vaut que pour les anciennes poses", () => {
  it("la pose dit quand chaque son a vraiment été mesuré, et le contrôle ne tolère alors plus rien", () => {
    const B = lire("outils/bruitages.py");
    expect(B).toContain("if all((s[1], round(float(s[3]), 2) if len(s) > 3 and s[3] else None) in _CRETE for s in joues): cfg['sons_mesure'] = 'reelle'");
    expect(B).toContain("else: cfg.pop('sons_mesure', None)");
    // la clé est celle de la mesure elle-même (fichier, durée jouée arrondie)
    expect(B).toContain("cle = (fichier, round(float(du), 2) if du else None)");
    expect(B).toMatch(/_CRETE\[cle\] = float\(np\.abs\(y\)\.max\(\)\)/);
    expect(lire("outils/verifier.py")).toContain("if systeme.WIN and cfg.get('sons_mesure') != 'reelle' and v / cata <= volume_max(cat) * 1.01:");
  });
});

describe("Clap 3.29 : le mode d'emploi de celui qui fabrique dit les nouvelles règles", () => {
  const C = lire("CLAUDE.md");
  it("contrôle sans tour d'atelier, textes manquants, pannes d'outil, appel payant sans réponse", () => {
    expect(C).toContain("(`rendu.py`, `apercu.py`, `compilation.py`) se fait **un à la fois**");
    expect(C).toContain("des textes de publication absents sont un problème « à corriger »");
    expect(C).toContain("est une panne d'un outil de Clap, pas de la vidéo");
    expect(C).toContain("| `corriger` {video, message, source: \"controleur\", textes?} |");
    expect(C).toContain("**Un appel payant resté sans réponse n'est jamais repayé tout seul**");
    expect(C).toContain("`paiement_en_route.json`");
    expect(lire("outils/voix.py")).toContain("MARQUE_PAIEMENT = 'paiement_en_route.json'");
    // 3.34 : plus aucun style n'est en 3D : celui qui fabrique n'a plus rien à regarder avant d'en proposer un
    for (const f of ["CLAUDE.md", "recettes/styles.md"]) expect(lire(f), f).not.toMatch(/styles_3d|styles en 3D/);
  });
});
