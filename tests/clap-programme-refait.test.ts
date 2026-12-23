// Clap 3.17 : les chaînes d'avant la règle « seulement des sujets qui ont déjà cartonné ». À la première ouverture de la
// nouvelle version, une chaîne qui tournait sans carte de la demande reçoit une fois la demande « refaire_programme » ;
// outils/programme.py remplace seulement les vidéos du programme pas encore fabriquées, par des sujets prouvés, sans rien perdre.
import { describe, it, expect } from "vitest";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const KIT = path.join(__dirname, "..", "fabrique-videos", "kit");
const lire = (f: string) => fs.readFileSync(path.join(KIT, f), "utf8");

// une chaîne d'avant 3.17 dans un dossier temporaire : programme de 8 jours commencé le 1er décembre, aujourd'hui = le 5
const DEBUT = String.raw`
import sys, json, tempfile, pathlib, datetime, copy
sys.path.insert(0, 'outils'); import comptes, demande, programme
T = pathlib.Path(tempfile.mkdtemp()); D = T / 'compte'; D.mkdir()
programme.comptes.dossier = lambda c=None: D
programme.aujourdhui = lambda: datetime.date(2026, 12, 5)
def ecrire_direct(compte, dossier, chemin, valeur):
    e = json.loads((D / 'etat.json').read_text()); e[chemin] = valeur; (D / 'etat.json').write_text(json.dumps(e, ensure_ascii=False))
programme.ecrire_etat = ecrire_direct
plan = [{'jour': j, 'heure': '18h30', 'titre': f'Ancien sujet {j}', 'format': 'Histoire', 'categorie': 'mysteres', 'style': 'dossier'} for j in range(1, 9)]
plan[0]['faite'] = 'v1'; plan[5]['faite'] = 'v6'; plan[6]['supprimee'] = True
ETAT = {'version_etat': 2, 'lancee': True, 'chaine': {'nom': 'Ma vieille chaîne'}, 'categories': ['mysteres'], 'idees': [{'id': 'i1', 'titre': 'Une idée'}],
        'videos': {'v1': {'id': 'v1', 'titre': 'Le Triangle des Bermudes expliqué', 'categorie': 'mysteres', 'publiee': '2026-12-01', 'resultats': {'vues': 900, 'reste': 75}},
                   'v6': {'id': 'v6', 'titre': 'Ancien sujet 6', 'categorie': 'mysteres'}},
        'plan_debut': '2026-12-01', 'plan': plan,
        'demandes': [{'id': 'd4', 'type': 'nouvelle_video', 'plan': 3, 'statut': 'en_cours', 'compte': 'c'}]}
(D / 'etat.json').write_text(json.dumps(ETAT, ensure_ascii=False))
(D / 'identite.json').write_text('{"accent": "#ff5500"}')
def carte(resultats=True):
    S = [{'sujet': s, 'score': 80, 'thematique': 'mysteres', 'liens': [{'url': 'https://www.youtube.com/shorts/x' + str(i), 'vues': 2_000_000}]}
         for i, s in enumerate(['Le Triangle des Bermudes', 'Le Titanic', 'Atlantide', 'Le Yeti'])] + [{'sujet': 'Sans preuve', 'score': 10, 'liens': []}]
    demande.ecrire_carte(D, {'date': '2026-12-05', 'graine': 'g', 'sujets': S})
    if resultats: demande.tenir_compte_des_resultats(D)
def entree(i, sujet, angle='un angle'):
    return {'index': i, 'titre': f'{sujet} vu autrement', 'format': 'Histoire vraie', 'categorie': 'mysteres', 'style': 'dossier',
            'preuve': {'sujet': sujet, 'liens': ['https://www.youtube.com/shorts/x'], 'pourquoi': 'des millions de vues', 'angle': angle}}
BONNES = [entree(4, 'Le Titanic'), entree(7, 'Atlantide'), entree(4 + 0, 'Le Titanic')][:2]
def essai(f):
    try: return ('ok', f())
    except SystemExit as x: return ('refus', str(x))
`;
const PY = (code: string) => JSON.parse(execFileSync("python3", ["-c", DEBUT + code], { cwd: KIT, encoding: "utf8" }).trim().split("\n").pop() as string);

