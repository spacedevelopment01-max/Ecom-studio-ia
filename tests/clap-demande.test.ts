// Clap 3.17 : la carte de la demande (outils/demande.py). Sans réseau : les réponses de Wikipédia et de YouTube sont simulées.
import { describe, it, expect } from "vitest";
import { execFileSync } from "node:child_process";
import { join } from "node:path";

const KIT = join(__dirname, "..", "fabrique-videos", "kit");

// Le début commun : un dossier de compte temporaire, un cache temporaire, aucune attente réelle, et un faux Wikipédia.
const DEBUT = String.raw`
import sys, json, tempfile, pathlib, urllib.parse, datetime, io, contextlib
sys.path.insert(0, 'outils'); import demande
T = pathlib.Path(tempfile.mkdtemp())
demande.CACHE = T / 'cache'; demande.PAUSE = 0
ATTENTES, APPELS = [], []
demande.dormir = lambda s: ATTENTES.append(s)
demande.cle_youtube = lambda: None
D = T / 'compte'; D.mkdir()
demande.dossier_compte = lambda c: D
FR = {'Affaire Dutroux': 41000, 'Petit sujet': 120, 'Jeffrey Epstein': 30000}
EN = {'Marc Dutroux': 12000, 'Jeffrey Epstein': 500000}
LIENS = {'Affaire Dutroux': 'Marc Dutroux'}
PANNE = {}
def faux(url):
    APPELS.append(url)
    u = urllib.parse.urlsplit(url); q = dict(urllib.parse.parse_qsl(u.query))
    for morceau, x in list(PANNE.items()):
        if morceau in url:
            e = x() if callable(x) else x
            if e: raise e
    if 'pageviews' in u.path:
        p = u.path.split('/'); titre = urllib.parse.unquote(p[-4]).replace('_', ' ')
        table = FR if p[-7].startswith('fr') else EN
        if titre not in table: raise demande.ErreurReseau('absent', 404)
        return {'items': [{'views': table[titre]}] * 3}
    if q.get('list') == 'search':
        table = FR if u.netloc.startswith('fr') else EN
        t = next((k for k in table if k.lower() == q['srsearch'].lower()), None)
        return {'query': {'search': [{'title': t}] if t else []}}
    if q.get('prop') == 'langlinks':
        t = LIENS.get(q['titles'])
        return {'query': {'pages': [{'langlinks': [{'title': t}]} if t else {}]}}
    raise demande.ErreurReseau('adresse inconnue', 500)
demande.obtenir = faux
def sortie(*args):
    f = io.StringIO()
    with contextlib.redirect_stdout(f): demande.main(list(args))
    return f.getvalue()
`;
const PY = (code: string) => execFileSync("python3", ["-c", DEBUT + code], { cwd: KIT, encoding: "utf8" });
const PYJ = (code: string) => JSON.parse(PY(code).trim().split("\n").pop() as string);

