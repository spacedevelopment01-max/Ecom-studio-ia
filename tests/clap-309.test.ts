// Clap 3.09 (9 décembre 2026, « oui construi 3.09 ») : les 50 voix prêtes créées avec ElevenLabs, lues par CosyVoice avec son
// cerveau affiné (llm.rl.pt), une réécoute plus stricte (bégaiement, accent, durée, rire) et les répétitions lues à part.
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";

const KIT = path.resolve(import.meta.dirname, "../fabrique-videos/kit");
const lire = (f: string) => fs.readFileSync(path.join(KIT, f), "utf8");
const V = lire("outils/voix_libre.py"), S = lire("app/serveur.mjs");
const py = (code: string) =>
  spawnSync("python3", ["-c", `import sys, json; sys.path.insert(0, ${JSON.stringify(path.join(KIT, "outils"))})\n${code}`],
    { encoding: "utf8", env: { ...process.env, CLAP_SERVEUR_PID: "" }, timeout: 180000 });
const json = (r: ReturnType<typeof py>) => {
  if (r.status !== 0) throw new Error(r.stderr || r.stdout);
  return JSON.parse(r.stdout.trim().split("\n").pop() as string);
};

describe("la réécoute stricte d'un morceau", () => {
  it("un bégaiement, un accent qui glisse, un morceau trop long font refaire ; tous les mots bien dits passent", () => {
    const r = json(py(`import voix_libre as V
t = 'Sous la cloche, il y avait un coffre.'
print(json.dumps([round(V.note_morceau(t, 'Sous la cloche il y avait un coffre', 2.5, 0.99), 2),
  round(V.note_morceau(t, 'Sous la la cloche il y avait un coffre', 2.5, 0.99), 2),
  round(V.note_morceau(t, 'Sous la cloche il y avait un coffre', 2.5, 0.84), 2),
  round(V.note_morceau(t, 'Sous la cloche il y avait un coffre', 9, 0.99), 2),
  round(V.note_morceau(t, 'Sous la cloche il y avait un coffre', 2.5, None), 2)]))`));
    expect(r[0]).toBe(1); expect(r[4]).toBe(1);
    for (const n of r.slice(1, 4)) expect(n).toBeLessThan(0.88);   // sous le seuil de bon_morceau : le morceau est refait
  });
  it("le rire demandé n'est pas compté comme des mots en trop, mais il doit s'entendre ; un vrai mot n'est jamais pris pour un rire", () => {
    const r = json(py(`import voix_libre as V
t = 'Ha ! [laughter] Approche, moussaillon !'
print(json.dumps([V.note_morceau(t, 'Ha ! Hahaha ! Approche, moussaillon !', 3, 0.99), V.note_morceau(t, 'Ha approche moussaillon', 3, 0.99),
  [bool(V.RIRE.match(m)) for m in ['hahaha', 'hihi', 'oh', 'oui', 'ou', 'a', 'eau']]]))`));
    expect(r[0]).toBe(1);
    expect(r[1]).toBeLessThan(0.88);
    expect(r[2]).toEqual([true, true, true, false, false, false, false]);
  });
  it("bon_morceau garde la prise la mieux notée, accent compris", () => {
    const r = json(py(`import numpy as np, voix_libre as V
prises = iter([('Sous la cloche il y avait un coffre', 0.80), ('Sous la cloche il y avait un coffre', 0.99)])
def entendu(w, sr, c):
    t, V._langue_entendue = next(prises); return t
V.entendu = entendu
n = [0]
def un():
    n[0] += 1; return (np.random.RandomState(n[0]).randn(24000 * 2) * 0.1).astype('float32'), 24000
w, sr, note, k = V.bon_morceau(un, 'Sous la cloche, il y avait un coffre.', 'fr')
print(json.dumps([round(note, 2), k, n[0]]))`));
    expect(r).toEqual([1, 2, 2]);
  });
});