describe("À la première ouverture : la demande arrive une seule fois", () => {
  it("une chaîne qui tournait sans carte la reçoit une fois ; ni une chaîne qui a sa carte, ni une chaîne pas lancée", () => {
    const r = PY(String.raw`
f = D / 'etat.json'
a = comptes.programme_refait_fichier(f, 'c'); b = comptes.programme_refait_fichier(f, 'c')
e = json.loads(f.read_text())
print(json.dumps({'a': a, 'b': b, 'n': sum(d.get('type') == 'refaire_programme' for d in e['demandes']), 'source': [d.get('source') for d in e['demandes'] if d.get('type') == 'refaire_programme'],
  'statut': e['programme_refait']['statut'], 'sauvegarde': (D / 'etat-avant-3.17.json').exists(),
  'carte': comptes.programme_a_refaire({'lancee': True}, D) if (D / 'demande.json').write_text('{}') is not None else None,
  'pas_lancee': comptes.programme_a_refaire({}, T)}))`);
    expect(r).toEqual({ a: true, b: false, n: 1, source: ["migration"], statut: "demande", sauvegarde: true, carte: false, pas_lancee: false });
  });
  it("la préparation des comptes (lancée à chaque ouverture) la demande pour chaque chaîne", () => {
    expect(lire("outils/comptes.py")).toMatch(/try: programme_refait_fichier\(D \/ 'comptes' \/ c\['id'\] \/ 'etat\.json', c\['id'\]\)/);
  });
});

describe("Seules les vidéos du programme pas encore fabriquées sont remplacées", () => {
  it("passées, faites, lancées et supprimées restent ; aujourd'hui et après sont à refaire", () => {
    expect(PY(`print(json.dumps([i for i, x in programme.a_refaire(json.loads((D / 'etat.json').read_text()))]))`)).toEqual([4, 7]);
  });
  it("3.33 : ce que le client a posé lui-même dans son programme n'est jamais remplacé, et rester dans le programme ne bloque pas le reste", () => {
    const r = PY(`e = json.loads((D / 'etat.json').read_text()); e['plan'][4]['par'] = 'toi'; (D / 'etat.json').write_text(json.dumps(e)); carte()
L = [i for i, x in programme.a_refaire(e)]; programme.refaire('c', [entree(7, 'Atlantide')]); f = json.loads((D / 'etat.json').read_text())['plan']
print(json.dumps({'L': L, 'sien': f[4], 'autre': f[7]['titre']}))`);
    expect(r.L).toEqual([7]); expect(r.sien).toMatchObject({ titre: "Ancien sujet 5", par: "toi", jour: 5 }); expect(r.autre).toBe("Atlantide vu autrement");
  });
  it("refuse sans carte prouvée, sans les résultats des vidéos notées, avec une entrée oubliée ou un sujet sans preuve", () => {
    const r = PY(String.raw`
A = essai(lambda: programme.refaire('c', BONNES))
carte(resultats=False); B = essai(lambda: programme.refaire('c', BONNES))
carte(); C = essai(lambda: programme.refaire('c', BONNES[:1]))
E = essai(lambda: programme.refaire('c', [BONNES[0], entree(7, 'Sans preuve')]))
F = essai(lambda: programme.refaire('c', [BONNES[0], entree(3, 'Le Yeti')]))
G = essai(lambda: programme.refaire('c', [entree(4, 'Le Titanic', 'pareil'), entree(7, 'Le Titanic', 'pareil')]))
print(json.dumps([A, B, C, E, F, G, json.loads((D / 'etat.json').read_text())['plan'] == ETAT['plan']]))`);
    expect(r[0][1]).toMatch(/0 sujet\(s\) prouvé/);
    expect(r[1][1]).toMatch(/--resultats/);
    expect(r[2][1]).toMatch(/les entrées 7 ne sont pas remplacées/);
    expect(r[3][1]).toMatch(/« Sans preuve » n’est pas dans la carte avec une vraie preuve/);
    expect(r[4][1]).toMatch(/l’entrée 3 n’est pas à refaire/);
    expect(r[5][1]).toMatch(/même angle/);
    expect(r[6]).toBe(true);   // rien n'est écrit après un refus
  });
  it("remplace avec des sujets prouvés, garde jour et heure, et ne perd rien", () => {
    const r = PY(String.raw`
carte(); avant = json.loads((D / 'etat.json').read_text())
phrase = programme.refaire('c', BONNES)
e = json.loads((D / 'etat.json').read_text())
gardees = all(e['plan'][i] == avant['plan'][i] for i in range(8) if i not in (4, 7))
print(json.dumps({'phrase': phrase, 'gardees': gardees, 'jour': [e['plan'][4]['jour'], e['plan'][4]['heure'], e['plan'][7]['jour']], 'titre': e['plan'][4]['titre'],
  'preuve': e['plan'][7]['preuve']['sujet'], 'avant': e['plan_avant_3_17'] == avant['plan'],
  'intact': all(e[k] == avant[k] for k in ('chaine', 'videos', 'idees', 'categories', 'plan_debut')), 'identite': (D / 'identite.json').read_text(),
  'refait': {k: e['programme_refait'][k] for k in ('statut', 'remplacees', 'gardees')}}))`);
    expect(r.phrase).toBe("Ton programme a été refait avec des sujets qui ont déjà cartonné.");
    expect(r.gardees).toBe(true);
    expect(r.jour).toEqual([5, "18h30", 8]);
    expect(r.titre).toBe("Le Titanic vu autrement");
    expect(r.preuve).toBe("Atlantide");
    expect(r.avant).toBe(true);
    expect(r.intact).toBe(true);
    expect(r.identite).toBe('{"accent": "#ff5500"}');
    expect(r.refait).toEqual({ statut: "fait", remplacees: 2, gardees: 6 });
  });
});