describe("Clap 3.17 : la carte de la demande", () => {
  it("l'aide est en français, sans un mot d'anglais", () => {
    const aide = execFileSync("python3", ["outils/demande.py", "--aide"], { cwd: KIT, encoding: "utf8" });
    expect(aide).toContain("La carte de la demande");
    expect(aide).toContain("--sujets");
    expect(aide).toContain("Gratuit");
    for (const mot of ["usage", "help", "optional", "arguments", "default"]) expect(aide.toLowerCase()).not.toContain(mot);
  });

  it("le score monte avec les vues, et le mot suit le score", () => {
    const r = PYJ(`
L = []
for v in (0, 100, 1000, 10000, 100000, 1000000):
    L.append(demande.noter({'wikipedia': {'fr': {'titre': 'x', 'vues_mois': v}, 'en': None}})['score'])
print(json.dumps({'L': L, 'n': [demande.niveau(x) for x in (80, 70, 50, 45, 30, 25, 10)]}))`);
    for (let i = 1; i < r.L.length; i++) expect(r.L[i]).toBeGreaterThanOrEqual(r.L[i - 1]);
    expect(r.L[5]).toBe(100);
    expect(r.L[0]).toBe(0);
    expect(r.n).toEqual(["très forte", "très forte", "forte", "forte", "moyenne", "moyenne", "faible"]);
  });

  it("mesure Wikipédia en français et en anglais (lien entre langues), et écrit la ligne en français", () => {
    const r = PYJ(`
s = sortie('--compte', 'x', '--sujets', '["Affaire Dutroux", "Jeffrey Epstein", "Petit sujet"]')
c = json.loads((D / 'demande.json').read_text(encoding='utf-8'))
print(json.dumps({'s': s, 'c': c}))`);
    const dut = r.c.sujets.find((e: any) => e.sujet === "Affaire Dutroux");
    expect(dut.wikipedia.fr).toEqual({ titre: "Affaire Dutroux", vues_mois: 41000 });
    expect(dut.wikipedia.en).toEqual({ titre: "Marc Dutroux", vues_mois: 12000 });
    expect(dut.score).toBeGreaterThanOrEqual(70);
    expect(dut.niveau).toBe("très forte");
    expect(dut.sources.some((u: string) => u.includes("wikimedia.org/api/rest_v1/metrics/pageviews"))).toBe(true);
    expect(r.s).toContain("Affaire Dutroux : ");
    expect(r.s).toContain("très forte (Wikipédia : 41 000 vues par mois en français, 12 000 en anglais)");
    const petit = r.c.sujets.find((e: any) => e.sujet === "Petit sujet");
    expect(petit.score).toBeLessThan(dut.score);
    // le plus fort passe toujours avant le plus faible, et chaque sujet a son rang
    const rangs = r.c.sujets.map((e: any) => e.rang);
    expect(rangs).toEqual([1, 2, 3]);
    expect(r.c.sujets[2].sujet).toBe("Petit sujet");
  });

  it("un sujet sans aucun signal a un score bas, sans planter", () => {
    const r = PYJ(`
L = demande.mesurer(D, ['Sujet que personne ne connaît'])
print(json.dumps({'e': L[0], 'vide': demande.noter({})['score']}))`);
    expect(r.e.score).toBeLessThan(25);
    expect(r.e.niveau).toBe("faible");
    expect(r.e.wikipedia.fr).toEqual({ titre: null, vues_mois: 0 });
    expect(r.vide).toBe(0);
  });

  it("une erreur réseau est rangée dans erreurs sans rien arrêter", () => {
    const r = PYJ(`
PANNE['en.wikipedia.org'] = demande.ErreurReseau('serveur injoignable')
PANNE['en.wikipedia/all-access'] = demande.ErreurReseau('pas de réponse à temps')
PANNE['Jeffrey'] = RuntimeError('panne inattendue')
L = demande.mesurer(D, ['Affaire Dutroux', 'Jeffrey Epstein'])
print(json.dumps(L))`);
    const dut = r.find((e: any) => e.sujet === "Affaire Dutroux");
    expect(dut.wikipedia.fr.vues_mois).toBe(41000);
    expect(dut.wikipedia.en).toBeNull();
    expect(dut.erreurs.join(" ")).toContain("Wikipédia en anglais");
    expect(dut.score).toBeGreaterThan(0);
    const ep = r.find((e: any) => e.sujet === "Jeffrey Epstein");
    expect(ep.erreurs.length).toBeGreaterThan(0);
    expect(ep.erreurs.join(" ")).toContain("erreur réseau");
  });

  it("la carte se fusionne, et un sujet de moins de 7 jours n'est pas remesuré", () => {
    const r = PYJ(`
j0 = datetime.date(2026, 12, 1)
demande.mesurer(D, ['Affaire Dutroux'], aujourdhui=j0)
FR['Affaire Dutroux'] = 99999
demande.MEMOIRE.clear(); import shutil; shutil.rmtree(demande.CACHE, ignore_errors=True)
avant = len(APPELS)
L = demande.mesurer(D, ['Affaire Dutroux', 'Jeffrey Epstein'], aujourdhui=j0 + datetime.timedelta(days=3))
appels_dutroux = [u for u in APPELS[avant:] if 'Dutroux' in u]
c1 = json.loads((D / 'demande.json').read_text(encoding='utf-8'))
L2 = demande.mesurer(D, ['Affaire Dutroux'], aujourdhui=j0 + datetime.timedelta(days=8))
c2 = json.loads((D / 'demande.json').read_text(encoding='utf-8'))
forcer = demande.mesurer(D, ['Jeffrey Epstein'], forcer=True, aujourdhui=j0 + datetime.timedelta(days=3))
print(json.dumps({'L': L, 'appels': appels_dutroux, 'c1': c1, 'c2': c2, 'forcer': forcer[0]['deja_mesure']}))`);
    expect(r.appels).toEqual([]);
    expect(r.L.find((e: any) => e.sujet === "Affaire Dutroux").deja_mesure).toBe(true);
    expect(r.L.find((e: any) => e.sujet === "Jeffrey Epstein").deja_mesure).toBe(false);
    expect(r.c1.sujets.map((e: any) => e.sujet).sort()).toEqual(["Affaire Dutroux", "Jeffrey Epstein"]);
    expect(r.c1.sujets.find((e: any) => e.sujet === "Affaire Dutroux").wikipedia.fr.vues_mois).toBe(41000);
    expect(r.c1.sujets.some((e: any) => "deja_mesure" in e)).toBe(false);
    const d2 = r.c2.sujets.find((e: any) => e.sujet === "Affaire Dutroux");
    expect(d2.date).toBe("2026-12-09");
    expect(d2.wikipedia.fr.vues_mois).toBe(99999);
    expect(r.c2.sujets.length).toBe(2);
    expect(r.forcer).toBe(false);
  });

  it("la clé YouTube sert aux appels mais n'apparaît jamais dans la sortie, la carte ni le cache", () => {
    const r = PYJ(`
CLE = 'CLE-SECRETE-123'
demande.cle_youtube = lambda: CLE
ancien = faux
def faux_yt(url):
    if 'googleapis.com/youtube/v3/search' in url:
        APPELS.append(url)
        return {'pageInfo': {'totalResults': 800}, 'items': [{'id': {'videoId': f'v{i}'}, 'snippet': {'channelId': f'c{i % 7}'}} for i in range(20)]}
    if 'googleapis.com/youtube/v3/videos' in url:
        APPELS.append(url)
        if 'Epstein' in url or 'v0,' not in url: pass
        return {'items': [{'statistics': {'viewCount': str(1000 * (i + 1))}} for i in range(20)]}
    return ancien(url)
demande.obtenir = faux_yt
s = sortie('--compte', 'x', '--sujets', '["Affaire Dutroux"]')
sj = sortie('--compte', 'x', '--voir', '--json')
# une panne YouTube dont le message contiendrait la clé
def panne(url):
    if 'googleapis' in url: raise demande.ErreurReseau('refus pour ' + url, 403)
    return faux(url)
demande.obtenir = panne
s2 = sortie('--compte', 'x', '--sujets', '["Jeffrey Epstein"]', '--forcer')
carte = (D / 'demande.json').read_text(encoding='utf-8')
cache = ' '.join(f.read_text(encoding='utf-8') for f in pathlib.Path(demande.CACHE).glob('*.json'))
yt = [u for u in APPELS if 'googleapis' in u]
e = json.loads(carte)['sujets']
print(json.dumps({'tout': s + sj + s2 + carte + cache, 'avec_cle': all('key=CLE-SECRETE-123' in u for u in yt), 'n': len(yt),
  'videos': next(x for x in e if x['sujet'] == 'Affaire Dutroux')['videos'], 'cache_yt': 'googleapis' in cache,
  'err': next(x for x in e if x['sujet'] == 'Jeffrey Epstein')['erreurs']}))`);
    expect(r.n).toBeGreaterThanOrEqual(2);
    expect(r.avec_cle).toBe(true);
    expect(r.tout).not.toContain("CLE-SECRETE-123");
    expect(r.cache_yt).toBe(true);
    expect(r.videos).toEqual({ videos: 800, createurs: 7, vues_mediane: 10500, source: "YouTube" });
    expect(r.err.join(" ")).toContain("YouTube");
  });

  it("sans clé YouTube, aucun appel à YouTube", () => {
    const r = PYJ(`
demande.mesurer(D, ['Affaire Dutroux'])
print(json.dumps([u for u in APPELS if 'googleapis' in u]))`);
    expect(r).toEqual([]);
  });

  it("429 : une seule nouvelle tentative (attente plafonnée à 10 s), puis Wikipédia est laissée de côté et la sortie le dit", () => {
    const r = PYJ(`
PANNE['wikipedia.org'] = lambda: demande.ErreurReseau('trop de demandes', 429, 60)
s = sortie('--compte', 'x', '--sujets', '["Affaire Dutroux", "Jeffrey Epstein"]', '--videos', '{"Jeffrey Epstein": {"videos": 40}}')
c = json.loads((D / 'demande.json').read_text(encoding='utf-8'))
print(json.dumps({'s': s, 'n': len(APPELS), 'att': ATTENTES, 'c': c}))`);
    expect(r.n).toBe(2);
    expect(Math.max(...r.att)).toBe(10);
    expect(r.s).toContain("Wikipédia a refusé de répondre pour l’instant : mesure faite sans elle");
    for (const e of r.c.sujets) {
      expect(e.erreurs).toContain("Wikipédia a refusé de répondre pour l’instant : mesure faite sans elle");
      expect(e.wikipedia).toEqual({ fr: null, en: null });
    }
    // l'autre signal continue de compter
    expect(r.c.sujets.find((e: any) => e.sujet === "Jeffrey Epstein").score).toBeGreaterThan(0);
  });

  it("429 puis réponse : la deuxième tentative suffit, avec l'attente indiquée", () => {
    const r = PYJ(`
fois = {'n': 0}
def une_fois():
    fois['n'] += 1
    if fois['n'] == 1: return demande.ErreurReseau('trop de demandes', 503, 3)
    PANNE.clear(); return None
PANNE['fr.wikipedia.org'] = une_fois
L = demande.mesurer(D, ['Affaire Dutroux'])
print(json.dumps({'e': L[0], 'att': ATTENTES}))`);
    expect(r.att).toContain(3);
    expect(r.e.erreurs).toEqual([]);
    expect(r.e.wikipedia.fr.vues_mois).toBe(41000);
  });

  it("les réponses gardées sont relues sans appel (mémoire et disque), 7 jours", () => {
    const r = PYJ(`
demande.mesurer(D, ['Affaire Dutroux'])
n1 = len(APPELS); fichiers = len(list(pathlib.Path(demande.CACHE).glob('*.json')))
demande.MEMOIRE.clear()
demande.mesurer(D, ['Affaire Dutroux'], forcer=True)
n2 = len(APPELS)
# une réponse de plus de 7 jours est redemandée
for f in pathlib.Path(demande.CACHE).glob('*.json'):
    c = json.loads(f.read_text(encoding='utf-8')); c['quand'] -= 8 * 86400; f.write_text(json.dumps(c), encoding='utf-8')
demande.MEMOIRE.clear()
demande.mesurer(D, ['Affaire Dutroux'], forcer=True)
print(json.dumps({'n1': n1, 'n2': n2, 'n3': len(APPELS), 'f': fichiers}))`);
    expect(r.n1).toBeGreaterThan(0);
    expect(r.f).toBe(r.n1);
    expect(r.n2).toBe(r.n1);
    expect(r.n3).toBe(2 * r.n1);
  });

  it("les preuves de Clap se rangent sans doublon d'adresse, une vue inconnue reste null, et font monter le score", () => {
    const r = PYJ(`
p1 = {'videos': 40, 'createurs': 25, 'liens': [
  {'url': 'https://www.youtube.com/watch?v=a', 'titre': 'A', 'vues': 1200000, 'langue': 'fr', 'plateforme': 'youtube'},
  {'url': 'https://www.tiktok.com/@x/video/1', 'titre': 'B', 'vues': None, 'langue': 'fr', 'plateforme': 'tiktok'},
  {'url': 'pas une adresse', 'titre': 'C'}],
  'chaines': ['Chaîne Un'], 'angles_pris': ['le récit chronologique'], 'langues': ['fr', 'en']}
p2 = {'liens': [{'url': 'https://www.youtube.com/watch?v=a', 'titre': 'A', 'vues': None, 'plateforme': 'youtube'},
  {'url': 'https://www.instagram.com/p/z', 'titre': 'D', 'vues': 300000, 'plateforme': 'instagram'},
  {'url': 'https://exemple.fr/z', 'titre': 'E', 'vues': 5, 'plateforme': 'blog'}],
  'chaines': ['chaîne un', 'Chaîne Deux'], 'angles_pris': ['les erreurs de l’enquête'], 'langues': ['FR', 'es']}
sans = demande.mesurer(D, ['Petit sujet'])[0]['score']
demande.mesurer(D, [], {'Petit sujet': p1}, thematique='crimes')
e = demande.mesurer(D, ['petit sujet'], {'Petit Sujet': p2})[0]
print(json.dumps({'sans': sans, 'e': e}))`);
    const e = r.e;
    expect(e.sujet).toBe("Petit sujet");
    expect(e.thematique).toBe("crimes");
    expect(e.liens.map((l: any) => l.url)).toEqual([
      "https://www.youtube.com/watch?v=a", "https://www.tiktok.com/@x/video/1", "https://www.instagram.com/p/z", "https://exemple.fr/z"]);
    expect(e.liens[0].vues).toBe(1200000);
    expect(e.liens[1].vues).toBeNull();
    expect(e.liens[3].plateforme).toBe("autre");
    expect(e.chaines).toEqual(["Chaîne Un", "Chaîne Deux"]);
    expect(e.angles_pris).toEqual(["le récit chronologique", "les erreurs de l’enquête"]);
    expect(e.langues).toEqual(["fr", "en", "es"]);
    expect(e.videos).toMatchObject({ videos: 40, createurs: 25, source: "recherche de Clap" });
    expect(e.remarques).toEqual(["un lien sans adresse web valable a été ignoré"]);
    expect(e.erreurs).toEqual([]);
    expect(e.score).toBeGreaterThan(r.sans);
    // plus de liens à succès, plus de vues connues : le score monte
    const s = PYJ(`
b = {'wikipedia': {'fr': {'titre': 'x', 'vues_mois': 500}, 'en': None}, 'liens': [{'url': 'https://a', 'vues': 150000}]}
c = {'wikipedia': b['wikipedia'], 'liens': b['liens'] + [{'url': 'https://b', 'vues': 2000000}, {'url': 'https://c', 'vues': 900000}]}
print(json.dumps([demande.noter(b)['score'], demande.noter(c)['score']]))`);
    expect(s[1]).toBeGreaterThan(s[0]);
  });

  it("prouve() rend l'entrée seulement si une VIDÉO a cartonné (100 000 vues lues, ou YouTube mesuré) : ni Wikipédia ni des liens sans vues", () => {
    const r = PYJ(`
FR['Sujet moyen'] = 150000
demande.mesurer(D, ['Affaire Dutroux', 'Petit sujet', 'Sujet moyen', 'Sujet obscur'])
a = demande.prouve(D, 'affaire  DUTROUX !')   # 41 000 lectures Wikipédia : intéresse, ne prouve pas
c = demande.prouve(D, 'Sujet moyen')          # 150 000 lectures : pas plus
demande.mesurer(D, [], {'Sujet obscur': {'videos': 40, 'createurs': 25}})
d = demande.prouve(D, 'Sujet obscur')         # des nombres de vidéos sans vues : non
demande.mesurer(D, [], {'Petit sujet': {'liens': [{'url': f'https://www.tiktok.com/@a/video/{i}', 'vues': None} for i in range(5)]}})
f = demande.prouve(D, 'Pétit sujet')          # 5 liens sans vues : non
demande.mesurer(D, [], {'Petit sujet': {'liens': [{'url': 'https://www.tiktok.com/@a/video/9', 'vues': 90000}]}})
f2 = demande.prouve(D, 'Pétit sujet')         # 90 000 vues : pas encore
demande.mesurer(D, [], {'Petit sujet': {'liens': [{'url': 'https://www.tiktok.com/@a/video/3', 'vues': 250000}]}})
h = demande.prouve(D, 'Pétit sujet')          # une vidéo à 250 000 vues : preuve
g = demande.prouve(D, 'Sujet absent')
e = {'liens': [], 'youtube': {'createurs': 12, 'vues_mediane': 80000}}
y1 = demande.a_une_preuve(e)                  # mesuré par YouTube lui-même : preuve
y2 = demande.a_une_preuve({'youtube': {'createurs': 12, 'vues_mediane': 8000}})
y3 = demande.a_une_preuve({'videos': {'createurs': 12, 'vues_mediane': 80000}})   # écrit par Clap, pas mesuré : non
print(json.dumps([a, c, d, f, f2, h and h['sujet'], g, y1, y2, y3]))`);
    expect(r).toEqual([null, null, null, null, null, "Petit sujet", null, true, false, false]);
  });

  it("--resultats : une thématique qui garde bien monte, une qui garde mal baisse, et un sujet traité reste marqué", () => {
    const r = PYJ(`
FR['Énigme du Mary Celeste'] = 41000
demande.mesurer(D, ['Affaire Dutroux'], thematique='crimes')
demande.mesurer(D, ['Énigme du Mary Celeste'], thematique='enigmes')
demande.mesurer(D, ['Jeffrey Epstein'], thematique='autre')
etat = {'videos': {
  'v1': {'categorie': 'crimes', 'resultats': {'reste': '78 %'}, 'preuve': {'sujet': 'affaire dutroux'}},
  'v2': {'categorie': 'crimes', 'resultats': {'reste': 74}},
  'v3': {'categorie': 'enigmes', 'resultats': {'reste': '41'}},
  'v4': {'categorie': 'autre', 'resultats': {'reste': 60}}}}
(D / 'etat.json').write_text(json.dumps(etat), encoding='utf-8')
s = sortie('--compte', 'x', '--resultats')
c1 = json.loads((D / 'demande.json').read_text(encoding='utf-8'))
demande.tenir_compte_des_resultats(D)
c2 = json.loads((D / 'demande.json').read_text(encoding='utf-8'))
print(json.dumps({'s': s, 'c1': c1, 'c2': c2}))`);
    const get = (c: any, n: string) => c.sujets.find((e: any) => e.sujet === n);
    const dut = get(r.c1, "Affaire Dutroux");
    expect(dut.score).toBe(Math.min(100, dut.score_mesure + 5));
    expect(dut.ajuste).toContain("crimes");
    expect(dut.ajuste).toContain("76 %");
    expect(dut.traite).toEqual(["v1"]);
    const en = get(r.c1, "Énigme du Mary Celeste");
    expect(en.score).toBe(en.score_mesure - 5);
    expect(en.ajuste).toContain("mal gardé");
    const ep = get(r.c1, "Jeffrey Epstein");
    expect(ep.score).toBe(ep.score_mesure);
    expect(ep.ajuste).toBeUndefined();
    expect(ep.traite).toBeUndefined();
    // relancé, l'ajustement ne s'additionne pas
    expect(get(r.c2, "Énigme du Mary Celeste").score).toBe(en.score);
    expect(r.s).toContain("déjà traité par : v1");
  });

  it("chaque chaîne a sa graine, gardée pour toujours, et son ordre : les forts toujours avant les faibles", () => {
    const r = PYJ(`
demande.mesurer(D, ['Affaire Dutroux'])
g1 = json.loads((D / 'demande.json').read_text(encoding='utf-8'))['graine']
demande.mesurer(D, ['Jeffrey Epstein', 'Petit sujet'])
g2 = json.loads((D / 'demande.json').read_text(encoding='utf-8'))['graine']
noms = [f'Sujet {i}' for i in range(12)]
sujets = [{'sujet': n, 'score': [92, 88, 80, 77, 75, 71, 60, 58, 50, 31, 20, 5][i]} for i, n in enumerate(noms)]
ordres = [[e['sujet'] for e in demande.ordre_chaine({'graine': g, 'sujets': sujets})] for g in ('a1', 'a1', 'b2', 'c3', 'd4', 'e5')]
tranches_ok = True
for g in range(40):
    o = demande.ordre_chaine({'graine': str(g), 'sujets': sujets})
    t = [e['score'] // demande.TRANCHE for e in o]
    tranches_ok = tranches_ok and t == sorted(t, reverse=True)
voir = sortie('--compte', 'x', '--voir')
print(json.dumps({'g1': g1, 'g2': g2, 'ordres': ordres, 'ok': tranches_ok, 'voir': voir}))`);
    expect(r.g1).toMatch(/^[0-9a-f]{16}$/);
    expect(r.g2).toBe(r.g1);
    expect(r.ordres[1]).toEqual(r.ordres[0]);
    expect(new Set(r.ordres.map((o: string[]) => o.join("|"))).size).toBeGreaterThan(1);
    expect(r.ok).toBe(true);
    expect(r.voir).toContain("dans l'ordre où je la prends");
    expect(r.voir.indexOf("Jeffrey Epstein")).toBeLessThan(r.voir.indexOf("Petit sujet"));
  });

  it("une thématique et une option mal écrite donnent un message clair", () => {
    const r = PY(`print(sortie('--compte', 'x', '--sujets', 'pas du json'))`);
    expect(r).toContain("--sujets attend une liste JSON");
  });
});