describe("les textes joués", () => {
  it("une phrase répétée est lue à part, et la phrase qui reprend la fin de la précédente la coupe", () => {
    const r = json(py(`import voix_libre as V
print(json.dumps(V.morceaux_joues("J'ai gratté le sable, sous la cloche ! Sous la cloche ! Et là, un coffre.\\n[shouting] Tout l'or est à moi !")))`));
    expect(r).toEqual([["J'ai gratté le sable", 0.15, null], ["sous la cloche !", 0.15, null], ["Sous la cloche !", 0.15, null],
      ["Et là, un coffre.", 0.45, null], ["Tout l'or est à moi !", 0, "fort"]]);
  });
  it("un rire écrit ([laughs]) devient [laughter] pour la voix qui joue le texte ; les autres voix le sautent", () => {
    const r = json(py(`import voix_libre as V
print(json.dumps([V.morceaux_joues('Ha ! [laughs] Approche !'), V.nettoyer('Ha ! [chuckles] Approche !', rire=True), V.nettoyer('Ha ! [laughs] Approche !'),
  V.mots('Ha ! [laughter] Approche')]))`));
    expect(r).toEqual([[["Ha ! [laughter] Approche !", 0, null]], "Ha ! [laughter] Approche !", "Ha ! Approche !", ["ha", "approche"]]);
    expect(V).toContain("if lecteur not in ('cosy', 'modal'): t = re.sub(r'\\s*\\[laughter\\]\\s*', ' ', t).strip() or t");
  });
});

