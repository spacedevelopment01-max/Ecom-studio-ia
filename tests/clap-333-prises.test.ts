import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync, spawnSync } from "node:child_process";
import { describe, expect, it } from "vitest";

// Refonte (3.33), trouvé en montant une vraie vidéo : la voix gratuite disait « papier boule ». Corriger deux phrases relisait les onze :
// dix minutes ici, des heures sur un ordinateur lent. Et une coupure (Clap fermé, ordinateur éteint) perdait tout ce qui était déjà lu.
const KIT = path.join(process.cwd(), "fabrique-videos/kit");
const numpy = (() => { try { execFileSync("python3", ["-c", "import numpy"], { stdio: "ignore" }); return true; } catch { return false; } })();

/** une vraie `fabriquer`, un faux modèle : il note ce qu'on lui fait lire, et chaque lecture donne un son différent */
const joue = (suite: string) => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), "clap-prises-"));
  const r = spawnSync("python3", ["-c", `import sys, json, pathlib, itertools; sys.path.insert(0, 'outils')
import numpy as np, voix_libre as V
D = pathlib.Path(${JSON.stringify(d)}); V.D = D; V.FICHIER = D / 'voix-libre.json'
V.ecrire_etat(etat='prete', moteur=V.MOTEUR, appareil='processeur', version='petite', modeles={'design': V.MODELES['design'], 'copie': V.MODELES['copie_petit']})
dv = D / 'comptes' / 'c' / 'videos' / 'v1'; dv.mkdir(parents=True); T = dv / 'texte_joue.txt'
for q in ('q-x', 'q-y'):
    vx = D / 'comptes' / 'c' / 'voix' / q; vx.mkdir(parents=True)
    V.ecrire_wav(vx / 'reference.wav', np.full(24000 * 3, 0.01 if q == 'q-x' else 0.02, dtype='float32'), 24000); (vx / 'reference.txt').write_text('Une phrase.', encoding='utf-8')
    (vx / 'voix.json').write_text(json.dumps({'moteur': 'qwen', 'modele': 'voxcpm2', 'id': q}), encoding='utf-8')
lus, av, sons, panne, lire = [], [], itertools.count(10), [None], lambda f: json.loads((dv / f).read_text(encoding='utf-8'))
def copie(textes, ref, txt, code='fr'):
    if panne[0] is not None and len(lus) >= panne[0]: raise panne[1]
    lus.append(textes[0]); av.append([lire('voix_libre_avancement.json')[k] for k in ('fait', 'total')] if (dv / 'voix_libre_avancement.json').exists() else None); return [(np.full(24000 * 3, next(sons) / 1000, dtype='float32'), 24000)]
V.generer_copie = copie; V.bon_morceau = lambda f, t, c, **k: (*f(), 0.95, 1); V.systeme.tour = lambda *a, **k: None
V.vers_mp3 = lambda w, m, debit='192k': pathlib.Path(m).write_bytes(pathlib.Path(w).read_bytes())
TEXTE = "Un gamin appuie sur le papier. Son père cherche encore.\\n\\nIls collent deux rideaux à chaud.\\n\\nEt là, plein de bulles d'air.\\n\\nAu mur, ça plaît pas du tout.\\n\\nToi, t'as gardé celle du gamin."
def voix(texte=None, qui='q-x', **k):
    global premier
    if texte: T.write_text(texte, encoding='utf-8')
    lus.clear(); av.clear(); (dv / 'voix.mp3').unlink(missing_ok=True)
    i = V.fabriquer(dv, qui, **k); w, sr = V.lire_wav(dv / 'voix.mp3'); S = [round(float(x), 4) for x in w[:: sr // 4] if abs(x) > 1e-3]
    return {'lus': list(lus), 'av': list(av), 'sons': [a for a, _ in itertools.groupby(S)], 'info': i, 'vitesses': V.lire_etat().get('vitesses_lecture')}
R = {}
${suite}
print(json.dumps(R, ensure_ascii=False))`], { cwd: KIT, encoding: "utf8", timeout: 100000, env: { ...process.env, PYTHONDONTWRITEBYTECODE: "1", CLAP_SANS_MODAL: "1" } });
  if (r.status) throw new Error(r.stderr.slice(-1500)); return JSON.parse(r.stdout.trim().split("\n").pop()!);
};

