// Clap 3.29, troisième relecture, côté outils (15 décembre 2026). Un essai au moins par défaut corrigé : la voix payée (clé
// absente, réponse coupée, identifiant de voix impossible, plafond du pilote à la reprise), la mise à jour (disque plein, numéro
// de programme redonné, journal abîmé, deux mises à jour de suite, retour annoncé à tort, paquet tenu par un autre programme,
// étapes sans limite de temps), la voix gratuite (installation dite « en cours » pour toujours, essai compté avant d'avoir
// commencé), le contrôle (vidéo illisible, textes de publication), les temps des sous-titres, l'effet sur la voix, et le moteur
// (raccourcis FFmpeg, essai de la 3D). Tout se joue dans des dossiers à part : rien ne s'écrit dans Clap, rien ne part sur
// le réseau (les appels sont des doublures), rien n'est payé.
import { afterAll, describe, expect, it } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";

const KIT = path.join(__dirname, "..", "fabrique-videos", "kit");
const OUTILS = path.join(KIT, "outils");
const lire = (f: string) => fs.readFileSync(path.join(KIT, f), "utf8");
const J = (x: unknown) => JSON.stringify(x);
const LIEU = fs.mkdtempSync(path.join(os.tmpdir(), "clap-329-p3-"));
afterAll(() => fs.rmSync(LIEU, { recursive: true, force: true }), 120000);
const tmp = (nom: string) => fs.mkdtempSync(path.join(LIEU, nom + "-"));
// CLAP_PORT = 9 : personne n'y répond (un Clap ouvert sur cet ordinateur ne change jamais le résultat d'un essai)
const ENV = { CLAP_SERVEUR_PID: "", CLAP_SANS_MODAL: "1", CLAP_DEMANDE: "", CLAP_PORT: "9", CLAP_VOIX_VERSION: "" };
const py = (code: string, env: Record<string, string> = {}, timeout = 120000) =>
  spawnSync("python3", ["-c", `import sys, json, os, pathlib\nsys.dont_write_bytecode = True; sys.path.insert(0, ${J(OUTILS)})\n${code}`],
    { encoding: "utf8", cwd: LIEU, env: { ...process.env, ...ENV, ...env }, timeout });
/** le dernier JSON écrit par le programme ; une erreur de Python fait échouer l'essai avec son texte */
const dernier = (r: ReturnType<typeof py>) => {
  if (r.status !== 0) throw new Error(`python (${r.status}) : ${r.stderr || r.stdout}`);
  return JSON.parse(r.stdout.trim().split("\n").pop() as string);
};

// ——————————————————————————————————————————————————————————————————————————————————————————————————————————————————
describe("3.29, relecture 3 : la voix payée (outils/voix.py), sans jamais appeler ElevenLabs", () => {
  /** un faux Clap avec une vidéo à lire, voix.py chargé, tout appel au réseau interdit sauf la doublure de l'essai */
  const VOIX = (plafond = 5) => `import io, contextlib, traceback, types, http.client, urllib.error, urllib.request, socket
os.environ.pop('ELEVENLABS_API_KEY', None)
def _interdit(*a, **k): raise AssertionError('appel au réseau interdit dans un essai')
urllib.request.urlopen = _interdit; socket.create_connection = _interdit
import voix
R = pathlib.Path(${J(tmp("voix"))}); C = R / 'donnees' / 'comptes' / 'c1'; D = C / 'videos' / 'v1'; D.mkdir(parents=True)
(C / 'etat.json').write_text(json.dumps({'pilote': {'actif': True, 'plafond_mois': ${plafond}}, 'demandes': []}), encoding='utf-8')
voix.RACINE = R; voix.gratuite = lambda d, v: False
faux = types.ModuleType('moteur'); faux.verifier = lambda rapide=False: {'ok': True}; sys.modules['moteur'] = faux
APPELS = []
class Son:
    def read(self): return b'x' * 5000
def repond(req, timeout=None): APPELS.append(req.full_url); return Son()
def lancer(*args):
    sys.argv = ['voix.py', *map(str, args)]; s = io.StringIO(); code = 0
    with contextlib.redirect_stdout(s):
        try: voix.main()
        except SystemExit as x: code = x.code if x.code is not None else 0
        except BaseException: code = 'TRACE ' + traceback.format_exc().strip().splitlines()[-1]
    return {'code': code, 'sortie': s.getvalue(), 'marque': (D / 'paiement_en_route.json').exists(), 'appels': len(APPELS)}
def note():
    f = C / 'depenses.json'
    return round(sum(x['euros_estimes'] for x in json.loads(f.read_text(encoding='utf-8'))), 2) if f.exists() else 0
(D / 'texte_joue.txt').write_text('Bonjour à tous. ' * 10, encoding='utf-8')
`;

  it("M1 : sans clé ElevenLabs, rien n'est appelé et aucune marque de paiement ne reste (avant : « un appel est resté sans réponse »)", () => {
    const r = dernier(py(VOIX() + `
a = lancer(D, '--oui'); b = lancer(D, '--oui')
print(json.dumps([a, b]))`));
    for (const x of r) {
      expect(x.code).toBe(2);
      expect(x.marque).toBe(false);
      expect(x.appels).toBe(0);
      expect(x.sortie).toContain("Clé ElevenLabs absente");
      expect(x.sortie).not.toMatch(/sans réponse|déjà été compt/);
    }
  });

  it("(4e relecture) une clé collée avec un caractère inattendu : refusée avant tout appel, sans marque ni trace d'erreur", () => {
    const r = dernier(py(VOIX() + `
urllib.request.urlopen = repond
res = []
for k in ['sk_abcé123', 'sk_abc\u00a0123', 'sk_\u201cabc\u201d', 'sk_abc 123']:
    os.environ['ELEVENLABS_API_KEY'] = k; res.append(lancer(D, '--oui'))
os.environ['ELEVENLABS_API_KEY'] = 'sk_bonne-cle_123'; res.append(lancer(D, '--oui'))
print(json.dumps(res))`));
    for (const x of r.slice(0, 4)) {
      expect(x.code).toBe(2);
      expect(x.marque).toBe(false);
      expect(x.appels).toBe(0);
      expect(x.sortie).toContain("Clé ElevenLabs illisible : elle contient un caractère inattendu. Recolle-la dans la page (Coulisses › Argent et clés). Rien n'est payé.");
    }
    // une clé normale passe, comme avant : l'appel part (la doublure répond)
    expect(r[4].appels).toBeGreaterThan(0);
    expect(r[4].sortie).not.toContain("Clé ElevenLabs illisible");
  });

  it("M1 : la marque ne s'efface que si rien n'est parti : une clé présente et une coupure, elle reste", () => {
    const r = dernier(py(VOIX() + `
os.environ['ELEVENLABS_API_KEY'] = 'fausse-cle-d-essai'
def muet(req, timeout=None): APPELS.append(req.full_url); raise urllib.error.URLError('timed out')
urllib.request.urlopen = muet
a = lancer(D, '--oui')
os.environ.pop('ELEVENLABS_API_KEY')   # la clé disparaît ensuite : la marque du premier appel ne doit pas partir pour autant
b = lancer(D, '--oui')
print(json.dumps([a, b]))`));
    expect(r[0]).toMatchObject({ code: 3, marque: true, appels: 1 });
    expect(r[1].marque).toBe(true);
    expect(r[1].appels).toBe(1);
    expect(r[1].code).not.toBe(0);
  });

  it("M2 : une réponse coupée pendant sa lecture se dit en une phrase, et la marque reste (l'appel a pu être compté)", () => {
    const r = dernier(py(VOIX() + `
os.environ['ELEVENLABS_API_KEY'] = 'fausse-cle-d-essai'
class Coupe:
    def read(self): raise http.client.IncompleteRead(b'abc', 1000)
def coupe(req, timeout=None): APPELS.append(req.full_url); return Coupe()
urllib.request.urlopen = coupe
a = lancer(D, '--oui')
urllib.request.urlopen = repond
b = lancer(D, '--oui')   # sans nouvel accord du client : rien ne repart
print(json.dumps([a, b, note(), (D / 'voix.mp3').exists()]))`));
    expect(r[0].code).toBe(3);   // une phrase et un code, jamais une trace d'erreur
    expect(r[0].sortie).toContain("ElevenLabs n'a pas répondu jusqu'au bout (réponse coupée en route) : la voix a peut-être déjà été comptée sur ton compte ElevenLabs.");
    expect(r[0].sortie).toContain("Ne pas relancer tout seul : demander à l'utilisateur.");
    expect(r[0].marque).toBe(true);    // en cas de doute, la marque reste
    expect(r[0].appels).toBe(1);
    expect(r[1].appels).toBe(1);       // jamais un deuxième appel payant tout seul
    expect(r[1].code).not.toBe(0);
    expect(r[1].marque).toBe(true);
    expect(r[3]).toBe(false);
  });

  it("M2 : un identifiant de voix impossible (espace, accent) n'appelle rien et ne laisse aucune marque ; un vrai identifiant passe", () => {
    const r = dernier(py(VOIX() + `
os.environ['ELEVENLABS_API_KEY'] = 'fausse-cle-d-essai'
urllib.request.urlopen = repond
a = lancer(D, '--oui', '--voix', 'Ma Voix é')
b = lancer(D, '--oui', '--voix', 'MBIQRZjHPU6xEjGuB3b8')
print(json.dumps([a, b, APPELS, (D / 'voix.mp3').exists(), note() > 0]))`));
    expect(r[0].code).toBe(3);
    expect(r[0].sortie).toContain("L'identifiant de cette voix n'est pas celui d'une voix ElevenLabs (« Ma Voix é ») : je n'appelle pas ElevenLabs. Rien n'a été dépensé.");
    expect(r[0].marque).toBe(false);
    expect(r[0].appels).toBe(0);
    // la règle ne gêne aucune vraie voix : l'appel part, le son est rangé, la dépense notée, la marque retirée
    expect(r[1].code).toBe(0);
    expect(r[1].marque).toBe(false);
    expect(r[2]).toHaveLength(1);
    expect(r[2][0]).toMatch(/\/text-to-speech\/MBIQRZjHPU6xEjGuB3b8/);
    expect(r[3]).toBe(true);
    expect(r[4]).toBe(true);
  });

  it("M3 : à la reprise d'une longue voix coupée, le plafond du pilote ne recompte pas les morceaux déjà payés", () => {
    const r = dernier(py(VOIX(2) + `
os.environ['ELEVENLABS_API_KEY'] = 'fausse-cle-d-essai'
(D / 'texte_joue.txt').write_text('Voici une phrase assez longue pour remplir le texte de la voix. ' * 90, encoding='utf-8')
n = {'k': 0}
def coupe_au_deuxieme(req, timeout=None):
    n['k'] += 1; APPELS.append(req.full_url)
    if n['k'] == 2: raise urllib.error.URLError('timed out')
    return Son()
urllib.request.urlopen = coupe_au_deuxieme
voix.assembler = lambda dossier, liste: (dossier / 'voix.mp3').write_bytes(b'y' * 9000)
a = lancer(D, '--oui', '--pilote'); na = note(); morceaux = len(list(D.glob('morceau_*.mp3')))
b = lancer(D, '--oui', '--pilote')                 # la marque est là : rien ne repart
(D / 'paiement_en_route.json').unlink()            # ce que fait le serveur quand le client donne un nouvel accord
c = lancer(D, '--oui', '--pilote'); nc = note()
print(json.dumps({'a': a, 'na': na, 'morceaux': morceaux, 'b': b, 'c': c, 'nc': nc, 'voix': (D / 'voix.mp3').exists()}))`));
    expect(r.a.code).toBe(3);
    expect(r.a.sortie).toContain("Dans le plafond du pilote : 0.00 € + 1.73 € sur 2.00 €");
    expect(r.a.marque).toBe(true);     // le deuxième appel est resté sans réponse : la marque reste
    expect(r.a.appels).toBe(2);
    expect(r.morceaux).toBe(1);
    expect(r.na).toBe(0.75);           // le premier morceau, payé et noté
    expect(r.b.appels).toBe(2);        // sans nouvel accord, aucun appel
    expect(r.b.code).not.toBe(0);
    // avec l'accord : 0,75 € déjà dépensés + 0,98 € qui restent, sous le plafond de 2 € (avant : 0,75 + 1,73, refusé à tort)
    expect(r.c.sortie).toContain("Dans le plafond du pilote : 0.75 € + 0.98 € sur 2.00 €");
    expect(r.c.sortie).not.toContain("Plafond du pilote atteint");
    expect(r.c.code).toBe(0);
    expect(r.c.appels).toBe(4);        // les deux morceaux qui manquaient, jamais le premier une deuxième fois
    expect(r.nc).toBe(1.73);           // le prix de la voix, payé une seule fois
    expect(r.c.marque).toBe(false);
    expect(r.voix).toBe(true);
  });

  it("M3 : pareil pour un sketch à plusieurs voix, payé par morceaux de 7 répliques", () => {
    const r = dernier(py(VOIX(1) + `
os.environ['ELEVENLABS_API_KEY'] = 'fausse-cle-d-essai'
(D / 'dialogue.json').write_text(json.dumps([{'voix': 'voixA' if i % 2 else 'voixB', 'texte': ('Réplique numéro %02d. ' % i) * 10} for i in range(15)]), encoding='utf-8')
n = {'k': 0}
def coupe_au_deuxieme(req, timeout=None):
    n['k'] += 1; APPELS.append(req.full_url)
    if n['k'] == 2: raise urllib.error.URLError('timed out')
    return Son()
urllib.request.urlopen = coupe_au_deuxieme
voix.assembler = lambda dossier, liste: (dossier / 'voix.mp3').write_bytes(b'y' * 9000)
a = lancer(D, '--oui', '--pilote'); na = note()
(D / 'paiement_en_route.json').unlink()            # le nouvel accord du client
c = lancer(D, '--oui', '--pilote'); nc = note()
print(json.dumps({'a': a, 'na': na, 'c': c, 'nc': nc, 'voix': (D / 'voix.mp3').exists(), 'restes': len(list(D.glob('morceau_*')))}))`));
    expect(r.a.sortie).toContain("Dialogue : 15 répliques, 3000 caractères, en 3 morceaux. Prix estimé : environ 0.90 €.");
    expect(r.a.sortie).toContain("Dans le plafond du pilote : 0.00 € + 0.90 € sur 1.00 €");
    expect(r.a).toMatchObject({ code: 3, marque: true, appels: 2 });
    expect(r.na).toBe(0.42);
    expect(r.c.sortie).toContain("Morceau 0 déjà reçu");
    expect(r.c.sortie).toContain("Dans le plafond du pilote : 0.42 € + 0.48 € sur 1.00 €");   // avant : 0,42 + 0,90, refusé à tort
    expect(r.c).toMatchObject({ code: 0, marque: false, appels: 4 });
    expect(r.nc).toBe(0.9);
    expect(r.voix).toBe(true);
    expect(r.restes).toBe(0);
  });

  it("M3 : le plafond refuse toujours ce qui le dépasse vraiment (l'exigence n'a pas baissé)", () => {
    const r = dernier(py(VOIX(1) + `
os.environ['ELEVENLABS_API_KEY'] = 'fausse-cle-d-essai'
(D / 'texte_joue.txt').write_text('Voici une phrase assez longue pour remplir le texte de la voix. ' * 90, encoding='utf-8')
urllib.request.urlopen = repond
print(json.dumps(lancer(D, '--oui', '--pilote')))`));
    expect(r.code).toBe(4);
    expect(r.sortie).toContain("Plafond du pilote atteint");
    expect(r.appels).toBe(0);
    expect(r.marque).toBe(false);
  });
});