describe("CosyVoice lit avec son cerveau affiné", () => {
  it("seul llm.rl.pt se télécharge ; il est lu à la place de llm.pt ; l'ancien part du disque après l'essai", () => {
    expect(V).toMatch(/COSY_FICHIERS = \['cosyvoice3\.yaml', 'llm\.rl\.pt',/);
    expect(V).not.toMatch(/COSY_FICHIERS = \[[^\]]*'llm\.pt'/);
    const d = fs.mkdtempSync(path.join(os.tmpdir(), "clap-309-"));
    fs.mkdirSync(path.join(d, "blobs")); fs.mkdirSync(path.join(d, "snap"));
    fs.writeFileSync(path.join(d, "blobs", "ancien"), "x"); fs.symlinkSync(path.join(d, "blobs", "ancien"), path.join(d, "snap", "llm.pt"));
    const r = json(py(`import pathlib, voix_cosy as C, voix_libre as V
s = pathlib.Path(${JSON.stringify(path.join(d, "snap"))})
avant = [C.poids_llm(s / 'llm.pt').name, V.retirer_ancien_cerveau(s)]
(s / 'llm.rl.pt').write_text('x')
print(json.dumps(avant + [C.poids_llm(s / 'llm.pt').name, C.poids_llm(s / 'flow.pt').name, V.retirer_ancien_cerveau(s),
  (s / 'llm.pt').exists(), (s.parent / 'blobs' / 'ancien').exists()]))`));
    expect(r).toEqual(["llm.pt", false, "llm.rl.pt", "flow.pt", true, false, false]);
    fs.rmSync(d, { recursive: true, force: true });
  });
  it("une installation d'avant se met à jour toute seule, une fois par démarrage, sans s'arrêter de lire", () => {
    expect(V).toContain("if avant.get('etat') == 'prete' and avant.get('poids') != 'rl' and cosy_prete(): return mettre_a_jour_cosy(avant)");
    const m = V.slice(V.indexOf("def mettre_a_jour_cosy"), V.indexOf("class CosyErreur"));
    expect(m).not.toContain("etat='installation'");
    expect(m.indexOf("retirer_ancien_cerveau(chemin)")).toBeGreaterThan(m.indexOf("v = essai_cosy(chemin)"));
    expect(V).toContain("pid=None, fin=time.strftime('%Y-%m-%dT%H:%M:%S'), poids='rl')");
    expect(S).toContain("const aJour = x.etat === 'prete' && (x.poids === 'rl' ||");
  });
});

describe("le ton de la vidéo", () => {
  it("une vidéo qui fait peur se lit plus doucement, un jeu ou une vidéo drôle plus joyeusement ; Clap peut le fixer ou l'enlever", () => {
    const d = fs.mkdtempSync(path.join(os.tmpdir(), "clap-309-"));
    const videos = {a: {style: "peur"}, b: {style: "quiz"}, c: {style: "histoire", categorie: "humour"}, d: {style: "histoire", categorie: "batailles"},
      e: {style: "quiz", ton_voix: "aucun"}, f: {style: "histoire", ton_voix: "triste"}};
    fs.writeFileSync(path.join(d, "etat.json"), JSON.stringify({videos}));
    const r = json(py(`import pathlib, voix_libre as V
D = pathlib.Path(${JSON.stringify(d)}) / 'videos'
print(json.dumps([V.ton_de_la_video(D / x) for x in 'abcdefz']))`));
    expect(r).toEqual(["doux", "joyeux", "joyeux", null, null, "triste", null]);
    fs.rmSync(d, { recursive: true, force: true });
    expect(V).toContain("ton_video = ton_de_la_video(dossier) if lecteur in ('cosy', 'modal') and not dia.exists() else None");
    expect(V).toContain("lignes = [(v, t, p, ton or ton_video) for v, t, p, ton in lignes]");
  });
});

describe("la fabrication de voix est cachée, « Ta propre voix » reste", () => {
  const H = lire("app/page.html");
  it("l'atelier, « Décris ta voix », « Une nouvelle, créée pour ce rôle » et « Créer une voix en plus » ne s'affichent plus", () => {
    expect(H).toContain("const CREER_VOIX = false;");
    expect(H).toContain("return s + blocBiblioEleven(v, apres, occupe) + (CREER_VOIX ? blocDecrireVoix(v, apres, occupe) : '') + '</div>';");
    expect(H).toContain("${CREER_VOIX ? atelierVoix() : ''}");
    expect(H).toContain("${CREER_VOIX ? `<details class=\"texte\"><summary>Ou décris-la avec tes mots</summary>");
    expect(H).toContain("${CREER_VOIX ? `<button type=\"button\" class=\"btn btn-ligne btn-petit\" data-a=\"remplacerVoixTroupe\"");
    expect(H).toContain("${CREER_VOIX ? `<button type=\"button\" class=\"btn btn-ligne btn-petit\" data-a=\"troupeCreerEnPlus\"");
    expect(H).toContain("${CREER_VOIX ? blocVoixSurMesure() : ''}");
    expect(H).toMatch(/\$\{CREER_VOIX \? atelierVoix\(\) : ''\}[\s\S]{0,900}\$\{blocMaVoix\(\)\}/);
  });
});

describe("les chaînes qui existent passent sur les nouvelles voix au démarrage", () => {
  it("une voix prête plus ancienne est reprise, la troupe et la voix de la chaîne prennent son nouveau nom ; une voix créée pour la chaîne ne bouge pas", () => {
    const d = fs.mkdtempSync(path.join(os.tmpdir(), "clap-309-"));
    const lireJ = (f: string, x: any) => { try { return JSON.parse(fs.readFileSync(f, "utf8")); } catch { return x; } };
    const ecrireJ = (f: string, o: any) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, JSON.stringify(o)); };
    ecrireJ(path.join(d, "voix", "q-mamie", "voix.json"), { moteur: "qwen", catalogue: true, version: 3, nom: "La mamie" });
    ecrireJ(path.join(d, "voix", "q-pirate", "voix.json"), { moteur: "qwen", nom: "Mon pirate à moi" });   // créée pour la chaîne avant 3.09
    ecrireJ(path.join(d, "voix", "q-conteur", "voix.json"), { moteur: "qwen", catalogue: true, version: 4, nom: "Le conteur du soir" });
    ecrireJ(path.join(d, "reglages.json"), { voix: { id: "q-mamie", nom: "La mamie", moteur: "qwen" } });
    const etat: any = { troupe: [{ id: "q-mamie", nom: "La mamie", genre: "femme" }, { id: "q-pirate", nom: "Mon pirate à moi" }],
      voix_chaine: { id: "q-mamie", nom: "La mamie", moteur: "qwen" }, voix_proposees: [{ id: "AbCdEf123456", nom: "Paul" }] };
    const ranges: string[] = [];
    const cat = [{ id: "q-mamie", nom: "La confidente", description: "Femme, la trentaine", genre: "femme", version: 4 },
      { id: "q-pirate", nom: "Le pirate", description: "Homme", genre: "homme", version: 4 }, { id: "q-conteur", nom: "Le conteur du soir", version: 4 }];
    const bloc = S.slice(S.indexOf("function voixClapAJour("), S.indexOf("function voixClapAJourPartout("));
    const f = new Function("catalogueVoix", "dossier", "json", "fs", "path", "rangerCatalogue", "modifier", "ecrireJson", "journal", bloc + "\nreturn voixClapAJour;")(
      () => cat, () => d, lireJ, fs, path, (_c: string, id: string) => ranges.push(id), (_c: string, g: any) => g(etat), ecrireJ, () => {});
    expect(f("c")).toBe(1);
    expect(ranges).toEqual(["q-mamie"]);
    expect(etat.troupe).toEqual([{ id: "q-mamie", nom: "La confidente", description: "Femme, la trentaine", genre: "femme", extrait: "voix/q-mamie/extrait.mp3" }, { id: "q-pirate", nom: "Mon pirate à moi" }]);
    expect(etat.voix_chaine.nom).toBe("La confidente");
    expect(etat.voix_proposees).toEqual([{ id: "AbCdEf123456", nom: "Paul" }]);
    expect(lireJ(path.join(d, "reglages.json"), null).voix.nom).toBe("La confidente");
    expect(S).toContain("\tnettoyerTours();\n\tvoixClapAJourPartout();");
    fs.rmSync(d, { recursive: true, force: true });
  });
});