describe.skipIf(!numpy)("3.33 : une voix gratuite garde ses phrases déjà lues", () => {
  it("corriger un mot ne relit que sa phrase, les autres restent la même prise ; le temps annoncé ne compte que ce qui reste", () => {
    const R = joue(`R['un'] = voix(TEXTE); R['deux'] = voix(TEXTE.replace("bulles d'air", "bules d'air")); R['trois'] = voix(TEXTE.replace("bulles d'air", "bules d'air") + "\\n\\nEt c'est tout.")`);
    const n = R.un.info.morceaux; expect(n).toBeGreaterThanOrEqual(5); expect(R.un.lus).toHaveLength(n); expect(R.un.av[0]).toEqual([0, n]);
    expect(R.deux.lus).toEqual(["Et là, plein de bules d'air."]); expect(R.deux.av).toEqual([[0, 1]]); expect(R.deux.info.deja_lues).toBe(n - 1); expect(R.deux.info.morceaux).toBe(n);
    const change = R.un.sons.map((s: number, i: number) => s === R.deux.sons[i]); expect(change.filter((x: boolean) => !x)).toHaveLength(1);
    expect(R.trois.lus).toEqual(["Et c'est tout."]); expect(R.trois.sons.slice(0, n)).toEqual(R.deux.sons);
    expect(R.un.info.phrases).toHaveLength(n); expect(R.un.info.phrases[0]).toMatch(/^1\. Un gamin/);
    expect(R.trois.vitesses).toHaveLength(1);   // une seule phrase relue ne change pas la vitesse connue de cet ordinateur
  });
  it("une coupure en route : la suite reprend où la voix s'était arrêtée, sans relire le début", () => {
    const R = joue(`T.write_text(TEXTE, encoding='utf-8'); panne[:] = [3, KeyboardInterrupt()]
try: V.fabriquer(dv, 'q-x')
except KeyboardInterrupt: pass
R['avant'] = list(lus); panne[:] = [None]; R['suite'] = voix(); R['encore'] = voix()`);
    const n = R.suite.info.morceaux; expect(R.avant).toHaveLength(3); expect(R.suite.lus).toHaveLength(n - 3); expect([...R.avant, ...R.suite.lus]).toHaveLength(new Set([...R.avant, ...R.suite.lus]).size);
    expect(R.suite.av[0]).toEqual([0, n - 3]);
    expect(R.encore.lus).toHaveLength(n);   // finie, puis redemandée sans rien changer : le client veut une autre prise, tout est relu
    expect(R.encore.sons.filter((s: number) => R.suite.sons.includes(s))).toEqual([]);
  });
  it("une autre voix, un réglage changé, un fichier abîmé : la phrase est relue ; « --phrases » ne relit que celles qu'on nomme", () => {
    const R = joue(`R['un'] = voix(TEXTE); R['nommees'] = voix(relire=['2', '4']); R['autre'] = voix(qui='q-y')
f = D / 'comptes/c/voix/q-y/voix.json'; x = json.loads(f.read_text()); x['reglages'] = {'souffle': True}; f.write_text(json.dumps(x)); V.baisser_souffles = lambda w, sr, c: w
R['reglage'] = voix()
L = lire('prises/liste.json'); (dv / 'prises' / (L['cles'][1] + '.npz')).write_bytes(b'coupee'); V.systeme.ecrire_json(dv / 'prises/liste.json', {**L, 'finie': False}); R['abimee'] = voix()`.replaceAll("R['reglage'] = voix()", "R['reglage'] = voix(qui='q-y')").replaceAll("R['abimee'] = voix()", "R['abimee'] = voix(qui='q-y')"));
    const n = R.un.info.morceaux; expect(R.nommees.lus).toEqual([R.un.lus[1], R.un.lus[3]]);
    expect(R.autre.lus).toHaveLength(n); expect(R.reglage.lus).toHaveLength(n); expect(R.abimee.lus).toEqual([R.un.lus[1]]);
  });
  it("la première phrase rejouée par le client reste quand on corrige un autre mot ; « Remettre la voix d'avant » ne remet jamais un ancien texte", () => {
    const R = joue(`voix(TEXTE); (dv / 'voix-avant-rejeu.mp3').write_bytes(b'x' * 2000); (dv / 'rejeu.json').write_text('{}')
V.Prises(dv).rejouee(np.full(24000 * 2, 0.5, dtype='float32'), 24000, 0.95); R['apres'] = voix(TEXTE.replace("pas du tout", "vraiment pas")); R['reste'] = [(dv / f).exists() for f in ('voix-avant-rejeu.mp3', 'rejeu.json', 'prises/avant-rejeu.npy')]
P = V.Prises(dv); P.rejouee(np.full(24000 * 2, 0.7, dtype='float32'), 24000, 0.95); V.Prises(dv).remise(); R['remise'] = voix(TEXTE)`);
    expect(R.apres.lus).toHaveLength(1); expect(R.apres.sons[0]).toBeCloseTo(0.5, 2); expect(R.reste).toEqual([false, false, false]);
    expect(R.remise.lus).toHaveLength(1); expect(R.remise.sons[0]).toBeCloseTo(0.5, 2);
  });
  it("la même phrase dite deux fois garde deux prises ; l'extrait d'une voix ne range rien", () => {
    const R = joue(`R['un'] = voix("Un, deux, trois.\\n\\nEt pop.\\n\\nUn, deux, trois."); R['deux'] = voix("Un, deux, trois.\\n\\nEt hop.\\n\\nUn, deux, trois.")
e = D / 'comptes/c/voix/q-x'; (e / 'texte_joue.txt').write_text('Une phrase.', encoding='utf-8'); V.fabriquer(e, 'q-x'); R['extrait'] = (e / 'prises').exists()
P, l, ref = V.Prises(dv), [('q-x', 'Un.', 0.3, None)], {'q-x': (str(e / 'reference.wav'), 'Une phrase.')}; c = lambda q, **k: P.cles_de(q, l, ref, {}, 'fr', **k)
R['lecteurs'] = [c('modal') == c('cosy'), c('cosy') == c('cosy', vitesses={'q-x': 1.1}), c('cosy') == c('qwen')]`);
    expect(R.lecteurs).toEqual([true, false, false]);   // Modal et l'ordinateur : le même modèle, à la même vitesse seulement
    expect(new Set(R.un.sons).size).toBe(R.un.info.morceaux); expect(R.deux.lus).toEqual(["Et hop."]); expect(R.extrait).toBe(false);
  });
});