// ——————————————————————————————————————————————————————————————————————————————————————————————————————————————————
describe("3.29, relecture 3 : ce que la mise à jour ne touche jamais, même avec une liste d'anciens fichiers abîmée", () => {
  it("un chemin écrit de travers (autre barre, majuscules, « ./ », « .. », lettre de disque) reste gardé ; les fichiers de Clap ne le sont pas", () => {
    const r = py(`
import mise_a_jour as M
gardes = ['donnees/etat.json', 'donnees', 'Donnees/etat.json', '.\\\\donnees\\\\etat.json', './donnees/etat.json', 'donnees//etat.json', 'SYSTEME/python/python.exe',
          'moteur\\\\node_modules\\\\x.js', '../ailleurs.txt', 'app/../../ailleurs.txt', 'C:/Users/x/fichier.txt', '', '/', 'modules/pub/x.py']
libres = ['app/serveur.mjs', 'outils/voix.py', 'VERSION', 'moteur/src/Root.tsx', 'donnees.txt', 'lanceurs/lanceur.ps1']
print(json.dumps({'gardes': [M.garde(x) for x in gardes], 'libres': [M.garde(x) for x in libres]}))`);
    expect(r.status, r.stderr).toBe(0);
    const o = JSON.parse(r.stdout.trim().split("\n").pop()!);
    expect(o.gardes).toEqual(o.gardes.map(() => true));
    expect(o.libres).toEqual(o.libres.map(() => false));
  });
});