describe("La carte tient compte des vidéos d'avant 3.17", () => {
  it("un sujet que le titre d'une ancienne vidéo nomme est marqué traité, et la carte note qu'elle a lu les résultats", () => {
    const r = PY(String.raw`
carte(); c = demande.lire_carte(D)
s = {x['sujet']: x for x in c['sujets']}
print(json.dumps([s['Le Triangle des Bermudes'].get('traite'), s['Le Titanic'].get('traite'), s['Le Titanic'].get('ajustement'), c.get('resultats', {}).get('videos_notees')]))`);
    expect(r).toEqual([["v1"], null, 5, 1]);
  });
});

describe("Clap le fait seul, et le client le lit", () => {
  it("le serveur connaît la demande et lui donne les règles du programme", () => {
    const s = lire("app/serveur.mjs");
    expect(s).toMatch(/refaire_programme: \[\.\.\.IDEES, 'auto'\]/);
    expect(s).toMatch(/refaire_programme: \['prolonger_programme'\]/);
  });
  it("CLAUDE.md et la recette disent quoi faire, et ce qui ne bouge jamais", () => {
    const c = lire("CLAUDE.md");
    expect(c).toMatch(/\| `refaire_programme` \|/);
    expect(c).toMatch(/le nom, l'identité visuelle, les idées, les vidéos \(publiées ou non\) et leurs chiffres restent tels quels/);
    expect(c).toMatch(/Ton programme a été refait avec des sujets qui ont déjà cartonné\./);
    expect(lire("recettes/demande.md")).toMatch(/### Les chaînes d'avant 3\.17/);
  });
  it("la page montre la phrase sur le programme, et ce que Clap fait pendant la recherche", () => {
    const p = lire("app/page.html");
    expect(p).toMatch(/refaire_programme: 'Je cherche ce qui cartonne déjà sur tes sujets'/);
    expect(p).toMatch(/pr\?\.statut === 'fait' && pr\.phrase/);
  });
});

describe("Ce que l'essai sur une vraie ancienne chaîne a appris (10 décembre 2026)", () => {
  it("une vidéo déjà faite qui reprenait une démonstration de Clap ne bloque plus le programme refait (elle n'est plus une proposition)", () => {
    const r = execFileSync("python3", ["-c", String.raw`
import sys, json; sys.argv = ['etat.py']; sys.path.insert(0, 'outils'); import etat
P = [{'titre': 'Tchernobyl posé sur Paris', 'style': 'cheztoi', 'faite': 'v1'}, {'titre': 'Le dessert de Noël de chaque pays', 'style': 'chaquepays', 'supprimee': True},
     {'titre': 'Tchernobyl posé sur Paris', 'style': 'cheztoi'}]
print(json.dumps([len(etat.propositions_prises('plan', P)), len(etat.pays_mal_proposes('plan', P[:2]))]))`], { cwd: KIT, encoding: "utf8" });
    expect(JSON.parse(r.trim().split("\n").pop() as string)).toEqual([1, 0]);
  });
  it("Clap ne modifie jamais ses propres outils, sa page ni ses recettes : il le dit au lieu de les corriger", () => {
    const deny: string[] = JSON.parse(lire(".claude/settings.json")).permissions.deny;
    for (const d of ["outils", "app", "recettes", "modules"]) expect(deny).toContain(`Edit(./${d}/**)`);
    expect(deny).toContain("Edit(./CLAUDE.md)");
    expect(lire("CLAUDE.md")).toMatch(/\*\*Tu ne modifies jamais Clap lui-même\*\*/);
  });
});