describe("3.33 : « --phrases » de l'outil de la voix", () => {
  const lance = (code: string) => { const r = spawnSync("python3", ["-c", `import sys, json, pathlib, tempfile; sys.path.insert(0, 'outils'); import voix, voix_libre as V
d = pathlib.Path(tempfile.mkdtemp()) / 'videos' / 'v'; d.mkdir(parents=True); (d / 'texte_joue.txt').write_text('Un. Deux.'); L = []
V.prete = lambda *a: True; V.langue_de = lambda *a, **k: 'fr'; V.fabriquer = lambda *a: L.append(list(a[1:])); voix.garde_fous = lambda *a, **k: None
${code}`], { cwd: KIT, encoding: "utf8" }); return r; };
  it("les numéros donnés, et eux seuls, sont relus ; sans l'option, rien ne change", () => {
    const r = lance(`for a in (['--phrases', '5,9'], ['--phrases', '2'], [], ['--phrases']): voix.voix_gratuite(str(d), 'q-x', [str(d), '--oui', *a])
print(json.dumps(L))`); expect(r.stderr).toBe("");
    expect(JSON.parse(r.stdout.trim().split("\n").pop()!)).toEqual([["q-x", ["5", "9"]], ["q-x", ["2"]], ["q-x"], ["q-x"]]);
  });
  it("avec une voix payante, l'outil refuse avant toute dépense", () => {
    const r = lance(`voix.gratuite = lambda *a: False; voix.appel = voix.appel_paye = lambda *a, **k: L.append('payé'); sys.argv = ['voix.py', str(d), '--oui', '--phrases', '1']
try: voix.main()
except SystemExit as x: print(json.dumps([x.code, L]))`);
    expect(r.stdout).toContain("ne marche qu'avec une voix gratuite. Rien n'a été dépensé."); expect(JSON.parse(r.stdout.trim().split("\n").pop()!)).toEqual([1, []]);
  });
});