describe("3.29, relecture 3 : la mise à jour (outils/mise_a_jour.py), sur un faux Clap", () => {
  /** un faux Clap en 3.29 et le paquet de la 3.30, dans un dossier à part ; rien n'est téléchargé */
  const MAJ = () => `import shutil, time, io, contextlib, errno, types, subprocess, urllib.request
import mise_a_jour as M
BASE = pathlib.Path(${J(tmp("maj"))})
R = BASE / 'Clap' / '.clap'; S = BASE / 'paquet' / 'clap'
ANC = {'VERSION': '3.29', 'app/serveur.mjs': 'ANCIEN serveur', 'app/page.html': 'ANCIENNE page', 'outils/a.py': 'ancien a', 'outils/retire.py': 'retiré en 3.30',
       'lanceurs/lanceur.sh': 'ancien lanceur', 'CLAUDE.md': 'consignes', 'donnees/etat-depart.json': 'ancien modèle',
       'donnees/comptes/c1/etat.json': 'données du client', 'moteur/package.json': '{}', 'moteur/node_modules/x/index.js': 'module'}
NOUV = {'VERSION': '3.30', 'app/serveur.mjs': 'NOUVEAU serveur', 'app/page.html': 'NOUVELLE page', 'outils/a.py': 'nouveau a', 'outils/b.py': 'ajouté en 3.30',
        'lanceurs/lanceur.sh': 'nouveau lanceur', 'CLAUDE.md': 'consignes', 'donnees/etat-depart.json': 'nouveau modèle', 'moteur/package.json': '{}'}
for d, F in ((R, ANC), (S, NOUV)):
    for rel, t in F.items():
        p = d / rel; p.parent.mkdir(parents=True, exist_ok=True); p.write_text(t, encoding='utf-8')
(R / '.fichiers').write_text(chr(10).join(k for k in ANC if not k.startswith(('donnees/', 'moteur/node_modules'))), encoding='utf-8')
(S / '.fichiers').write_text(chr(10).join(NOUV), encoding='utf-8')
M.RACINE = R; M.CLIENT = R.parent; M.SECOURS = R / 'donnees' / 'maj-secours'
ANCIENS = set((R / '.fichiers').read_text(encoding='utf-8').split(chr(10)))
SUIVIS = ('VERSION', 'app/serveur.mjs', 'app/page.html', 'outils/a.py', 'outils/retire.py', 'outils/b.py', 'lanceurs/lanceur.sh', 'donnees/etat-depart.json')
def version():
    """« ancienne », « nouvelle » ou la liste des fichiers qui ne sont ni l'un ni l'autre (un Clap mélangé)"""
    lu = {rel: ((R / rel).read_text(encoding='utf-8') if (R / rel).is_file() else None) for rel in SUIVIS}
    if all(lu[rel] == ANC.get(rel) for rel in SUIVIS): return 'ancienne'
    if all(lu[rel] == NOUV.get(rel) for rel in SUIVIS): return 'nouvelle'
    return sorted(rel for rel in SUIVIS if lu[rel] != ANC.get(rel))
def client_intact(): return (R / 'donnees/comptes/c1/etat.json').read_text(encoding='utf-8') == 'données du client' and (R / 'moteur/node_modules/x/index.js').is_file()
def vieillir(secondes=60):
    f = M.SECOURS / 'journal.json'; os.utime(f, (time.time() - secondes, time.time() - secondes))
def essayer(f):
    s = io.StringIO()
    with contextlib.redirect_stdout(s), contextlib.redirect_stderr(io.StringIO()):
        try: r = f()
        except SystemExit as x: r = 'ARRÊT : ' + str(x.code)
        except Exception as x: r = 'ERREUR ' + type(x).__name__ + ' : ' + str(x)
    return [r, s.getvalue()]
`;

  it("G2 : disque plein pendant la copie, le dossier de travail est vidé avant le retour, qui réussit ; le disque plein est dit", () => {
    const r = dernier(py(MAJ() + `
T = R / 'donnees' / 'maj'; (T / 'nouveau').mkdir(parents=True); (T / 'paquet-essai.zip').write_bytes(b'x' * 100000)
shutil.move(str(S), str(T / 'nouveau' / 'clap')); S = T / 'nouveau' / 'clap'   # comme en vrai : la nouvelle version dépliée est dans le dossier de travail
vrai = shutil.copy2; plein = {'oui': False, 'k': 0}
def copy2(src, dst, **k):
    # le disque se remplit au 4e fichier posé, et reste plein tant que le dossier de travail n'est pas vidé
    if plein['oui'] and T.exists(): raise OSError(errno.ENOSPC, 'No space left on device')
    if not plein['oui'] and M.SECOURS not in pathlib.Path(dst).parents and str(dst).endswith(M.A_COTE):
        plein['k'] += 1
        if plein['k'] == 4: plein['oui'] = True; raise OSError(errno.ENOSPC, 'No space left on device')
    return vrai(src, dst, **k)
shutil.copy2 = copy2
r = essayer(lambda: M.remplacer(S, ANCIENS, travail=T)); shutil.copy2 = vrai
print(json.dumps({'r': r[0], 'plein': plein, 'version': version(), 'travail': T.exists(), 'secours': M.SECOURS.exists(), 'client': client_intact()}))`));
    expect(r.plein).toEqual({ oui: true, k: 4 });   // le disque s'est bien rempli en route
    expect(r.r).toBe("ARRÊT : Ton disque est plein : la mise à jour s’est arrêtée en route. Clap est revenu à sa version d’avant, rien n’est perdu. Fais un peu de place, puis réessaie.");
    expect(r.version).toBe("ancienne");   // jamais un Clap mélangé
    expect(r.travail).toBe(false);
    expect(r.secours).toBe(false);
    expect(r.client).toBe(true);
    // et c'est bien la mise à jour elle-même qui donne son dossier de travail
    expect(lire("outils/mise_a_jour.py")).toContain("try: remplacer(S, anciens, travail=T)");
  });

  it("G2 : si le disque reste plein, le client lit quoi faire, la copie de secours reste, et l'ouverture suivante finit le retour", () => {
    const r = dernier(py(MAJ() + `
vrai = shutil.copy2; plein = {'oui': False, 'k': 0}
def copy2(src, dst, **k):
    if plein['oui']: raise OSError(errno.ENOSPC, 'No space left on device')
    if M.SECOURS not in pathlib.Path(dst).parents and str(dst).endswith(M.A_COTE):
        plein['k'] += 1
        if plein['k'] == 4: plein['oui'] = True; raise OSError(errno.ENOSPC, 'No space left on device')
    return vrai(src, dst, **k)
shutil.copy2 = copy2
r = essayer(lambda: M.remplacer(S, ANCIENS)); melange = version(); garde = (M.SECOURS / 'journal.json').exists()
plein['oui'] = False; vieillir()   # le client a fait de la place, puis rouvre Clap
s = essayer(lambda: M.secours())
print(json.dumps({'r': r[0], 'melange': melange, 'garde': garde, 's': s[0], 'version': version(), 'client': client_intact()}))`));
    expect(r.r).toMatch(/^ARRÊT : Ton disque est plein : la mise à jour s’est arrêtée en route, et \d+ fichiers n’ont pas pu revenir tout de suite\. Fais un peu de place, puis quitte Clap et rouvre-le : il finira de revenir à sa version d’avant\.$/);
    expect(r.r).not.toContain("un autre programme les tient");   // ce n'était pas vrai : c'est le disque
    expect(Array.isArray(r.melange)).toBe(true);
    expect(r.garde).toBe(true);
    expect(r.s).toBe(10);
    expect(r.version).toBe("ancienne");
    expect(r.client).toBe(true);
  });

  it("G4 : un numéro de programme redonné à un autre logiciel ne fait plus attendre dix minutes une copie qui ne tourne plus", () => {
    const r = dernier(py(MAJ() + `
import systeme
autre = os.getppid()   # un programme bien vivant, qui n'est pas une mise à jour
vraie = systeme._naissance(autre)
def journal(**k):
    (M.SECOURS / 'fichiers').mkdir(parents=True, exist_ok=True)
    (M.SECOURS / 'journal.json').write_text(json.dumps({'remplaces': [], 'ajoutes': [], **k}), encoding='utf-8'); vieillir(60)
X = {'vraie': vraie}
journal(pid=autre, ne='l1'); X['autre_logiciel'] = M._copie_en_cours()         # ce numéro n'est plus celui du programme qui copiait
t = time.time(); X['attente'] = essayer(lambda: M._attendre_copie(maxi=20)); X['duree'] = time.time() - t
journal(pid=autre, ne=vraie); X['meme_programme'] = M._copie_en_cours()        # la copie tourne vraiment : on attend
journal(pid=autre); X['journal_d_avant'] = M._copie_en_cours()                 # journal sans « ne » (version d'avant) : le numéro seul, comme avant
X['attente_dite'] = essayer(lambda: M._attendre_copie(maxi=3))
shutil.rmtree(M.SECOURS)
# la mise à jour écrit elle-même ce moment dans son journal
M.remplacer(S, ANCIENS); j = json.loads((M.SECOURS / 'journal.json').read_text(encoding='utf-8'))
X['ecrit'] = [j.get('pid') == os.getpid(), j.get('ne'), systeme._naissance(os.getpid())]
# un systeme.py d'une autre version (copie coupée entre deux fichiers), qui ne sait pas lire ce moment : jamais une erreur
sys.modules['systeme'] = types.ModuleType('systeme')
journal(pid=autre, ne='l1'); X['sans_mesure'] = [M._naissance(autre), M._copie_en_cours()]
print(json.dumps(X))`));
    expect(r.vraie).toMatch(/^l\d+$/);   // sous Linux : lu dans /proc
    expect(r.autre_logiciel).toBe(false);
    expect(r.attente[0]).toBe(true);     // rien à attendre : tout de suite
    expect(r.duree).toBeLessThan(5);
    expect(r.meme_programme).toBe(true);
    expect(r.journal_d_avant).toBe(true);
    // une attente se dit, tout de suite (avant : jusqu'à dix minutes sans un mot)
    expect(r.attente_dite[0]).toBe(false);
    expect(r.attente_dite[1]).toContain("Une mise à jour se termine, j’attends qu’elle ait fini…");
    expect(r.ecrit[0]).toBe(true);
    expect(r.ecrit[1]).toBe(r.ecrit[2]);
    expect(r.ecrit[1]).toMatch(/^l\d+$/);
    expect(r.sans_mesure).toEqual([null, true]);
  }, 60000);

  it("M4 : un journal abîmé qui n'est pas un objet n'empêche plus le retour à la version d'avant", () => {
    for (const abime of ["[]", "12", "\"x\"", "{\"remplaces\": \"x\", \"ajoutes\": [3, null]}"]) {
      const r = dernier(py(MAJ() + `
M.remplacer(S, ANCIENS)   # la copie est faite, mais l'ordinateur s'éteint avant la marque « fini », et le journal est abîmé
apres = version()
(M.SECOURS / 'journal.json').write_text(${J(abime)}, encoding='utf-8'); vieillir()
s = essayer(lambda: M.secours())
print(json.dumps({'apres': apres, 's': s, 'remis': [(R / rel).read_text(encoding='utf-8') for rel in ('VERSION', 'app/serveur.mjs', 'app/page.html', 'outils/a.py', 'outils/retire.py', 'lanceurs/lanceur.sh')],
                  'secours': M.SECOURS.exists(), 'client': client_intact()}))`));
      expect(r.apres).toBe("nouvelle");
      expect(r.s[0]).toBe(10);   // avant : une erreur de Python, et rien n'était remis
      expect(r.remis).toEqual(["3.29", "ANCIEN serveur", "ANCIENNE page", "ancien a", "retiré en 3.30", "ancien lanceur"]);
      expect(r.secours).toBe(false);
      expect(r.client).toBe(true);
    }
  });

  it("M5 : une deuxième mise à jour avant le redémarrage n'efface plus la copie de secours de la première", () => {
    const r = dernier(py(MAJ() + `
M.remplacer(S, ANCIENS); (M.SECOURS / 'fini').write_text('1', encoding='utf-8')
j1 = (M.SECOURS / 'journal.json').read_text(encoding='utf-8')
# l'ancien Clap tourne encore et le client reclique « Mettre à jour »
deux = essayer(lambda: M.remplacer(S, ANCIENS))
j2 = (M.SECOURS / 'journal.json').read_text(encoding='utf-8')
# la commande entière refuse aussi, avant de télécharger quoi que ce soit
def jamais(*a, **k): raise AssertionError('rien ne doit être téléchargé')
M.telecharger = jamais; sys.argv = ['mise_a_jour.py', 'http://127.0.0.1:9/paquet.zip', 'a' * 64]
entiere = essayer(M.main)
# une nouveauté ne touche pas à la copie de secours : elle n'est pas refusée ici
# puis la nouvelle version ne démarre pas : le retour remet bien la dernière version qui a tourné
retour = essayer(lambda: M.secours(True))
print(json.dumps({'deux': deux[0], 'meme_journal': j1 == j2, 'remplaces': len(json.loads(j1)['remplaces']), 'entiere': entiere[0], 'retour': retour[0], 'version': version(),
                  'attend': M.ATTEND_DEMARRAGE}))`));
    expect(r.attend).toBe("Une mise à jour vient d’être installée et Clap n’a pas encore redémarré dessus : quitte Clap, rouvre-le, puis recommence si une mise à jour est encore proposée. Rien n’a été changé.");
    expect(r.deux).toBe("ARRÊT : " + r.attend);
    expect(r.entiere).toBe("ARRÊT : " + r.attend);
    expect(r.meme_journal).toBe(true);
    expect(r.remplaces).toBeGreaterThan(3);
    expect(r.retour).toBe(10);
    expect(r.version).toBe("ancienne");   // avant : la deuxième copie de secours était vide, plus rien ne revenait
  });

  it("M5 : une fois la nouvelle version démarrée, la mise à jour suivante passe (le refus ne bloque jamais pour toujours)", () => {
    const r = dernier(py(MAJ() + `
M.remplacer(S, ANCIENS); (M.SECOURS / 'fini').write_text('1', encoding='utf-8')
M.suite_secours(False)   # ce que lance le serveur de la nouvelle version dès qu'il écoute
attente = M._secours_en_attente()
suivante = essayer(lambda: M.remplacer(S, ANCIENS))   # rien à changer, mais plus de refus
# une copie coupée en route (sans « fini ») ne bloque pas non plus : elle se défait d'abord
print(json.dumps({'attente': attente, 'suivante': str(suivante[0])[:20], 'version': version()}))`));
    expect(r.attente).toBe(false);
    expect(r.suivante).not.toMatch(/^ARRÊT/);
    expect(r.version).toBe("nouvelle");
  });

  it("M5 : « Clap est revenu à sa version d'avant » ne se dit plus quand rien n'a été remis", () => {
    const r = dernier(py(MAJ() + `
def vide(fini):
    shutil.rmtree(M.SECOURS, ignore_errors=True); (M.SECOURS / 'fichiers').mkdir(parents=True)
    (M.SECOURS / 'journal.json').write_text(json.dumps({'remplaces': [], 'ajoutes': []}), encoding='utf-8'); vieillir()
    if fini: (M.SECOURS / 'fini').write_text('1', encoding='utf-8')
mot = R / 'donnees' / 'maj-retour.json'
vide(True); a = essayer(lambda: M.secours(True)); am = mot.exists()
vide(False); b = essayer(lambda: M.secours()); bm = mot.exists()
vide(False); c = essayer(lambda: M.suite_secours(False)); cm = mot.exists()
# un vrai retour, lui, se dit toujours : code 10 et le mot pour la page
M.remplacer(S, ANCIENS); (M.SECOURS / 'fini').write_text('1', encoding='utf-8')
d = essayer(lambda: M.secours(True)); dm = json.loads(mot.read_text(encoding='utf-8'))
print(json.dumps({'a': a, 'am': am, 'b': b, 'bm': bm, 'cm': cm, 'd': d, 'dm': dm, 'journal': (R / 'donnees' / 'chef.log').read_text(encoding='utf-8')}))`));
    expect(r.a[0]).toBe(0);   // avant : 10, « 0 fichiers remis », et la page disait « je suis revenu à la version d'avant »
    expect(r.a[1]).toContain("Rien à remettre : la copie de secours était vide.");
    expect(r.a[1]).not.toContain("Clap est revenu à sa version d’avant");
    expect(r.am).toBe(false);
    expect(r.b[0]).toBe(0);
    expect(r.bm).toBe(false);
    expect(r.cm).toBe(false);
    expect(r.journal).toContain("mais rien n’a été remis : la copie de secours était vide");
    expect(r.d[0]).toBe(10);
    expect(r.d[1]).toMatch(/Clap est revenu à sa version d’avant \(\d+ fichiers remis\)\./);
    expect(r.dm.fichiers).toBeGreaterThan(3);
    expect(r.dm.raison).toBe("la nouvelle version ne démarrait pas");
  });

  it("M6 : un paquet qui ne peut pas s'écrire sur le disque n'est plus pris pour une connexion coupée, ni gardé à moitié écrit", () => {
    const r = dernier(py(MAJ() + `
class Reponse:
    status = 200; headers = {'Content-Length': '2000000'}
    def __init__(self): self.reste = 4
    def __enter__(self): return self
    def __exit__(self, *a): return False
    def read(self, n=-1):
        self.reste -= 1
        return b'x' * 500000 if self.reste >= 0 else b''
APPELS = []
def urlopen(req, timeout=None, context=None): APPELS.append(1); return Reponse()
urllib.request.urlopen = urlopen
M.ATTENTES = (0, 0, 0)
import shutil as _sh; _sh_which = _sh.which; _sh.which = lambda n: None   # jamais curl dans un essai
T = R / 'donnees' / 'maj'; z = T / ('paquet-' + 'a' * 16 + '.zip')
# 1. le téléchargement lui-même : une écriture refusée (fichier tenu par l'antivirus) garde son enveloppe, sans nouvel essai
class Tenu:
    def __enter__(self): return self
    def __exit__(self, *a): return False
    def write(self, b): raise OSError(5, 'Erreur d’entrée/sortie')
vrai_open = open
def faux_open(f, mode='r', *a, **k):
    if 'b' in mode and ('w' in mode or 'a' in mode) and str(f).endswith('.zip'): return Tenu()
    return vrai_open(f, mode, *a, **k)
M.open = faux_open
T.mkdir(parents=True)
try: M.telecharger('http://127.0.0.1:9/paquet.zip', z); direct = 'rien'
except Exception as x: direct = [type(x).__name__, M._deplier(x)[1], type(M._deplier(x)[0]).__name__, M.raison_echec(x)]
essais = len(APPELS)
# 2. la commande entière : la bonne phrase, et rien ne reste sur le disque
z.write_bytes(b'un reste'); sys.argv = ['mise_a_jour.py', 'http://127.0.0.1:9/paquet.zip', 'a' * 64]
entiere = essayer(M.main)
print(json.dumps({'direct': direct, 'essais': essais, 'entiere': entiere[0], 'reste': T.exists(), 'version': version(),
                  'plein': M.raison_echec(M._Local(OSError(28, 'No space left on device'))), 'reseau': M.raison_echec(ConnectionError('coupée'))}))`));
    const TENU = "Un autre programme tient le fichier de la mise à jour (souvent l’antivirus) : rien n’a été changé. Attends une minute, puis réessaie.";
    expect(r.direct).toEqual(["_Local", true, "OSError", TENU]);
    expect(r.essais).toBe(1);   // une écriture refusée ne se retente pas quatre fois comme une coupure de réseau
    expect(r.entiere).toBe("ARRÊT : " + TENU);   // avant : « connexion coupée ou trop lente… vérifie ta connexion »
    expect(r.reste).toBe(false);                 // avant : le paquet à moitié écrit restait, et l'essai suivant le « continuait »
    expect(r.version).toBe("ancienne");
    expect(r.plein).toBe("Ton disque est plein : la nouvelle version ne peut pas se télécharger. Fais un peu de place, puis réessaie.");
    expect(r.reseau).toMatch(/^Je n’arrive pas à télécharger la nouvelle version \(connexion coupée ou trop lente\)/);
  });

  it("M14 : npm et la fin de la mise à jour ont une limite de temps, large ; au-delà l'étape est arrêtée et la mise à jour se termine", () => {
    const r = dernier(py(MAJ() + `
t = time.time()
p = {}
vrai = subprocess.Popen
def popen(*a, **k): p['p'] = vrai(*a, **k); return p['p']
subprocess.Popen = popen
lent = essayer(lambda: M.lancer_borne([sys.executable, '-c', 'import time; time.sleep(120)'], limite=1)); duree = time.time() - t
arrete = p['p'].poll() is not None
ok = M.lancer_borne([sys.executable, '-c', 'raise SystemExit(0)']); code = M.lancer_borne([sys.executable, '-c', 'raise SystemExit(3)'])
strict = essayer(lambda: M.lancer_borne([sys.executable, '-c', 'raise SystemExit(3)'], check=True))
print(json.dumps({'lent': lent, 'duree': duree, 'arrete': arrete, 'ok': ok, 'code': code, 'strict': str(strict[0])[:25], 'limite': M.LIMITE_SUITE}))`));
    expect(r.lent[0]).toBe(null);
    expect(r.lent[1]).toContain("Une étape de la mise à jour ne répondait plus : je l’ai arrêtée, elle se refera au prochain démarrage de Clap.");
    expect(r.duree).toBeLessThan(30);
    expect(r.arrete).toBe(true);
    expect([r.ok, r.code]).toEqual([0, 3]);
    expect(r.strict).toBe("ERREUR CalledProcessError");
    expect(r.limite).toBeGreaterThanOrEqual(3600);   // large : un ordinateur lent n'est pas une panne
    const X = lire("outils/mise_a_jour.py");
    expect(X).toContain("code = lancer_borne([*systeme.npm(), 'install', '--no-audit', '--no-fund'], cwd=RACINE / 'moteur', check=False");
    expect(X).toContain("lancer_borne([sys.executable, str(RACINE / 'outils' / 'mise_a_jour.py'), '--suite', '--completer'], check=False)");
    expect(X).not.toMatch(/subprocess\.run\(\[sys\.executable, str\(RACINE \/ 'outils' \/ 'mise_a_jour\.py'\), '--suite', '--completer'\]/);
  }, 60000);
});

// ——————————————————————————————————————————————————————————————————————————————————————————————————————————————————
describe("3.29, relecture 3 : la voix gratuite (outils/voix_libre.py), sans rien installer", () => {
  const VL = `import io, contextlib, time, subprocess
import voix_libre as V, systeme
V.D = pathlib.Path(${J(tmp("vl"))}); V.FICHIER = V.D / 'voix-libre.json'
V.materiel = lambda: {'appareil': 'processeur', 'carte': None, 'ram_go': 16, 'coeurs': 8, 'taille_go': 3, 'estimation': 'x', 'impossible': None, 'modele': 'm', 'version': 'v',
                      'cosy_possible': True, 'raison_impossible': None, 'avertissement': None, 'modeles': {'copie': 'essai'}}
V.lecteur_pour = lambda l, modal=False: 'qwen'
def etat_lu():
    s = io.StringIO(); sys.argv = ['voix_libre.py', '--etat']
    with contextlib.redirect_stdout(s): V.main()
    return json.loads(s.getvalue())
`;

  it("G3 : une installation dont le numéro de programme a été redonné à un autre logiciel est dite arrêtée (avant : « en cours » pour toujours)", () => {
    const r = dernier(py(VL + `
autre = os.getppid(); vraie = systeme._naissance(autre)   # un programme vivant qui n'est pas l'installation
X = {'vraie': vraie}
def pose(**k): V.FICHIER.write_text(json.dumps({'moteur': V.MOTEUR, 'etape': 'Je télécharge la voix', 'pourcent': 40, **k}), encoding='utf-8')
pose(etat='installation', pid=autre, ne='l1'); e = etat_lu(); X['autre_logiciel'] = [e['etat'], e.get('erreur'), e.get('pid'), e.get('ne')]
pose(etat='essai', pid=autre, ne='l1', essai_debut=time.time() - 14 * 86400); e = etat_lu(); X['essai'] = [e['etat'], e.get('essai_debut')]
pose(etat='installation', pid=autre, ne=vraie); X['meme_programme'] = etat_lu()['etat']
pose(etat='installation', pid=autre); X['etat_d_avant'] = etat_lu()['etat']   # écrit par une version d'avant : le numéro seul, comme avant
# les deux autres installations (les autres langues, la voix qui joue le texte)
pose(etat='prete', secours={'etat': 'installation', 'pid': autre, 'ne': 'l1'}, cosy={'etat': 'installation', 'pid': autre, 'ne': 'l1'})
e = etat_lu(); X['autres'] = [e['secours']['etat'], e['secours'].get('pid'), e['cosy']['etat'], e['cosy'].get('pid')]
pose(etat='prete', secours={'etat': 'installation', 'pid': autre, 'ne': vraie}, cosy={'etat': 'installation', 'pid': autre, 'ne': vraie})
e = etat_lu(); X['autres_vivantes'] = [e['secours']['etat'], e['cosy']['etat']]
print(json.dumps(X))`));
    expect(r.vraie).toMatch(/^l\d+$/);
    expect(r.autre_logiciel).toEqual(["erreur", "L’installation s’est arrêtée avant la fin : relance-la, elle reprend où elle en était.", null, null]);
    expect(r.essai).toEqual(["erreur", null]);
    expect(r.meme_programme).toBe("installation");   // une installation qui tourne vraiment n'est jamais dite arrêtée
    expect(r.etat_d_avant).toBe("installation");
    expect(r.autres).toEqual(["erreur", null, "erreur", null]);
    expect(r.autres_vivantes).toEqual(["installation", "installation"]);
  });

  it("G3 : chaque numéro de programme s'écrit avec son moment de démarrage, et part avec lui", () => {
    const r = dernier(py(VL + `
moi = os.getpid(); ne = systeme._naissance(moi); X = {'ne': ne}
e = V.ecrire_etat(etat='installation', pid=moi); X['etat'] = [e.get('pid') == moi, e.get('ne')]
e = V.ecrire_secours(etat='installation', pid=moi); X['secours'] = [e['secours'].get('pid') == moi, e['secours'].get('ne')]
e = V.ecrire_cosy(etat='installation', pid=moi); X['cosy'] = [e['cosy'].get('pid') == moi, e['cosy'].get('ne')]
e = V.ecrire_etat(pourcent=50); X['garde'] = e.get('ne')   # une écriture sans numéro ne touche pas au moment
e = V.ecrire_etat(etat='prete', pid=None); e = V.ecrire_secours(pid=None); e = V.ecrire_cosy(pid=None)
X['fin'] = [e.get('pid'), e.get('ne'), e['secours'].get('ne'), e['cosy'].get('ne')]
print(json.dumps(X))`));
    expect(r.ne).toMatch(/^l\d+$/);
    expect(r.etat).toEqual([true, r.ne]);
    expect(r.secours).toEqual([true, r.ne]);
    expect(r.cosy).toEqual([true, r.ne]);
    expect(r.garde).toBe(r.ne);
    expect(r.fin).toEqual([null, null, null, null]);
  });

  it("M12 : pendant que l'essai attend son tour, la page ne compte plus « essai depuis… » ; le début n'est noté qu'une fois le tour pris", () => {
    const r = dernier(py(VL + `
V.MAC = False; V.verifier_place = lambda M: None; V._pip = lambda *a, **k: None; V._moteur_processeur = lambda *a, **k: None
V._telecharger = lambda *a, **k: None; V.retirer_anciens = lambda: 0; V.ancienne = lambda: None
vus = []
vraie_essai = V.essai
def faux_essai(): vus.append({k: V.lire_etat().get(k) for k in ('etat', 'etape', 'essai_debut', 'pourcent')}); return 4.2
V.essai = faux_essai
with contextlib.redirect_stdout(io.StringIO()): V.installer()
# le vrai essai : rien n'est noté pendant l'attente du tour, tout l'est une fois le tour pris
V.ecrire_etat(etat='essai', etape=V.ETAPE_ATTENTE_ESSAI, essai_debut=None)
def tour(*a, **k): vus.append({k2: V.lire_etat().get(k2) for k2 in ('etape', 'essai_debut')})
systeme.tour = tour
class Stop(Exception): pass
def popen(*a, **k): vus.append({k2: V.lire_etat().get(k2) for k2 in ('etape', 'essai_debut')}); raise Stop()
subprocess.Popen = popen
try: vraie_essai()
except Stop: pass
vus[2]['essai_debut'] = isinstance(vus[2]['essai_debut'], float) and abs(vus[2]['essai_debut'] - time.time()) < 60
print(json.dumps({'vus': vus, 'fin': V.lire_etat().get('etat'), 'attente': V.ETAPE_ATTENTE_ESSAI, 'essai': V.ETAPE_ESSAI}))`));
    expect(r.attente).toBe("J’attends la fin d’un autre travail avant de faire l’essai");
    expect(r.essai).toBe("Je fais un essai et je mesure la vitesse");
    expect(r.vus[0]).toEqual({ etat: "essai", etape: r.attente, essai_debut: null, pourcent: 92 });   // avant : « Je fais un essai… » et un début déjà compté
    expect(r.vus[1]).toEqual({ etape: r.attente, essai_debut: null });   // le tour n'est pas encore pris
    expect(r.vus[2]).toEqual({ etape: r.essai, essai_debut: true });     // le tour est pris : l'essai commence vraiment
    // la voix qui joue le texte : pareil
    const X = lire("outils/voix_libre.py");
    expect(X).toContain("ecrire_cosy(chemin=chemin, etape=ETAPE_ATTENTE_ESSAI, pourcent=93, essai_debut=None)");
    expect(X).toMatch(/systeme\.tour\('voix', 'essai de la voix qui joue le texte'\).*\n\s+if installation: ecrire_cosy\(etape=ETAPE_ESSAI, essai_debut=time\.time\(\)\)/);
  });

  it("M14 : l'installation des paquets a une limite de temps, très large ; au-delà elle est arrêtée et le client lit de relancer", () => {
    const r = dernier(py(VL + `
t = time.time()
try: V._installer_paquets([sys.executable, '-c', 'import time; time.sleep(120)'], limite=1); x = None
except RuntimeError as e: x = e
ok = V._installer_paquets([sys.executable, '-c', 'import sys; print(1); sys.stderr.write(chr(101)); raise SystemExit(4)'])
print(json.dumps({'erreur': str(x), 'duree': time.time() - t, 'message': V.message_installation(str(x), x), 'ok': [ok.returncode, ok.stdout.strip(), ok.stderr],
                  'max': V.PIP_MAX, 'par_go': V.PIP_MAX_PAR_GO}))`));
    expect(r.erreur).toMatch(/^téléchargement interrompu : l’installation ne répondait plus après 1 secondes$/);
    expect(r.duree).toBeLessThan(60);
    expect(r.message).toMatch(/^Le téléchargement s’est interrompu : vérifie ta connexion à Internet, puis relance l’installation \(elle reprend où elle en était\)\./);
    expect(r.ok).toEqual([4, "1", "e"]);   // sinon, comme avant : le code et les deux sorties
    expect(r.max).toBeGreaterThanOrEqual(6 * 3600);     // une petite connexion met des heures : jamais une limite courte
    expect(r.par_go).toBeGreaterThanOrEqual(3600);
    const X = lire("outils/voix_libre.py");
    expect(X).not.toContain("r = subprocess.run(base + args, capture_output=True, text=True, env=_env_uv(");
    expect([...X.matchAll(/r = _installer_paquets\(base \+ args, env=_env_uv\(/g)].length).toBe(6);
  }, 90000);
});

// ——————————————————————————————————————————————————————————————————————————————————————————————————————————————————
describe("3.29, relecture 3 : le contrôle (outils/verifier.py)", () => {
  const S = lire("app/serveur.mjs");
  // ce que le serveur prend pour une panne d'outil (il réessaie, répare le moteur, sans correction) : lu dans son code
  const panne = new RegExp((S.match(/const panneControle = \(p\) => \/(.+?)\/\.test\(/) as RegExpMatchArray)[1]);
  const chaine = () => {
    const base = tmp("verif"), d = path.join(base, "videos", "x");
    fs.mkdirSync(d, { recursive: true });
    const r = spawnSync("ffmpeg", ["-v", "error", "-y", "-f", "lavfi", "-i", "testsrc=size=180x320:rate=30", "-f", "lavfi", "-i", "sine=frequency=330",
      "-t", "14", "-pix_fmt", "yuv420p", "-c:a", "aac", path.join(d, "video.mp4")]);
    expect(r.status).toBe(0);
    return base;
  };
  const AVEC = (base: string) => `import comptes
BASE = pathlib.Path(${J(base)}); D = BASE / 'videos' / 'x'; comptes.dossier = lambda c=None: BASE
import verifier, io, contextlib
sys.argv = ['verifier.py', '--compte', 'essai', '--video', 'x']
def etat(**k): (BASE / 'etat.json').write_text(json.dumps({'videos': {'x': {'titre': 'Essai', 'style': 'dessin', 'sans_voix': True, 'duree': 'tres_courte', **k}}}), encoding='utf-8')
def lancer():
    (D / 'verification.json').unlink(missing_ok=True)
    with contextlib.redirect_stdout(io.StringIO()):
        try: verifier.main()
        except SystemExit: pass
    return json.loads((D / 'verification.json').read_text(encoding='utf-8'))
MONTEE = {'fichier': 'videos/x/video.mp4'}
PUB = {'titre': 'Un essai', 'description': 'Une description #essai', 'tiktok': 'Un essai #essai', 'commentaire': 'Et toi ?'}
`;

  it("la phrase que le serveur prend pour une panne d'outil n'a pas changé", () => {
    expect(panne.source).toBe("^(planches : les images de contrôle n’ont pas pu|contrôle impossible \\(la durée de la vidéo\\))");
  });

  it("M7 : une vidéo illisible demande de refaire le rendu final (avant : « la vidéo n'est pas en cause, ne refais pas le rendu »)", () => {
    const base = chaine();
    const r = dernier(py(AVEC(base) + `
etat(video=MONTEE, publication=PUB)
bon = (D / 'video.mp4').read_bytes(); X = {}
(D / 'video.mp4').write_bytes(os.urandom(20000)); X['hasard'] = lancer()
(D / 'video.mp4').write_bytes(bon[:len(bon) // 2]); X['coupee'] = lancer()
(D / 'video.mp4').write_bytes(b''); X['vide'] = lancer()
# une vidéo saine dont les images ne se préparent pas : là, c'est bien l'outil, et la phrase d'avant reste
(D / 'video.mp4').write_bytes(bon)
verifier.images_du_lot = lambda *a: None; verifier.image_a = lambda V, t, s: 'FFmpeg ne se lance pas (essai)'
X['outil'] = lancer()
print(json.dumps(X))`, {}, 180000));
    for (const cas of ["hasard", "coupee", "vide"]) {
      const P = r[cas].problemes as { gravite: string; quoi: string }[];
      expect(r[cas].ok).toBe(false);
      const p = P.filter((x) => x.quoi.startsWith("la vidéo ne se lit pas"));
      expect(p).toHaveLength(1);
      expect(p[0].gravite).toBe("a_corriger");
      expect(p[0].quoi).toMatch(/^la vidéo ne se lit pas : son fichier \(video\.mp4\) est abîmé ou incomplet \(.+\), aucune image de contrôle n’a pu être préparée\. Refais le rendu final \(outils\/rendu\.py\), puis relance outils\/verifier\.py$/);
      // aucun problème de cette vidéo n'est pris pour une panne d'outil : elle part en correction normale
      expect(P.filter((x) => panne.test(x.quoi))).toEqual([]);
      expect(P.some((x) => /ne refais pas le rendu/.test(x.quoi))).toBe(false);
    }
    const P = r.outil.problemes as { gravite: string; quoi: string }[];
    const p = P.filter((x) => panne.test(x.quoi));
    expect(p).toHaveLength(1);
    expect(p[0].quoi).toMatch(/^planches : les images de contrôle n’ont pas pu être préparées \(FFmpeg ne se lance pas \(essai\)\) : la vidéo elle-même n’est pas en cause, ne refais pas le rendu pour ça/);
    expect(P.some((x) => x.quoi.startsWith("la vidéo ne se lit pas"))).toBe(false);
  }, 240000);

  it("3.33 : l'outil qui lit les vidéos est abîmé : c'est lui qui se répare, la vidéo n'est ni accusée ni refaite", () => {
    const base = chaine();
    const r = dernier(py(AVEC(base) + `
etat(video=MONTEE, publication=PUB)
muet = BASE / 'ffprobe-muet'; muet.write_text('#!/bin/sh\\nexit 1\\n'); muet.chmod(0o755)
verifier.systeme.ffprobe = lambda: str(muet)
print(json.dumps(lancer()))`, {}, 180000));
    const P = r.problemes as { gravite: string; quoi: string }[];
    expect(r.ok).toBe(false); expect(P).toHaveLength(1);
    expect(panne.test(P[0].quoi)).toBe(true); expect(P[0].quoi).toContain("ne refais pas le rendu pour ça");
  }, 240000);

  it("M8 : des textes de publication mal rangés (une phrase, une liste) sont un problème de textes, pas un « contrôle impossible »", () => {
    const base = chaine();
    const r = dernier(py(AVEC(base) + `
X = {}
for nom, pub in (('phrase', 'un texte seul'), ('liste', [PUB]), ('nombre', 12)):
    P = []; verifier.verifier_textes({'duree': 'courte', 'video': MONTEE, 'publication': pub}, P); X[nom] = P
etat(video=MONTEE, publication='un texte seul'); X['entier'] = lancer()
etat(video=MONTEE, publication=[PUB], serie={'id': 's', 'partie': 2, 'total': 3}); X['serie'] = lancer()
print(json.dumps(X))`, {}, 180000));
    for (const nom of ["phrase", "liste", "nombre"]) {
      expect(r[nom]).toHaveLength(1);
      expect(r[nom][0]).toMatchObject({ gravite: "a_corriger", textes: true });
      expect(r[nom][0].quoi).toMatch(/^les textes de publication manquent/);
    }
    for (const nom of ["entier", "serie"]) {
      const P = r[nom].problemes as { gravite: string; quoi: string; textes?: boolean }[];
      expect(P.filter((x) => x.quoi.startsWith("contrôle impossible"))).toEqual([]);
      const t = P.filter((x) => x.quoi.startsWith("les textes de publication manquent"));
      expect(t).toHaveLength(1);
      expect(t[0]).toMatchObject({ gravite: "a_corriger", textes: true });   // la correction réécrit les textes, sans refaire le rendu
    }
  }, 240000);

  it("M9 : sans textes de publication, « à corriger » seulement une fois la vidéo montée (« video » écrit) ; avant, un simple rappel", () => {
    const base = chaine();
    const r = dernier(py(AVEC(base) + `
X = {}
P = []; verifier.verifier_textes({'duree': 'courte'}, P); X['avant'] = P
P = []; verifier.verifier_textes({'duree': 'courte', 'video': MONTEE}, P); X['montee'] = P
P = []; verifier.verifier_textes({'duree': 'courte', 'publication': PUB}, P); X['ecrits'] = P
etat(); a = lancer(); X['entier_avant'] = [a['ok'], [p for p in a['problemes'] if p.get('textes')]]
etat(video=MONTEE); b = lancer(); X['entier_montee'] = [b['ok'], [p for p in b['problemes'] if p.get('textes')]]
etat(video=MONTEE, publication=PUB); c = lancer(); X['entier_ecrits'] = [c['ok'], [p for p in c['problemes'] if p.get('textes')]]
print(json.dumps(X))`, {}, 240000));
    expect(r.avant).toHaveLength(1);
    expect(r.avant[0]).toMatchObject({ gravite: "a_regarder", textes: true });
    expect(r.avant[0].quoi).toBe("les textes de publication ne sont pas encore écrits (le titre, la description, le texte TikTok, le commentaire épinglé) : écris-les dans « publication » juste après « video » ; une vidéo montée ne passe pas le contrôle sans eux");
    expect(r.montee).toHaveLength(1);
    expect(r.montee[0]).toMatchObject({ gravite: "a_corriger", textes: true });
    expect(r.montee[0].quoi).toMatch(/^les textes de publication manquent/);
    expect(r.ecrits).toEqual([]);
    // le contrôle entier : celui qui fabrique la vidéo ne lit plus « problèmes trouvés » pour des textes qu'il écrit juste après…
    expect(r.entier_avant[0]).toBe(true);
    expect(r.entier_avant[1].map((p: any) => p.gravite)).toEqual(["a_regarder"]);
    // … mais une vidéo montée ne passe toujours pas sans eux (l'exigence n'a pas baissé)
    expect(r.entier_montee[0]).toBe(false);
    expect(r.entier_montee[1].map((p: any) => p.gravite)).toEqual(["a_corriger"]);
    expect(r.entier_ecrits).toEqual([true, []]);
  }, 240000);

  it("les consignes de Clap disent la même chose que l'outil (M7, M9)", () => {
    const C = lire("CLAUDE.md");
    expect(C).toContain("Dès que `video` est écrit dans l'état, des textes de publication absents sont un problème « à corriger »");
    expect(C).toContain("écris `publication` juste après `video`");
    expect(C).toContain("« la vidéo ne se lit pas » veut dire que le fichier de la vidéo est abîmé ou incomplet : refais le rendu final.");
  });
});

// ——————————————————————————————————————————————————————————————————————————————————————————————————————————————————
describe("3.29, relecture 3 : les temps des sous-titres (outils/prepare.py)", () => {
  it("M10 : un mot ne commence jamais avant la fin du précédent, même quand la transcription entend les mots autrement", () => {
    const r = dernier(py(`import random, re, difflib
import prepare
n = lambda w: re.sub(r'[\\W_]', '', w.lower())
MOTS = ("le la les un une des et il elle on a à de du en que qui dans pour pas plus mais ou donc car si quand comme article alinéa 49.3 49 3 trois mille 000 "
        "l'article Élisabeth Borne gouvernement vote motion censure député assemblée nationale loi texte premier ministre adopté sans débat budget retraite").split()
random.seed(7)
def entendu(A):
    B, t = [], 0.2
    for w in A:
        r = random.random()
        if r < 0.08: continue                               # mot jamais entendu
        if r < 0.16 and len(w) > 3: k = random.randrange(1, len(w)); parts = [w[:k], w[k:]]   # coupé en deux
        elif r < 0.22: parts = [w + random.choice(MOTS)]    # collé à un autre
        elif r < 0.30: parts = [random.choice(MOTS)]        # écrit autrement
        elif r < 0.34: parts = [w, random.choice(MOTS)]     # un mot en trop
        else: parts = [w]
        for p in parts:
            du = 0.08 + 0.05 * len(p); B.append({'w': p, 's': round(t, 3), 'e': round(t + du, 3)}); t += du + random.choice([0, 0, 0.05, 0.4])
    return B
essais = sans_temps = negatifs = avant = 0; pire = 0.0
for essai in range(2500):
    T = [random.choice(MOTS) for _ in range(random.randrange(1, 40))]
    A = [n(w) for w in T if n(w)]
    B = [x for x in entendu(T) if n(x['w'])]; Bn = [n(x['w']) for x in B]
    if not A or not B: continue
    essais += 1
    tps = prepare.temps_des_mots(A, B, Bn)
    if set(tps) != set(range(len(A))): sans_temps += 1
    L = [tps[k] for k in sorted(tps)]
    if any(e < s - 1e-9 for s, e in L): negatifs += 1
    for i in range(len(L) - 1):
        recul = L[i][1] - L[i + 1][0]
        if recul > 1e-9: avant += 1; pire = max(pire, recul)
A = ['le', 'gouvernement', 'vote', 'la', 'loi']; B = [{'w': w, 's': i, 'e': i + 0.5} for i, w in enumerate(A)]
print(json.dumps({'essais': essais, 'sans_temps': sans_temps, 'negatifs': negatifs, 'avant': avant, 'pire': pire,
                  'identique': prepare.temps_des_mots(A, B, A) == {i: (i, i + 0.5) for i in range(5)}}))`, {}, 240000));
    expect(r.essais).toBeGreaterThan(2000);
    expect(r.sans_temps).toBe(0);
    expect(r.negatifs).toBe(0);
    expect([r.avant, r.pire]).toEqual([0, 0]);   // avant : des dizaines de mots commençaient avant la fin du précédent (jusqu'à 0,37 s)
    expect(r.identique).toBe(true);              // un texte bien entendu garde exactement ses temps
  }, 300000);
});

// ——————————————————————————————————————————————————————————————————————————————————————————————————————————————————
describe("3.29, relecture 3 : l'effet sur la voix (outils/effet_voix.py, outils/rendu.py)", () => {
  it("M11 : filtrée par tranches, la voix est la même qu'en un seul bloc, et le calcul ne grossit plus avec sa longueur", () => {
    const r = dernier(py(`import numpy as np
import effet_voix as N
vrai = np.fft.rfft; tailles = []
def espion(x, n=None, *a, **k): tailles.append(int(n or len(x))); return vrai(x, n, *a, **k)
N.np.fft.rfft = espion
def son(sr, sec, graine):
    rng = np.random.default_rng(graine); n = int(sr * sec); t = np.arange(n) / sr
    return (0.4 * np.sin(2 * np.pi * 140 * t) + 0.2 * np.sin(2 * np.pi * 900 * t) + 0.1 * np.sin(2 * np.pi * 3100 * t) + 0.05 * rng.standard_normal(n)) * (np.sin(2 * np.pi * 0.7 * t) > -0.3) * (0.5 + 0.5 * np.sin(2 * np.pi * 2.3 * t) ** 2)
R = []
for sr, sec, niveau in ((24000, 65, 'marque'), (44100, 47.3, 'leger'), (16000, 150, 'moyen')):
    x = son(sr, sec, int(sr + sec))
    tailles.clear(); b = N.appliquer(x.copy(), sr, niveau); par_tranches = max(tailles)
    T = N.TRANCHE_S; N.TRANCHE_S = 10 ** 9   # d'un seul bloc, comme avant
    tailles.clear(); a = N.appliquer(x.copy(), sr, niveau); un_bloc = max(tailles); N.TRANCHE_S = T
    ia, ib = (np.clip(a, -1, 1) * 32767).astype('<i2'), (np.clip(b, -1, 1) * 32767).astype('<i2')
    R.append({'sr': sr, 'sec': sec, 'ecart': float(np.abs(a.astype(float) - b.astype(float)).max()), 'differents': int((ia != ib).sum()), 'type': str(b.dtype),
              'longueur': len(b) == len(x) == len(a), 'crete': float(np.abs(b).max()), 'tranches': par_tranches, 'bloc': un_bloc, 'borne': (N.TRANCHE_S + N.ELAN_S) * sr + sr // 2})
# une voix courte passe d'un seul bloc, exactement comme avant
x = son(24000, 12, 5); tailles.clear(); N.appliquer(x.copy(), 24000, 'marque')
print(json.dumps({'R': R, 'courte': max(tailles) >= len(x), 'tranche': N.TRANCHE_S, 'elan': N.ELAN_S}))`, {}, 240000));
    expect(r.R).toHaveLength(3);
    for (const x of r.R) {
      expect(x.ecart).toBeLessThan(1e-6);       // sous l'arrondi des nombres
      expect(x.differents).toBe(0);             // pas un seul échantillon 16 bits différent
      expect(x.type).toBe("float32");
      expect(x.longueur).toBe(true);
      expect(Math.abs(x.crete - 10 ** (-1 / 20))).toBeLessThan(1e-4);   // la crête réglée à -1 dB, comme avant
      // le plus gros calcul ne dépend plus de la longueur de la voix (avant : un seul calcul sur toute la voix)
      expect(x.tranches).toBeLessThan(2 * x.borne);
      expect(x.bloc).toBeGreaterThanOrEqual(x.sr * x.sec);
    }
    expect(r.R[2].tranches).toBeLessThan(r.R[2].bloc / 4);   // 150 s : au moins quatre fois moins de mémoire pour ce calcul
    expect(r.courte).toBe(true);
    expect([r.tranche, r.elan]).toEqual([20, 1]);
  }, 300000);

  it("M11 : un effet qui n'a pas pu se poser se relit à la toute fin du montage, après « Vidéo : »", () => {
    const d = tmp("rendu");
    const r = dernier(py(`import io, contextlib, wave, struct, shutil
import rendu, effet_voix
D = pathlib.Path(${J(d)})
with wave.open(str(D / 'voix_finale.wav'), 'wb') as w:
    w.setnchannels(1); w.setsampwidth(2); w.setframerate(24000); w.writeframes(b''.join(struct.pack('<h', int(3000 * ((i // 60) % 2 * 2 - 1))) for i in range(24000)))
(D / 'config.json').write_text(json.dumps({'effet_voix': 'marque'}), encoding='utf-8')
niveau = effet_voix.niveau_de(D)
def casse(*a, **k): raise MemoryError('Unable to allocate 1.02 GiB for an array')
effet_voix.fichier = casse
s = io.StringIO()
with contextlib.redirect_stdout(s): rendu.voix_au_niveau(D, D / 'voix.wav')
pendant = s.getvalue(); redire = list(rendu.A_REDIRE)
# le montage entier : ce rappel est la dernière chose écrite
def faux_montage(): print('Images…'); print('Vidéo : videos/x/video.mp4'); return 0
rendu.main = faux_montage; s = io.StringIO()
with contextlib.redirect_stdout(s): code = rendu.main_et_rappels()
lignes = s.getvalue().strip().split(chr(10))
# un montage sans souci n'ajoute rien
rendu.A_REDIRE.clear(); s = io.StringIO()
with contextlib.redirect_stdout(s): rendu.main_et_rappels()
print(json.dumps({'niveau': niveau, 'pendant': pendant, 'redire': redire, 'lignes': lignes, 'code': code, 'voix': (D / 'voix.wav').stat().st_size > 1000, 'sans_souci': s.getvalue().strip().split(chr(10))}))`));
    expect(r.niveau).toBe("marque");
    expect(r.pendant).toContain("⚠️ Effet sur la voix impossible (Unable to allocate 1.02 GiB for an array) : la voix reste sans effet.");
    expect(r.voix).toBe(true);   // le montage continue avec la voix sans effet, comme avant
    expect(r.redire).toHaveLength(1);
    expect(r.redire[0]).toBe("⚠️ Effet sur la voix impossible (Unable to allocate 1.02 GiB for an array) : la voix de cette vidéo est restée sans l’effet « Radio, marqué » que l’utilisateur a choisi. "
      + "Dis-le-lui dans le mot de fin (le plus souvent, la mémoire de l’ordinateur manque : fermer les autres programmes, puis remonter la vidéo).");
    expect(r.lignes).toEqual(["Images…", "Vidéo : videos/x/video.mp4", r.redire[0]]);
    expect(r.code).toBe(0);
    expect(r.sans_souci).toEqual(["Images…", "Vidéo : videos/x/video.mp4"]);
    // c'est bien ce montage-là que lance la commande
    expect(lire("outils/rendu.py")).toMatch(/temps\.mesurer\(.*, main_et_rappels\)\n/);
  }, 120000);
});

// ——————————————————————————————————————————————————————————————————————————————————————————————————————————————————
describe("3.29, relecture 3 : le moteur vidéo (outils/moteur.py)", () => {
  const MOTEUR = (d: string) => `import shutil
import moteur
T = pathlib.Path(${J(d)}); moteur.D = T; moteur.SORTIE = T / 'moteur.json'; NOTES = []; moteur.noter = lambda *a, **k: NOTES.append(' '.join(map(str, a)))
`;

  it("M13 : un raccourci FFmpeg qui ne peut pas s'écrire n'arrête plus la réparation ; il est noté « échec » et les autres sont écrits", () => {
    const r = dernier(py(MOTEUR(tmp("ffmpeg")) + `
moteur.SYS = T / 'systeme'; B = moteur.SYS / 'bin'; B.mkdir(parents=True)
comp = T / 'compositor-essai'; comp.mkdir(); (comp / 'ffmpeg.exe').write_text('x'); (comp / 'ffmpeg').write_text('x')
moteur.compositeurs = lambda: [comp]
def reparer():
    f = []
    try: moteur.reparer_ffmpeg(f)
    except Exception as x: return 'ERREUR ' + type(x).__name__ + ' : ' + str(x)
    return f
X = {}
# sous Windows : « ffmpeg.cmd » ne peut pas s'écrire (ici, un dossier porte son nom ; chez un client, l'antivirus le tient)
moteur.WIN = True; (B / 'ffmpeg.cmd').mkdir()
X['windows'] = reparer(); X['ecrits'] = sorted(p.name for p in B.iterdir() if p.is_file()); X['note'] = [n for n in NOTES if 'raccourci' in n]
shutil.rmtree(B); B.mkdir(); X['windows_sain'] = reparer(); X['sains'] = sorted(p.name for p in B.iterdir() if p.is_file())
X['contenu'] = (B / 'ffprobe.cmd').read_bytes().decode('ascii')
# sur Mac et Linux
moteur.WIN = False; shutil.rmtree(B); B.mkdir(); (B / 'ffprobe').mkdir(); X['ailleurs'] = reparer()
# le dossier des raccourcis lui-même ne peut pas se créer
shutil.rmtree(B); B.write_text('un fichier à la place du dossier'); X['dossier'] = reparer()
print(json.dumps(X))`));
    expect(r.windows).toEqual(["raccourcis FFmpeg : échec"]);   // avant : une erreur de Python, et la transcription, les sons, les musiques n'étaient jamais réparés
    expect(r.ecrits).toEqual(["ffmpeg", "ffprobe", "ffprobe.cmd"]);   // les trois autres sont là
    expect(r.note).toHaveLength(1);
    expect(r.note[0]).toContain("raccourci ffmpeg.cmd impossible à écrire");
    expect(r.windows_sain).toEqual(["raccourcis FFmpeg"]);
    expect(r.sains).toEqual(["ffmpeg", "ffmpeg.cmd", "ffprobe", "ffprobe.cmd"]);
    expect(r.contenu).toBe('@"%~dp0..\\..\\moteur\\node_modules\\@remotion\\compositor-essai\\ffprobe.exe" %*\r\n');
    expect(r.ailleurs).toEqual(["raccourcis FFmpeg : échec"]);
    expect(r.dossier).toEqual(["raccourcis FFmpeg : échec"]);
    // et la réparation enchaîne bien les étapes suivantes après celle-ci
    const M = lire("outils/moteur.py");
    expect(M).toMatch(/reparer_ffmpeg\(faites\); point\(\)\n\s+if manque & \{'transcription', 'calcul'\}: reparer_transcription\(faites\); point\(\)/);
  });

  it("l'essai de la 3D : une panne sans rapport avec la 3D donne « on ne sait pas », jamais « ces styles ne se montent pas ici »", () => {
    const r = dernier(py(MOTEUR(tmp("3d")) + `
from PIL import Image
moteur.controles = lambda: ([], []); moteur.signature = lambda: 'sig'
E = T / 'essai'; E.mkdir()
def rend(code, couleur=None, octets=None, texte='Error: WebGL context could not be created'):
    def ex(cmd, **k):
        f = pathlib.Path(str(cmd[cmd.index('Essai3D') + 1])); f.unlink(missing_ok=True)
        if couleur: Image.new('RGB', (270, 480), couleur).save(f)
        if octets is not None: f.write_bytes(octets)
        return code, texte
    return ex
def essai_complet():
    """comme le vrai rendu d'essai : il réussit, puis fait l'image d'essai en 3D"""
    moteur.ESSAI_3D.clear(); moteur.ESSAI_3D.update(moteur.essai_3d(E, T, [])); return True, ''
def jouer():
    moteur.essai = essai_complet; r = moteur.verifier(forcer_essai=True)
    return [r['ok'], r['styles_3d'], moteur.ESSAI_3D.get('ok'), str(moteur.ESSAI_3D.get('erreur', ''))[:90]]
X = {}
ORANGE = (224, 122, 58)
moteur.executer = rend(0, ORANGE); X['cube'] = jouer(); CUBE = (T / 'essai-3d.png').read_bytes()
# 1. l'image est bonne (le cube s'y voit), mais l'outil qui la lit manque ou est abîmé (Pillow) : rien à voir avec la 3D
moteur.executer = rend(0, octets=CUBE)
vrai_pil = {k: v for k, v in sys.modules.items() if k == 'PIL' or k.startswith('PIL.')}
for k in vrai_pil: sys.modules[k] = None
X['pillow'] = jouer()
sys.modules.update(vrai_pil); X['cube_relu'] = jouer()   # Pillow revenu : la même image dit « oui »
# 2. l'image ne se relit pas (fichier coupé)
moteur.executer = rend(0, octets=b'pas une image'); X['illisible'] = jouer()
# 3. le rendu n'a pas pu se lancer du tout
moteur.executer = rend(-1, texte='[Errno 2] No such file or directory'); X['pas_lance'] = jouer()
# 4. les fichiers d'essai ne peuvent pas s'écrire
moteur.executer = rend(0, ORANGE); shutil.rmtree(E); X['pas_ecrit'] = jouer(); E.mkdir()
# les vrais « non » restent des « non » : le moteur refuse la 3D, ou rend une image vide
moteur.executer = rend(1); X['refus'] = jouer()
moteur.executer = rend(0, (10, 14, 30)); X['vide'] = jouer()
print(json.dumps(X))`));
    expect(r.cube).toEqual([true, true, true, ""]);
    expect(r.cube_relu).toEqual([true, true, true, ""]);
    for (const cas of ["pillow", "illisible", "pas_lance", "pas_ecrit"]) {
      expect(r[cas].slice(0, 3)).toEqual([true, null, null]);   // le moteur reste prêt, et les styles en 3D ne sont pas refusés
      expect(r[cas][3].length).toBeGreaterThan(5);              // la raison reste dans le journal du support
    }
    expect(r.pillow[3]).toMatch(/^L’image d’essai en 3D n’a pas pu être lue \((ImportError|ModuleNotFoundError)/);
    expect(r.pas_lance[3]).toMatch(/^Le rendu de l’image d’essai en 3D n’a pas pu se lancer/);
    expect(r.refus).toEqual([true, false, false, "Error: WebGL context could not be created"]);
    expect(r.vide.slice(0, 3)).toEqual([true, false, false]);
    expect(r.vide[3]).toMatch(/^La 3D a rendu une image vide/);
  });
});