// « Relier Modal » (3.09) : une carte graphique chez Modal lit les vidéos, pour ceux qui veulent aller plus vite. Ces contrôles
// n'appellent jamais Modal (rien ne se dépense) : ils vérifient la liaison, l'ordre des secours et ce que la page explique.
describe("relier Modal", () => {
  const P = lire("app/page.html"), M = lire("outils/voix_modal.py");
  it("le programme déposé chez Modal a exactement les mêmes réglages de CosyVoice que l'ordinateur", () => {
    const r = json(py(`import ast
def lit(f):
    d = {}
    for n in ast.parse(open(f, encoding='utf-8').read()).body:
        if isinstance(n, ast.Assign):
            for t in n.targets:
                try: v = ast.literal_eval(n.value)
                except Exception: continue
                if isinstance(t, ast.Name) and t.id.startswith('COSY'): d[t.id] = v
                if isinstance(t, ast.Tuple):
                    for a, b in zip(t.elts, v): d[a.id] = b
    return d
a, b = lit(${JSON.stringify(path.join(KIT, "outils/voix_libre.py"))}), lit(${JSON.stringify(path.join(KIT, "outils/voix_modal.py"))})
print(json.dumps([sorted(b), [k for k in b if a.get(k) != b[k]]]))`));
    expect(r[0]).toEqual(["COSY_FICHIERS", "COSY_MODELE", "COSY_OUTILS", "COSY_REVISION", "COSY_TORCH"]);
    expect(r[1]).toEqual([]);
    expect(M).toContain("llm.rl.pt");
    expect(M).toMatch(/scaledown_window=ATTENTE_S/);   // la machine s'éteint après 2 minutes sans travail
  });
  it("Modal ne lit que les vidéos où le client l'a choisi, s'il est relié avec deux codes valables, dans les langues de CosyVoice", () => {
    const d = fs.mkdtempSync(path.join(os.tmpdir(), "clap-modal-"));
    const r = json(py(`import os, pathlib, voix_libre as V
d = pathlib.Path(${JSON.stringify(d)}); V.FICHIER = d / 'voix-libre.json'; V.FICHIER_MODAL = d / 'modal.json'
V.cosy_prete = lambda: False
out = [V.lecteur_pour('fr', True)]
V.ranger_codes_modal('ak-abcdefgh1234', 'as-abcdefgh5678')
out.append(V.lecteur_pour('fr', True))
V.ecrire_modal(etat='reliee', version=V.version_modal())
out += [V.lecteur_pour('fr', True), V.lecteur_pour('pt', True)]
os.environ['CLAP_SANS_MODAL'] = '1'; out.append(V.lecteur_pour('fr', True)); del os.environ['CLAP_SANS_MODAL']
out.append(V.lecteur_pour('fr'))   # relié, mais pas choisi pour cette vidéo : l'ordinateur
c = d / 'comptes' / 'ch'; (c / 'videos' / 'v1').mkdir(parents=True); (c / 'videos' / 'v2').mkdir()
(c / 'etat.json').write_text(json.dumps({'videos': {'v1': {'voix_modal': True}, 'v2': {'voix_modal': False}}}))
out += [V.modal_choisi(c / 'videos' / 'v1'), V.modal_choisi(c / 'videos' / 'v2'), V.modal_choisi(d / 'ailleurs')]
V.FICHIER_MODAL.write_text(json.dumps({'id': 'cle', 'secret': 'as-abcdefgh5678'})); out.append(V.codes_modal())
V.FICHIER_MODAL.write_text(json.dumps({'id': 'ak-abcdefgh1234', 'secret': 'as-abcdefgh5678'}))
V.delier_modal(); out += [V.FICHIER_MODAL.exists(), V.lire_etat().get('modal'), V.version_modal()]
print(json.dumps(out))`));
    expect(r.slice(0, 6)).toEqual(["qwen", "qwen", "modal", "qwen", "qwen", "qwen"]);
    expect(r.slice(6, 9)).toEqual([true, false, false]);   // le choix du client, vidéo par vidéo
    expect(r[9]).toBeNull();                 // un code qui n'a pas la forme de Modal n'est jamais utilisé
    expect(r[10]).toBe(false); expect(r[11]).toBeNull();   // délier efface les codes et l'état
    expect(r[12]).toMatch(/^3\.09-/);
    fs.rmSync(d, {recursive: true, force: true});
  });
  it("chaque refus de Modal donne au client une explication claire, sans mot d'initié", () => {
    const r = json(py(`import voix_libre as V
print(json.dumps([V.message_modal(x) for x in ['401 Unauthorized: invalid token', 'Workspace billing limit reached', 'Connection timed out', 'boom', 'pas de réponse dans le navigateur']]))`));
    expect(r[0]).toMatch(/n’accepte pas ces deux codes/);
    expect(r[1]).toMatch(/crédit du mois/); expect(r[1]).toMatch(/ton ordinateur/);
    expect(r[2]).toMatch(/connexion à Internet/);
    expect(r[3]).toMatch(/Clique sur « Réessayer »/);
    expect(r[4]).toMatch(/clique de nouveau sur « Relier Modal »/);
  });
  it("si Modal ne répond pas pendant une vidéo, CosyVoice relit sur l'ordinateur, puis Qwen : la vidéo ne reste jamais bloquée", () => {
    expect(V).toContain("ordre = [lecteur] + (['cosy'] if lecteur == 'modal' and lit_avec_cosy(code) else []) + (['qwen'] if lecteur in ('modal', 'cosy') else [])");
    expect(V).toContain("x['lecteur'] = lecteur_pour('fr')");
    expect(V).toContain("lecteur = 'secours' if autre else lecteur_pour(code, modal_choisi(dossier))");
    // relier sans rien copier : la même porte que « modal token new », le navigateur s'ouvre, l'accès arrive tout seul
    expect(V).toContain("if codes_modal() is None: connexion_modal()");
    expect(V).toMatch(/with tf\.start\('clap', None\) as \(_, lien, code\):[\s\S]*webbrowser\.open\(lien\)[\s\S]*ranger_codes_modal\(r\.token_id, r\.token_secret\)/);
    expect(V).toContain("if a[0] == '--relier-modal': relier_modal(); return");
    // une mise à jour de Clap qui change le programme le redépose tout seul
    expect(V).toContain("(lire_etat().get('modal') or {}).get('version') != version_modal(): _deposer_modal()");
  });
  it("le serveur relie par le navigateur ou par la ligne collée, garde les codes sur l'ordinateur et ne les renvoie jamais", () => {
    expect(S).toContain("const CODE_MODAL = {id: /^ak-[A-Za-z0-9]{8,80}$/, secret: /^as-[A-Za-z0-9]{8,80}$/};");
    expect(S).toContain("fs.writeFileSync(FICHIER_MODAL, JSON.stringify({id: i, secret: s}), {mode: 0o600});");
    expect(S).toContain("} else { try { fs.unlinkSync(FICHIER_MODAL); } catch {} }");   // par le navigateur : jamais un ancien code
    for (const r of ["'POST /api/modal'", "'POST /api/modal/relier'", "'POST /api/modal/delier'"]) expect(S).toContain(r);
    const CODE_MODAL = {id: /^ak-[A-Za-z0-9]{8,80}$/, secret: /^as-[A-Za-z0-9]{8,80}$/};
    const codesModalDe = new Function("CODE_MODAL", S.slice(S.indexOf("function codesModalDe"), S.indexOf("const modalRelie")) + "; return codesModalDe;")(CODE_MODAL);
    expect(codesModalDe("$ modal token set --token-id ak-G8wonXUnut8Bi --token-secret as-Zz12345678abcd --profile=x")).toEqual({id: "ak-G8wonXUnut8Bi", secret: "as-Zz12345678abcd"});
    expect(codesModalDe("modal token set --token-id ak-G8wonXUnut8Bi")).toEqual({id: "ak-G8wonXUnut8Bi", secret: null});   // ligne coupée
    const etat = S.slice(S.indexOf("modal: (() => { const x = f.modal"), S.indexOf("restant_s: f.etat === 'installation'"));
    expect(etat).toContain("codes: fs.existsSync(FICHIER_MODAL)");
    expect(etat).not.toMatch(/\.id\b|\.secret\b|json\(FICHIER_MODAL/);
    expect(etat).toContain("lien: enCours && /^https:\\/\\/[a-z0-9.-]*modal\\.com\\//.test(x.lien || '') ? x.lien : null");
  });
  it("le client choisit pour chaque voix et pour Pilote : son ordinateur ou Modal ; sans choix, l'ordinateur", () => {
    const A = lire("app/auto.mjs");
    expect(S).toContain("if (d.type === 'payer_voix') d.modal = d.modal === true && Number(d.prix) === 0 && modalRelie();");
    expect(S).toContain("if (d.type === 'payer_voix' && e.videos?.[d.video]) e.videos[d.video].voix_modal = d.modal;");
    expect(S).toContain("vv.prix_voix = 0; vv.voix_modal = modal === true && modalRelie();");
    expect(S).toContain("const vitesseActuelle = (f) => (f?.cosy?.etat === 'prete' && vitesseLecture(f.cosy)) || vitesseLecture(f);");   // l'ordinateur
    expect(A).toContain("Choisis d’abord où Pilote fabrique les voix : sur ton ordinateur, ou avec Modal.");
    expect(A).toContain("const modal = x.pilote?.modal === true && P.clapPrix(vv) === 0 && !!ctx.modalRelie?.(); vv.voix_modal = modal;");
    expect(P).toContain("data-a=\"payer\" data-id=\"${h(v.id)}\">Sur mon ordinateur · gratuit</button><button type=\"button\" class=\"btn btn-ligne\" data-a=\"payer\" data-modal=\"1\"");
    expect(P).toContain("modal: clapPrix(v) === 0 && modalRelie() && G.confirme_modal === true");
    expect(P).toContain("if (besoinChoixModalPilote() && typeof modal !== 'boolean') return dire(");
    expect(P).toContain("const PAS_PRESSE = 'Rien ne presse : tes vidéos se préparent dans la journée, bien avant leur heure de publication. Ta voix n’a pas besoin d’être prête en 2 minutes");
    for (const k of ["${mo ? `<p class=\"note\">${PAS_PRESSE}</p>` : ''}", "<p class=\"note\">${PAS_PRESSE} Pilote prépare"]) expect(P).toContain(k);
  });
  it("la page relie Modal d'un clic (rien à copier), avec la ligne collée en secours, et le propose d'emblée aux ordinateurs trop justes", () => {
    const b = P.slice(P.indexOf("function blocModal(V)"), P.indexOf("/** le temps que prendra une voix gratuite"));
    for (const t of ["Clique sur « Relier Modal » : Modal s’ouvre dans ton navigateur.", "Rien à copier.", "« Usage limit »", "30 dollars", "jusqu’au bout à droite", "La page de Modal ne s’est pas ouverte ? Clique ici.", "jamais ailleurs", "${PAS_PRESSE}"]) expect(b).toContain(t);
    expect(b).toContain("const M = V.modal || {}, petit = !V.cosy?.possible;");
    expect(b).toMatch(/if \(petit\) return `<div class="voix-gratuite"><b>Des voix qui jouent le texte, même sur ton ordinateur/);
    expect(b).toContain("<details class=\"texte\"><summary>Aller plus vite : relier Modal (gratuit)</summary>");
    expect(b).toContain("surTel() ? surOrdi(");
    expect(P).toContain("${blocCosy(V)}\n\t\t${blocModal(V)}");
    expect(P).toContain("relierModal: async () => { const j = await poster('/api/modal', {});");
    expect(P).toMatch(/delierModal: async \(\) => \{\n\t\tif \(!\(await confirmer\(/);
  });

  it("« rien ne se passe quand je clique » : la liaison se voit dès le clic, et un code incomplet dit quoi faire", () => {
    const P = lire("app/page.html");
    // dès que la liaison est lancée, la page la montre en cours, même avant qu'elle ait écrit son état
    expect(S).toContain("lance = !!relierModal && x.etat !== 'en_cours', enCours = !!relierModal || (x.etat === 'en_cours' && !!x.pid && vivant(x.pid));");
    expect(S).toContain("etape: enCours ? (lance ? 'outil' : x.etape || null) : null,");
    expect(S).toContain("erreur: enCours ? null :");
    expect(V).toContain("ecrire_modal(etat='en_cours', pid=os.getpid(), etape='outil',");
    expect(P).toContain("M.etape === 'outil' ? (M.codes ? 'Je prépare la liaison (la première fois, environ une minute).'");
    // le premier code seul : Modal ne montre le second qu'une fois, on renvoie vers le bouton sans rien copier
    expect(S).toContain("Modal ne le montre qu’une fois, quand le code est créé : le plus simple est de cliquer sur « Relier Modal », sans rien copier.");
    expect(P).toContain("dire('Colle d’abord ici la ligne de Modal, ou clique simplement sur « Relier Modal ».', true)");
  });

  it("l'outil de Modal s'installe avec l'installeur de Clap (pas de pip chez les clients), et la vraie réponse de Modal se voit", () => {
    const f = V.slice(V.indexOf("def _outil_modal"), V.indexOf("def ranger_codes_modal"));
    expect(f).toContain("uv = RACINE / 'systeme' / 'uv' / ('uv.exe' if WIN else 'uv')");
    expect(f).toContain("[str(uv), 'pip', 'install', '--quiet', '--python', sys.executable] if uv.exists()");
    const r = json(py(`import voix_libre as V
print(json.dumps([V.message_modal('installation de l’outil de Modal impossible : No module named pip'),
  V.message_modal('dépôt chez Modal impossible : Image build failed'), V.message_modal('quelque chose d’inconnu')], ensure_ascii=False))`));
    expect(r[0]).toContain("Je n’ai pas pu installer l’outil de Modal");
    expect(r[1]).toContain("Modal n’a pas accepté le programme");
    expect(r[2]).toContain("montre-moi ce que Modal a répondu");
    // la réponse brute, jamais les codes
    expect(S).toContain(".replace(/\\ba[ks]-[A-Za-z0-9]+/g, '•••').slice(-500)");
    expect(lire("app/page.html")).toContain("<summary>Ce que Modal a répondu</summary>");
  });

});

describe("écouter une voix depuis un bouton à nom", () => {
  it("le bouton garde son nom (« ❚❚ L'enquêtrice »), jamais une icône géante, et le retrouve à la fin", () => {
    const P = lire("app/page.html");
    const f = P.slice(P.indexOf("function arreterSon()"), P.indexOf("const onde = () =>"));
    expect(f).toContain("sonBouton.classList.contains('lecture') ? ICONE_LIRE : sonBouton.dataset.texte ?? sonBouton.innerHTML");
    expect(f).toContain("if (b.classList.contains('lecture')) b.innerHTML = ICONE_PAUSE; else { b.dataset.texte = b.innerHTML; b.textContent = '❚❚ ' +");
    expect(P).toContain(".btn > svg:not([width]) { width: 18px; height: 18px;");
  });
});

describe("Modal : le temps restant et le crédit du mois", () => {
  it("le temps restant se calcule à la vitesse de celui qui lit (Modal, pas l'ordinateur), et la page dit « avec Modal »", () => {
    expect(V).toContain("'debut': debut, 'dernier': time.time(), 'lecteur': courant[0]}");
    expect(V).toContain("        courant[0] = lec\n        if k: avance(0)");
    expect(S).toContain("const vitesseDuLecteur = (lecteur, f = json(FICHIER_VOIX_LIBRE, {})) => lecteur === 'modal' ? vitesseLecture(f.modal) || 0.5");
    expect(S).toContain("restantMorceaux(a, Date.now() / 1000, vitesseDuLecteur(a.lecteur))");
    expect(S).toContain("a.lecteur === 'modal' ? 'voix lue avec Modal' : 'voix gratuite'");
  });
  it("le crédit du mois se lit chez Modal (gratuit), sans jamais faire échouer la voix, et se montre dans Clap", () => {
    const f = V.slice(V.indexOf("def credit_modal"), V.indexOf("def ", V.indexOf("def credit_modal") + 10));
    expect(f).toContain("[sys.executable, '-m', 'modal', 'billing', 'summary', '--json']");
    expect(f).toContain("'reste': round(max(0.0, MODAL_OFFERT - utilise), 2)");
    expect(f).toContain("except Exception as e:");
    expect(V).toContain("    if lecteur == 'modal': credit_modal()");
    expect(S).toContain("async 'POST /api/modal/credit'(req, res) {");
    expect(S).toContain("(!force && Date.now() - creditModalLu < 30 * 60e3)");
    const r = json(py(`import voix_libre as V, tempfile, pathlib
V.FICHIER_MODAL = pathlib.Path(tempfile.mkdtemp()) / 'absent.json'
print(json.dumps(V.credit_modal()))`));
    expect(r).toBeNull();
    const P = lire("app/page.html");
    expect(P).toContain("<b>Crédit Modal du mois : il reste ${dollars(c.reste)} sur ${dollars(c.offert)}</b>");
    expect(P).toContain("${creditModalTxt(M)}");
    expect(P).toContain("(il reste ${dollars(E.voix_libre.modal.credit.reste)} ce mois-ci)");
  });
});

describe("une voix qui change de genre en plein milieu", () => {
  it("chaque morceau d'une vidéo est réécouté pour le genre de sa voix, et refait (jusqu'à 5 fois, sans ton à la fin)", () => {
    expect(V).toContain("genres = {v: genre_de_voix(fiches.get(v), refs[v][0]) for v in refs}");
    expect(V).toContain("w, sr, note, n = bon_morceau(un, t, code, genre=genres.get(v), profil=profils.get(v))");
    expect(V).toContain("if genre and d >= 1.5 and not bon_genre(genre, w, sr): note = min(note, 0.3)");
    expect(V).toContain("if k == essais - 1 and (genre or profil) and meilleur[2] <= 0.3 and essais < 5: essais = 5");
    const r = json(py(`import voix_libre as V, numpy as np
V.entendu = lambda w, sr, code: 'x'; V.note_morceau = lambda *a: 1.0; V.rogner = lambda w, sr: w; V.nettoyer = lambda t: 'a' * 30
F, H = np.zeros(32000, 'float32') + 0.1, np.zeros(32000, 'float32') - 0.1
V.bon_genre = lambda g, w, sr: (w[0] < 0) == (g == 'homme')
out = []
for suite in (['F', 'H'], ['F', 'F', 'F', 'H'], ['F'] * 6):
    it = iter(suite); n = [0]
    def fab():
        n[0] += 1; return (F if next(it, 'F') == 'F' else H), 16000
    w, sr, note, k = V.bon_morceau(fab, 'texte', 'fr', genre='homme')
    out.append([n[0], bool(w[0] < 0), note])
print(json.dumps(out))`));
    expect(r).toEqual([[2, true, 1], [4, true, 1], [5, false, 0.3]]);
    expect(json(py(`import voix_libre as V
print(json.dumps([V.genre_de_voix({'genre': 'femme'}), V.genre_de_voix({}, '/nulle/part.flac')]))`))).toEqual(["femme", null]);
  });
});