describe("3.33 : « ou » entendu à la place de « u »", () => {
  const py = (code: string) => { const r = spawnSync("python3", ["-c", `import sys, json; sys.path.insert(0, 'outils'); import voix_libre as V\n${code}`], { cwd: KIT, encoding: "utf8" }); if (r.status) throw new Error(r.stderr); return JSON.parse(r.stdout); };
  it("« papier boule » pour « papier bulle » fait relire la phrase ; une orthographe différente du même son, non", () => {
    const r = py(`P = [("Et là, plein de bulles d'air. C'est le papier bulle !", "Et là, plein de bulles d'air. C'est le papier boule."), ("Il regarde dessus, puis il s'en va.", "Il regarde dessous, puis il s'en va."),
 ("Il voit les bulles, il réfléchit même pas.", "Il voit les boules, il réfléchit même pas."), ("Une poule traverse la cour.", "Une pull traverse la cour."),
 ("Il a plu sur la rue toute la nuit.", "Il a plus sur la rue toute la nuit."), ("Elle lui parle de ce qu'il a vu.", "Elle Louis parle de ce qu'il a vue."), ("Tout le monde voulait voir ça.", "Tout le monde voulaient voir ça.")]
print(json.dumps([[V.note_morceau(a, b, code='fr'), V.note_morceau(a, b, code='es'), V.ou_pour_u(V.mots(a), V.mots(b))] for a, b in P]))`);
    for (const x of r.slice(0, 4)) { expect(x[2]).toBe(1); expect(x[0]).toBeLessThan(0.88); expect(x[1]).toBeCloseTo(x[0] + 0.15, 5); }
    for (const x of r.slice(4)) expect(x[2]).toBe(0);
  });
  it("ce qui sonne pareil est juste : la phrase n'est plus relue pour rien ; un mot vraiment mal dit l'est toujours, et il est nommé", () => {
    // des phrases de vraies vidéos et ce que la réécoute en a écrit (mesuré le 23 décembre 2026)
    const r = py(`J = [("Du coup, ils collent deux rideaux de douche à chaud.", "Du coup, il colle deux rideaux de douche à chaud."), ("Alors ils lui trouvent plus de quatre cents usages possibles !", "Alors il lui trouve plus de 400 usages possibles."),
 ("Des petits poissons, des îles, des pyramides, des lacs…", "Des petit poisson, des il, des pyramide, des lac."), ("Sous Louis quinze, une machine jouait aux échecs.", "Sous Louis XV, une machine jouée aux échecs."),
 ("À douze kilomètres de Hawaï, il épaissit.", "À 12 km de Hawaii, il épaisse si."), ("Cinquante pour cent, à deux euros, à quatorze heures trente.", "50 %, à 2 €, à 14h30."), ("Des tonneaux vides, des œufs, un gros re-flop.", "Des tonnovides, des oeufs, un gros reflop.")]
F = [("Et là, c'est le papier bulle !", "Et là, c'est le papier boule."), ("Ils remontent vers le nord.", "Il remonte vers le."), ("Un poisson dans la cour.", "Un poison dans la cour."), ("Elle mange un dessert.", "Elle mange un désert.")]
print(json.dumps([[V.note_morceau(a, b, code='fr') for a, b in J], [V.note_morceau(a, b, code='fr') for a, b in F], [V.mal_dits(a, b, 'fr') for a, b in F], V.mal_dits(*J[0], 'fr'), V.note_morceau(*J[0])]))`);
    for (const n of r[0]) expect(n).toBeGreaterThanOrEqual(0.88);
    for (const n of r[1]) expect(n).toBeLessThan(0.88);
    expect(r[2]).toEqual([["« bulle » s'entend « boule »"], ["« nord » ne s'entend pas"], ["« poisson » s'entend « poison »"], ["« dessert » s'entend « desert »"]]);
    expect(r[3]).toEqual([]); expect(r[4]).toBeLessThan(0.88);   // avant : relue jusqu'à trois fois, bien dite
  });
  it("les sons du français : la même chose à l'oreille d'un côté, deux mots différents de l'autre", () => {
    const r = py(`import sons_francais as S
o = "elles restent|elle reste;ta tulipe|tatulip;a d n|adn;digérait|digéré;virait|virer;concluent|conclues;cet inconnu|cette inconnue;traque|trac;gens|jean;plein|plain;rocard|rauquard;remplissait d'eau|remplit ses dos;mer|mère;mère|maire;vers|verre;cent|sang;son|sont;quand|qu'en;peau|pot;voie|voix;temps|tant;hawaï|hawaii;chantent|chante;moments|moment"
n = "bulle|boule;dessus|dessous;rue|roue;poisson|poison;désert|dessert;cousin|coussin;père|pierre;chaud|cheveux;pull|poule;tes|des;il|elle;nord|nour;main|mon;bon|banc;vent|vin;jeu|jus;feu|fou;porte|port;petite|petit;grande|grand;tasse|tâche;moment|môme"
print(json.dumps([[p for p in T.split(';') if S.meme_son(*(S.mots(x) for x in p.split('|'))) != v] for T, v in ((o, True), (n, False))]))`);
    expect(r).toEqual([[], []]);
  });
});
