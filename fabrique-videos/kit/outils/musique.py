#!/usr/bin/env python3
"""La musique composée de Clap : une musique nouvelle pour chaque vidéo, écrite note par note sur cet ordinateur, gratuite.

  python3 outils/musique.py --liste                               -> les ambiances (JSON)
  python3 outils/musique.py <dossier> --compte <compte>           -> <dossier>/musique.mp3 et musique.json
        [--ambiance <id>] [--fort <s>] [--duree <s>] [--graine auto|<n>] [--meme] [--nouvelle]
  python3 outils/musique.py --exemple <id> <sortie.mp3> [--duree 30] [--graine <n>]

Le plus souvent, rien à lancer : config.json "musique": {"fichier": "composee", "ambiance": "mystere", "volume": 0.15,
"fort": 24.5?} et outils/rendu.py compose la musique tout seul, à la durée exacte de la vidéo.

Chaque musique part d'une graine jamais utilisée sur cet ordinateur (donnees/musiques-graines.json) : tonalité, tempo,
instruments, accords, rythmes et mélodie en dépendent, donc deux vidéos n'ont jamais la même musique. Elle dure la vidéo,
monte jusqu'au moment fort (`fort`, sinon aux deux tiers), baisse pendant les temps de réponse des quiz
(pauses_inserees.json) et finit sur un accord posé à la dernière seconde de parole. Les instruments viennent de
moteur/instruments/ (banque FluidR3_GM, licence MIT) ; il ne faut que numpy et FFmpeg.
"""
try: import aide   # « --help » : le mode d’emploi, tout de suite
except ImportError: pass   # sans lui, il ne manque que le mode d’emploi
import json, os, pathlib, random, subprocess, sys, time
import numpy as np

RACINE = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(RACINE / 'outils'))
INSTR = RACINE / 'moteur' / 'instruments'
GRAINES = RACINE / 'donnees' / 'musiques-graines.json'
R = 44100

# ——— les ambiances ———
# grilles : degrés (I = tonique ; minuscule = mineur, ° = diminué, b = un demi-ton plus bas), une par mesure
# rôles : chaque liste propose plusieurs instruments, la graine choisit ; `niveaux` = à partir de quel niveau d'intensité
# (1 début, 2 histoire, 3 montée, 4 sommet) le rôle joue.
AMBIANCES = {
    'mystere': dict(nom='Mystère', pour='Énigmes, histoires étranges, enquêtes', mode='mineur', tempo=(66, 84), mesure=[4],
        grilles=[['i', 'bVI', 'iv', 'V'], ['i', 'bVII', 'bVI', 'V'], ['i', 'iv', 'bVI', 'V'], ['i', 'bIII', 'iv', 'V'], ['i', 'i', 'bVI', 'V']],
        nappe=['nappe_chaude', 'cordes_lentes', 'nappe_halo', 'nappe_voix'], basse=['contrebasse', 'piano'], basse_style=['tenue', 'rondes'],
        accomp=[('arpege', 'boite_a_musique'), ('ostinato', 'pizzicato'), ('arpege', 'celesta'), ('arpege', 'harpe'), ('arpege', 'piano')],
        melodie=['celesta', 'vibraphone', 'flute', 'hautbois', 'violon', 'boite_a_musique'], contre=['violoncelle', 'clarinette', 'cor'],
        perc=['timbales', 'aucune', 'suspense'], registre=(67, 86), rythmes=[[2, 1, 1, 1.5, 0.5], [1, 1, 2, 4], [1.5, 0.5, 2]]),
    'peur': dict(nom='Peur', pour='Histoires qui font peur, légendes sombres', mode='phrygien', tempo=(56, 72), mesure=[4],
        grilles=[['i', 'bII', 'i', 'bII'], ['i', 'i', 'bvi', 'v'], ['i', 'bII', 'iv', 'v'], ['i', 'iv', 'bII', 'i']],
        nappe=['nappe_halo', 'cordes_lentes', 'nappe_voix', 'tremolo'], basse=['contrebasse', 'piano'], basse_style=['tenue'],
        accomp=[('arpege', 'boite_a_musique'), ('arpege', 'celesta'), ('goutte', 'piano'), ('goutte', 'harpe')],
        melodie=['boite_a_musique', 'violon', 'nappe_cristal', 'celesta'], contre=['violoncelle', 'choeur'],
        perc=['peur'], registre=(64, 84), rythmes=[[2, 2, 4], [3, 1, 4], [4, 2, 2]], desaccord=18),
    'suspense': dict(nom='Suspense', pour='Comptes à rebours, catastrophes évitées, « et si… »', mode='mineur', tempo=(92, 112), mesure=[4],
        grilles=[['i', 'i', 'bVI', 'bVI'], ['i', 'bVII', 'bVI', 'V'], ['i', 'iv', 'i', 'V'], ['i', 'bVI', 'bIII', 'bVII']],
        nappe=['cordes', 'nappe_chaude', 'tremolo'], basse=['contrebasse', 'basse_synthe', 'basse'], basse_style=['pulse', 'pulse'],
        accomp=[('ostinato16', 'cordes'), ('ostinato16', 'pizzicato'), ('ostinato', 'piano'), ('ostinato16', 'synthe_carre')],
        melodie=['cor', 'violoncelle', 'cuivres', 'piano'], contre=['violon', 'choeur', 'trompette'],
        perc=['suspense', 'epique'], registre=(55, 74), rythmes=[[2, 2], [1, 1, 2], [3, 1]]),
    'epique': dict(nom='Épique', pour='Batailles, exploits, records, rois et empires', mode='mineur', tempo=(88, 108), mesure=[4],
        grilles=[['i', 'bVI', 'bIII', 'bVII'], ['i', 'bVI', 'bVII', 'i'], ['bVI', 'bVII', 'i', 'i'], ['i', 'bVII', 'bVI', 'bVII']],
        nappe=['cordes', 'choeur'], basse=['contrebasse', 'basse'], basse_style=['rondes', 'pulse'],
        accomp=[('ostinato', 'cordes'), ('ostinato', 'tremolo'), ('ostinato16', 'cordes')],
        melodie=['cor', 'trompette', 'cuivres', 'violon'], contre=['choeur', 'cuivres', 'trombone'],
        perc=['epique'], registre=(55, 77), rythmes=[[2, 1, 1, 1.5, 0.5, 3], [3, 1, 2, 2], [1.5, 0.5, 2]]),
    'aventure': dict(nom='Aventure', pour='Voyages, explorations, découvertes lointaines', mode='majeur', tempo=(100, 124), mesure=[4],
        grilles=[['I', 'V', 'vi', 'IV'], ['I', 'bVII', 'IV', 'I'], ['vi', 'IV', 'I', 'V'], ['I', 'IV', 'vi', 'V']],
        nappe=['cordes', 'cor'], basse=['contrebasse', 'basse'], basse_style=['pulse', 'marche'],
        accomp=[('ostinato', 'cordes'), ('ostinato', 'pizzicato'), ('grattage', 'guitare_folk')],
        melodie=['cor', 'trompette', 'flute', 'violon'], contre=['cuivres', 'choeur', 'flute'],
        perc=['epique', 'marche'], registre=(60, 81), rythmes=[[1, 1, 2], [1.5, 0.5, 1, 1], [2, 1, 1]]),
    'histoire': dict(nom='Histoire', pour='Le passé, les rois, l’Antiquité, les vieilles légendes', mode='dorien', tempo=(70, 92), mesure=[4, 3],
        grilles=[['i', 'IV', 'i', 'bVII'], ['i', 'bVII', 'bVI', 'bVII'], ['i', 'v', 'bVI', 'bVII'], ['i', 'IV', 'bVII', 'i']],
        nappe=['cordes_lentes', 'cordes', 'choeur'], basse=['contrebasse', 'violoncelle'], basse_style=['tenue', 'rondes'],
        accomp=[('arpege', 'harpe'), ('arpege', 'guitare_nylon'), ('ostinato', 'pizzicato')],
        melodie=['flute', 'hautbois', 'flute_de_pan', 'violon', 'clarinette'], contre=['cor', 'violoncelle', 'choeur'],
        perc=['timbales', 'orchestre'], registre=(62, 84), rythmes=[[1, 1, 2], [1.5, 0.5, 2], [2, 1, 1]]),
    'joyeuse': dict(nom='Joyeuse', pour='Anecdotes drôles, « pourquoi… » du quotidien', mode='majeur', tempo=(108, 128), mesure=[4],
        grilles=[['I', 'V', 'vi', 'IV'], ['I', 'IV', 'V', 'IV'], ['I', 'vi', 'IV', 'V'], ['IV', 'I', 'V', 'vi']],
        nappe=['piano', 'accordeon', 'cordes'], basse=['basse_acoustique', 'basse', 'pizzicato'], basse_style=['pop', 'marche'],
        accomp=[('grattage', 'guitare_nylon'), ('grattage', 'guitare_folk'), ('piques', 'piano'), ('arpege', 'marimba')],
        melodie=['glockenspiel', 'sifflet', 'xylophone', 'flute', 'kalimba', 'marimba'], contre=['marimba', 'glockenspiel', 'clarinette'],
        perc=['pop', 'doux'], registre=(72, 91), rythmes=[[0.5, 0.5, 1, 1, 1.5], [0.5, 1, 1, 2], [1, 0.5, 0.5, 1, 1]]),
    'comique': dict(nom='Comique', pour='Gags, absurde, personnages ridicules', mode='majeur', tempo=(112, 136), mesure=[4],
        grilles=[['I', 'V', 'I', 'V'], ['I', 'IV', 'V', 'I'], ['I', 'vi', 'ii', 'V'], ['I', 'I', 'IV', 'V']],
        nappe=['accordeon', 'clarinette'], basse=['pizzicato', 'trombone', 'basse_acoustique'], basse_style=['marche'],
        accomp=[('pompe', 'piano'), ('pompe', 'accordeon'), ('pompe', 'banjo'), ('piques', 'pizzicato')],
        melodie=['clarinette', 'xylophone', 'sifflet', 'trompette', 'flute'], contre=['xylophone', 'glockenspiel', 'trombone'],
        perc=['comique'], registre=(65, 86), rythmes=[[0.5, 0.5, 0.5, 0.5, 1, 1], [1, 0.5, 0.5, 2], [0.5, 1, 0.5, 1, 1]]),
    'energique': dict(nom='Énergique', pour='Sport, défis, records, choses qui vont vite', mode='mineur', tempo=(118, 132), mesure=[4],
        grilles=[['i', 'bVI', 'bIII', 'bVII'], ['i', 'i', 'bVII', 'bVI'], ['bVI', 'bVII', 'i', 'i'], ['i', 'bIII', 'bVII', 'iv']],
        nappe=['nappe_chaude', 'cordes', 'synthe_scie'], basse=['basse_synthe', 'basse'], basse_style=['pulse'],
        accomp=[('ostinato16', 'synthe_carre'), ('grattage', 'guitare_electrique'), ('piques', 'piano_electrique'), ('ostinato', 'synthe_scie')],
        melodie=['synthe_scie', 'synthe_carre', 'guitare_electrique', 'trompette'], contre=['cuivres', 'synthe_carre', 'cordes'],
        perc=['electro', 'pop'], registre=(64, 84), rythmes=[[0.5, 0.5, 1, 0.5, 1.5], [1, 1, 0.5, 0.5, 1], [0.5, 0.5, 0.5, 0.5, 2]]),
    'jeu': dict(nom='Jeu', pour='Quiz, devinettes, défis, jeux rétro', mode='majeur', tempo=(116, 140), mesure=[4],
        grilles=[['I', 'vi', 'IV', 'V'], ['I', 'V', 'IV', 'V'], ['vi', 'IV', 'I', 'V'], ['I', 'iii', 'IV', 'V']],
        nappe=['synthe_carre', 'nappe_cristal'], basse=['basse_synthe'], basse_style=['pulse', 'pop'],
        accomp=[('arpege16', 'synthe_carre'), ('arpege', 'marimba'), ('piques', 'piano_electrique')],
        melodie=['synthe_carre', 'xylophone', 'glockenspiel', 'synthe_scie'], contre=['glockenspiel', 'synthe_carre'],
        perc=['retro', 'electro'], registre=(67, 91), rythmes=[[0.5, 0.5, 1, 1, 1], [0.5, 0.5, 0.5, 0.5, 2], [1, 0.5, 0.5, 1, 1]]),
    'science': dict(nom='Science', pour='Découvertes, espace, futur, technologie', mode='lydien', tempo=(96, 118), mesure=[4],
        grilles=[['I', 'II', 'I', 'II'], ['I', 'II', 'vi', 'V'], ['vi', 'IV', 'I', 'II'], ['I', 'V', 'II', 'IV']],
        nappe=['nappe_halo', 'nappe_cristal', 'nappe_chaude'], basse=['basse_synthe', 'basse'], basse_style=['pulse', 'tenue'],
        accomp=[('arpege16', 'synthe_carre'), ('arpege16', 'piano_electrique'), ('arpege', 'vibraphone'), ('arpege16', 'marimba')],
        melodie=['vibraphone', 'piano_electrique', 'synthe_carre', 'celesta'], contre=['nappe_cristal', 'glockenspiel', 'cordes'],
        perc=['electro', 'doux'], registre=(67, 88), rythmes=[[1, 1, 2], [0.5, 0.5, 1, 2], [2, 1, 1]]),
    'reveuse': dict(nom='Rêveuse', pour='Merveilleux, nature, magie, belles images', mode='majeur', tempo=(64, 84), mesure=[3, 4],
        grilles=[['I', 'iii', 'IV', 'IV'], ['I', 'V', 'vi', 'IV'], ['IV', 'I', 'V', 'vi'], ['I', 'IV', 'I', 'V']],
        nappe=['nappe_halo', 'cordes_lentes', 'nappe_voix'], basse=['contrebasse', 'piano'], basse_style=['tenue'],
        accomp=[('arpege', 'harpe'), ('arpege', 'celesta'), ('arpege', 'piano'), ('arpege', 'kalimba')],
        melodie=['flute', 'celesta', 'glockenspiel', 'vibraphone', 'hautbois'], contre=['violon', 'cor', 'clarinette'],
        perc=['aucune', 'doux'], registre=(69, 91), rythmes=[[2, 1], [1, 1, 1], [3]]),
    'douce': dict(nom='Douce', pour='Moments tendres, belles histoires, fins émouvantes', mode='majeur', tempo=(68, 88), mesure=[4, 3],
        grilles=[['I', 'V', 'vi', 'IV'], ['I', 'vi', 'IV', 'V'], ['IV', 'V', 'iii', 'vi'], ['I', 'IV', 'vi', 'V']],
        nappe=['cordes_lentes', 'nappe_chaude', 'cordes'], basse=['piano', 'contrebasse', 'violoncelle'], basse_style=['tenue', 'rondes'],
        accomp=[('arpege', 'piano'), ('arpege', 'guitare_nylon'), ('arpege', 'harpe')],
        melodie=['piano', 'violon', 'flute', 'hautbois', 'clarinette'], contre=['violoncelle', 'cor', 'flute'],
        perc=['aucune', 'doux'], registre=(65, 86), rythmes=[[2, 1, 1], [1.5, 0.5, 2], [1, 1, 2]]),
    'nostalgie': dict(nom='Nostalgie', pour='Souvenirs, enfance, années passées', mode='majeur', tempo=(72, 96), mesure=[3, 4],
        grilles=[['I', 'vi', 'ii', 'V'], ['I', 'iii', 'vi', 'IV'], ['vi', 'IV', 'I', 'V'], ['I', 'IV', 'iv', 'I']],
        nappe=['cordes_lentes', 'accordeon', 'nappe_chaude'], basse=['basse_acoustique', 'contrebasse', 'piano'], basse_style=['rondes', 'tenue'],
        accomp=[('arpege', 'piano'), ('arpege', 'guitare_nylon'), ('valse', 'piano'), ('arpege', 'vibraphone')],
        melodie=['piano', 'clarinette', 'violon', 'accordeon', 'vibraphone'], contre=['violoncelle', 'flute', 'cor'],
        perc=['balais', 'aucune'], registre=(64, 84), rythmes=[[2, 1, 1], [1, 1, 1, 1], [1.5, 0.5, 2]]),
    'triste': dict(nom='Grave', pour='Sujets graves, drames, hommages', mode='mineur', tempo=(56, 72), mesure=[4],
        grilles=[['i', 'bVI', 'bIII', 'bVII'], ['i', 'iv', 'bVI', 'V'], ['bVI', 'bIII', 'iv', 'V'], ['i', 'v', 'bVI', 'iv']],
        nappe=['cordes_lentes', 'nappe_chaude'], basse=['contrebasse', 'violoncelle', 'piano'], basse_style=['tenue'],
        accomp=[('arpege', 'piano'), ('goutte', 'piano'), ('arpege', 'harpe')],
        melodie=['violoncelle', 'violon', 'piano', 'hautbois'], contre=['cor', 'violon', 'choeur'],
        perc=['aucune', 'timbales'], registre=(57, 79), rythmes=[[2, 2], [3, 1], [4], [2, 1, 1]]),
    'detente': dict(nom='Détente', pour='Astuces, conseils, petits plaisirs du quotidien', mode='dorien', tempo=(78, 96), mesure=[4],
        grilles=[['ii', 'V', 'I', 'vi'], ['i', 'IV', 'i', 'IV'], ['I', 'iii', 'vi', 'ii'], ['IV', 'iii', 'ii', 'I']],
        nappe=['piano_electrique', 'nappe_chaude', 'vibraphone'], basse=['basse_acoustique', 'basse'], basse_style=['marchee', 'pop'],
        accomp=[('piques', 'piano_electrique'), ('grattage', 'guitare_electrique'), ('arpege', 'vibraphone')],
        melodie=['vibraphone', 'flute', 'piano_electrique', 'guitare_electrique', 'kalimba'], contre=['flute', 'vibraphone', 'clarinette'],
        perc=['balais', 'doux'], registre=(65, 84), rythmes=[[1, 0.5, 0.5, 2], [1.5, 0.5, 1, 1], [0.5, 1, 0.5, 2]], septiemes=True),
}
# les musiques d'avant (« musiques/… » de liste.json) et les tons : quelle ambiance va avec quoi
ALIAS = {'marche': 'comique', 'tension': 'suspense', 'horreur': 'peur', 'calme': 'douce', 'nature': 'reveuse', 'futur': 'science', 'sport': 'energique', 'quiz': 'jeu', 'grave': 'triste'}

MODES = {'majeur': [0, 2, 4, 5, 7, 9, 11], 'mineur': [0, 2, 3, 5, 7, 8, 10], 'dorien': [0, 2, 3, 5, 7, 9, 10],
         'phrygien': [0, 1, 3, 5, 7, 8, 10], 'lydien': [0, 2, 4, 6, 7, 9, 11]}
DEGRES = {'I': 0, 'bII': 1, 'II': 2, 'bIII': 3, 'III': 4, 'IV': 5, 'bV': 6, 'V': 7, 'bVI': 8, 'VI': 9, 'bVII': 10, 'VII': 11}


def accord(sym, tonique, septieme=False):
    """'bVI' -> (racine en demi-tons, intervalles). Majuscule = majeur, minuscule = mineur, ° = diminué."""
    dim = sym.endswith('°'); s = sym.rstrip('°'); plat = s.startswith('b'); coeur = s[1:] if plat else s
    base = ('b' if plat else '') + coeur.upper()
    r = (tonique + DEGRES[base]) % 12
    mineur = coeur.islower()
    iv = [0, 3, 6] if dim else [0, 3, 7] if mineur else [0, 4, 7]
    if septieme and not dim: iv = iv + [10 if mineur else 11 if base in ('I', 'IV') else 10]
    return r, iv


def voicing(r, iv, bas):
    out = []
    for i in iv:
        n = r + i
        while n < bas: n += 12
        while n >= bas + 12: n -= 12
        out.append(n)
    return sorted(set(out))


# ——— les instruments (échantillons) ———
class Banque:
    def __init__(self):
        self.index = json.loads((INSTR / 'index.json').read_text(encoding='utf-8'))
        self.cache = {}

    def _audio(self, nom):
        if nom not in self.cache:
            import systeme
            # en WAV 16 bits : le FFmpeg du moteur vidéo (le seul de bien des clients) ne sait pas écrire de -f f32le
            self.cache[nom] = np.frombuffer(systeme.pcm16(['-i', INSTR / f'{nom}.ogg'], R), dtype='<i2').astype(np.float32) / 32768
        return self.cache[nom]

    def note(self, inst, hauteur, duree, desaccord=0.0):
        I = self.index['instruments'][inst]; a = self._audio(inst); dec = self.index['decalage']
        notes = I['notes']; k = min(range(len(notes)), key=lambda j: abs(notes[j] - hauteur)); n0 = notes[k]
        ratio = 2 ** ((hauteur - n0 + desaccord / 100) / 12)
        debut = int((k * I['case'] + dec) * R); joue = I['joue']; rel = I['relache']
        src = a[debut: debut + int((joue + 0.9) * R)]
        tenu = I['tenu']
        besoin = (min(duree, joue / ratio) if not tenu else duree) + rel
        n_out = int(besoin * R)
        if tenu and duree * ratio > joue * 0.9:   # une note tenue plus longue que l'échantillon : on boucle la partie stable
            corps = src[:int(joue * R)]
            b0, b1 = int(joue * 0.45 * R), int(joue * 0.95 * R); boucle = corps[b0:b1]; x = int(0.08 * R)
            morceaux = [corps[:b1]]; lg = b1; f = np.linspace(0, 1, x, dtype=np.float32)
            while lg < n_out * ratio + R:
                prec = morceaux[-1]; morceaux[-1] = prec[:-x]
                morceaux.append(prec[-x:] * np.sqrt(1 - f) + boucle[:x] * np.sqrt(f)); morceaux.append(boucle[x:]); lg += len(boucle) - x
            src = np.concatenate(morceaux)
        pos = np.arange(n_out) * ratio
        pos = pos[pos < len(src) - 1]
        y = np.interp(pos, np.arange(len(src)), src).astype(np.float32)
        # relâche : la note s'éteint en `rel` secondes après sa fin
        fin = int(min(duree, len(y) / R) * R) if tenu else int(min(duree, joue / ratio) * R)
        if fin < len(y):
            nr = len(y) - fin; y[fin:] *= np.exp(-np.linspace(0, 6, nr)).astype(np.float32)
        y[:64] *= np.linspace(0, 1, min(64, len(y)), dtype=np.float32)[:len(y[:64])]
        return y

    def frappe(self, kit, son):
        P = self.index['percussions']
        if kit not in P or son not in P[kit]['sons']:
            kit = next((k for k in ('standard', 'piece') if son in P[k]['sons']), None)
            if not kit: return np.zeros(1, np.float32)
        k = P[kit]['sons'].index(son); a = self._audio('kit-' + kit); c = P[kit]['case']
        d = int((k * c + self.index['decalage']) * R)
        return a[d: d + int((c - 0.1) * R)]


# ——— la partition ———
class Partition:
    def __init__(self):
        self.notes = []   # (t, durée, piste, hauteur, force 0-1)
        self.frappes = []  # (t, kit, son, force)
        self.pistes = {}  # piste -> {inst, pan, volume, reverb, desaccord}

    def piste(self, nom, inst, pan=0.0, volume=1.0, reverb=0.25, desaccord=0.0):
        self.pistes[nom] = dict(inst=inst, pan=pan, volume=volume, reverb=reverb, desaccord=desaccord)

    def n(self, piste, t, d, h, f):
        if piste in self.pistes: self.notes.append((t, d, piste, int(h), max(0.05, min(1.0, f))))

    def x(self, t, kit, son, f):
        self.frappes.append((t, kit, son, max(0.05, min(1.0, f))))

    def vivant(self, rng):
        """Comme joué par des gens : quelques millièmes de seconde et un rien de force d'écart, jamais tout pile (la première note, si)."""
        peu = lambda t, e: 0.0 if t < 0.02 else max(0.0, t + max(-2 * e, min(2 * e, rng.gauss(0, e))))
        fort = lambda f: max(0.05, min(1.0, f * (1 + max(-0.12, min(0.12, rng.gauss(0, 0.05))))))
        self.notes = [(peu(t, 0.007), d, p, h, fort(f)) for (t, d, p, h, f) in self.notes]
        self.frappes = [(peu(t, 0.003), k, s, fort(f)) for (t, k, s, f) in self.frappes]


def jouer(P, banque, duree, kits_reverb=0.18):
    n = int((duree + 0.5) * R)
    sec = np.zeros((2, n), np.float32); env = np.zeros((2, n), np.float32)
    for (t, d, piste, h, f) in P.notes:
        p = P.pistes[piste]
        y = banque.note(p['inst'], h, d, p['desaccord']) * (f ** 1.5) * p['volume']
        i = int(t * R)
        if i >= n or len(y) == 0: continue
        y = y[: n - i]
        g, dr = np.cos((p['pan'] + 1) * np.pi / 4), np.sin((p['pan'] + 1) * np.pi / 4)
        sec[0, i:i + len(y)] += y * g; sec[1, i:i + len(y)] += y * dr
        env[0, i:i + len(y)] += y * g * p['reverb']; env[1, i:i + len(y)] += y * dr * p['reverb']
    for (t, kit, son, f) in P.frappes:
        y = banque.frappe(kit, son) * (f ** 1.4) * 0.9
        i = int(t * R)
        if i >= n: continue
        y = y[: n - i]
        sec[:, i:i + len(y)] += y; env[:, i:i + len(y)] += y * kits_reverb
    return sec + reverb(env)


def reverb(x, rt=2.2, pre=0.025):
    """Une salle : bruit qui s'éteint (deux canaux différents), adouci dans les aigus ; convolution par FFT."""
    rng = np.random.default_rng(1)
    L = int(rt * R); t = np.arange(L) / R
    ir = rng.standard_normal((2, L)).astype(np.float32) * np.exp(-6.9 * t / rt).astype(np.float32)
    k = np.ones(8, np.float32) / 8
    ir = np.stack([np.convolve(ir[c], k, 'same') for c in range(2)])
    ir = np.concatenate([np.zeros((2, int(pre * R)), np.float32), ir], axis=1); ir /= np.sqrt((ir ** 2).sum(axis=1, keepdims=True)) * 3
    m = x.shape[1] + ir.shape[1]; N = 1 << (m - 1).bit_length()
    out = np.fft.irfft(np.fft.rfft(x, N) * np.fft.rfft(ir, N), N)[:, : x.shape[1]]
    return out.astype(np.float32)


# ——— le compositeur ———
def composer(amb_id, duree, graine, fort=None, calmes=()):
    A = AMBIANCES[amb_id]; rng = random.Random(graine)
    tonique = rng.randrange(12)
    mesure = rng.choice(A['mesure'])
    queue = 2.2 if duree > 12 else 1.4          # l'accord final résonne jusqu'au bout
    fin = max(4.0, duree - queue)
    tempo0 = rng.uniform(*A['tempo'])
    temps_mesure = 60 / tempo0 * mesure
    N = max(3, round(fin / temps_mesure))
    tm = fin / N; tb = tm / mesure                # la mesure ajustée : la dernière tombe pile sur la fin
    tempo = 60 / tb
    grille = list(rng.choice(A['grilles']))
    if rng.random() < 0.35: grille = grille[2:] + grille[:2]
    grille2 = list(rng.choice([g for g in A['grilles'] if ('I' in g) == ('I' in grille)]))    # le sommet change parfois de grille (jamais de majeur à mineur)
    sept = A.get('septiemes', False)
    P = Partition()
    def autre(liste, *pris):   # un instrument différent de ceux déjà pris, quand c'est possible
        return rng.choice([x for x in liste if x not in pris] or liste)
    astyle, accomp = rng.choice(A['accomp']); melo = autre(A['melodie'], accomp)
    nappe = autre(A['nappe'], accomp, melo); basse = autre(A['basse'], accomp, melo, nappe); bstyle = rng.choice(A['basse_style'])
    contre = autre(A['contre'], melo, accomp, nappe, basse)
    perc = rng.choice(A['perc']); des = A.get('desaccord', 0)
    P.piste('nappe', nappe, pan=rng.uniform(-0.2, 0.2), volume=0.42, reverb=0.45)
    P.piste('basse', basse, pan=0.0, volume=0.7, reverb=0.12)
    P.piste('accomp', accomp, pan=rng.choice([-0.35, 0.35]), volume=0.5, reverb=0.3, desaccord=des if accomp == 'boite_a_musique' else 0)
    P.piste('melodie', melo, pan=rng.uniform(-0.15, 0.15), volume=0.55, reverb=0.35, desaccord=des if melo == 'boite_a_musique' else 0)
    P.piste('contre', contre, pan=-P.pistes['accomp']['pan'] * 0.8, volume=0.45, reverb=0.4)
    # les niveaux d'intensité, mesure par mesure
    m_fort = min(N - 2, max(2, round((fort if fort else 0.64 * duree) / tm)))
    intro = max(1, round(N * 0.12)) if N > 6 else 1
    def niveau(m):
        if m < intro: return 1
        if m >= N - 1: return 3   # la dernière mesure amène l'accord final (avant : un trou de 8 dB juste avant la fin)
        if m >= m_fort: return 4
        if m >= m_fort - 2: return 3
        return 2
    def grille_de_m(m): return grille2 if m >= m_fort and rng_g else grille
    def grille_de(m): return grille_de_m(m)[m % len(grille)]
    rng_g = rng.random() < 0.4
    bas_basse = 28 + rng.randrange(0, 5)
    for m in range(N):
        L = niveau(m); t = m * tm; r, iv = accord(grille_de(m), tonique, sept)
        f = {1: 0.5, 2: 0.62, 3: 0.72, 4: 0.85}[L]
        # la nappe : l'accord tenu
        if L >= 1 and not (perc == 'peur' and L == 1 and m % 2):
            for h in voicing(r, iv, 52 + rng.choice([0, 2])): P.n('nappe', t, tm * 0.98, h, f * 0.8)
        # la basse, dès la première seconde (une note tenue : la musique est là tout de suite, au lieu d'une nappe qui met du temps à venir)
        b = voicing(r, [0], bas_basse)[0] + (12 if basse in ('violoncelle', 'pizzicato', 'trombone', 'piano') and bas_basse < 36 else 0)
        q = voicing(r, [7], b)[0] - 12 if voicing(r, [7], b)[0] - 12 > b - 6 else voicing(r, [7], b)[0]
        if bstyle == 'tenue' or m == 0: P.n('basse', t, tm * 0.98, b, f * (1.15 if m == 0 else 1))
        elif bstyle == 'rondes': P.n('basse', t, tm / 2 * 0.95, b, f); P.n('basse', t + tm / 2, tm / 2 * 0.9, b if rng.random() < 0.5 else q, f * 0.9)
        elif bstyle == 'pulse':
            for k in range(mesure * 2): P.n('basse', t + k * tb / 2, tb / 2 * 0.7, b, f * (1 if k % 2 == 0 else 0.8))
        elif bstyle == 'pop':
            for (x, d) in ((0, 1.2), (1.5, 0.5), (2, 1)) if mesure == 4 else ((0, 1), (2, 1)): P.n('basse', t + x * tb, d * tb * 0.9, b, f)
        elif bstyle == 'marche':
            for k in range(mesure): P.n('basse', t + k * tb, tb * 0.5, b if k % 2 == 0 else q, f * (1 if k == 0 else 0.85))
        elif bstyle == 'marchee':  # basse qui marche (détente)
            ech = [b, b + iv[1], b + iv[2] % 12 + (0 if b + iv[2] % 12 > b else 12), b + 10]
            for k in range(mesure): P.n('basse', t + k * tb, tb * 0.85, ech[k % len(ech)], f * 0.9)
        # l'accompagnement
        v = voicing(r, iv, 55 if accomp not in ('boite_a_musique', 'celesta', 'glockenspiel', 'kalimba') else 67)
        if L >= 1 and not (L == 1 and astyle in ('pompe', 'piques', 'ostinato16') and m == 0 and N > 6):
            fa = f * 0.85
            if astyle == 'arpege':
                motif = [v[0], v[1], v[2 % len(v)], v[1], v[0] + 12, v[1], v[2 % len(v)], v[1]] if mesure == 4 else [v[0], v[1], v[2 % len(v)], v[0] + 12, v[2 % len(v)], v[1]]
                for k, h in enumerate(motif):
                    if L == 1 and k % 2 and N > 6: continue
                    P.n('accomp', t + k * tb / 2, tb * 1.2, h, fa * (1 if k % mesure == 0 else 0.8))
            elif astyle == 'arpege16':
                motif = [v[0], v[1], v[2 % len(v)], v[0] + 12]
                for k in range(mesure * 4): P.n('accomp', t + k * tb / 4, tb / 4 * 0.9, motif[k % 4] + (12 if k // 8 % 2 and L >= 3 else 0), fa * (1 if k % 4 == 0 else 0.7))
            elif astyle == 'ostinato':
                motif = [v[0], v[0], v[1], v[0], v[2 % len(v)], v[0], v[1], v[2 % len(v)]]
                for k in range(mesure * 2): P.n('accomp', t + k * tb / 2, tb / 2 * 0.6, motif[k % 8], fa * (1 if k % 4 == 0 else 0.75))
            elif astyle == 'ostinato16':
                for k in range(mesure * 4): P.n('accomp', t + k * tb / 4, tb / 4 * 0.6, v[0] + (12 if k % 4 == 2 else 0) + (iv[1] if k % 8 == 6 else 0), fa * (1 if k % 4 == 0 else 0.65))
            elif astyle == 'grattage':
                for (x, d, ff, haut) in ((0, 1, 1, 0), (1, 0.5, 0.75, 1), (1.5, 0.5, 0.85, 0), (2.5, 0.5, 0.78, 1), (3, 1, 0.9, 0))[: 5 if mesure == 4 else 3]:
                    vv = voicing(r, iv, 50) + [voicing(r, iv, 62)[0]]
                    for j, h in enumerate(vv[::-1] if haut else vv): P.n('accomp', t + x * tb + j * 0.012, d * tb * 0.95, h, fa * ff)
            elif astyle == 'piques':
                for x in ((0.5, 1.5, 2.5, 3.5) if mesure == 4 else (1, 2)):
                    for h in v: P.n('accomp', t + x * tb, tb * 0.3, h, fa * 0.85)
            elif astyle == 'pompe':
                for k in range(mesure):
                    if k % 2:
                        for h in v: P.n('accomp', t + k * tb, tb * 0.35, h, fa * 0.8)
            elif astyle == 'valse':
                for k in range(1, mesure):
                    for h in v: P.n('accomp', t + k * tb, tb * 0.6, h, fa * 0.7)
            elif astyle == 'goutte':
                for k in range(mesure):
                    if rng.random() < 0.45: P.n('accomp', t + k * tb + rng.choice([0, tb / 2]), tb * 2, rng.choice(v) + 12, fa * 0.8)
        # les percussions
        percussions(P, perc, m, t, tb, mesure, L, N, m_fort, rng)
    # la mélodie (3.33) : un petit air de deux mesures, qu'on retient ; il est redit sur chaque accord, se pose toutes les quatre
    # mesures, et revient au sommet, plus haut et plus fourni. (Avant : une promenade au hasard, qui ne revenait jamais.)
    air = petit_air(rng, A['rythmes'], mesure); tenue = {}
    def notes_de(m, bas, haut, inst):   # les notes de la gamme et celles de l'accord, là où cet instrument sonne bien
        r, iv = accord(grille_de(m), tonique); tons = {(r + i) % 12 for i in iv}
        pcs = {(tonique + g) % 12 for g in MODES[mode_de(A['mode'], grille_de_m(m))]}
        for pc in tons:
            if pc not in pcs: pcs -= {(pc - 1) % 12, (pc + 1) % 12}; pcs.add(pc)
        bas, haut = dans_sa_tessiture(inst, bas, haut)
        gamme = [x for x in range(bas, haut + 1) if x % 12 in pcs]
        return gamme, [x for x in gamme if x % 12 in tons]
    lo, hi = A['registre']
    def chanter(de, a, densite, force, legato, centre):
        ancre, avant = {}, None
        for m in range(de, a):
            k = (m - intro) % 4; b = k % 2; gamme, tons = notes_de(m, lo, hi, melo)
            base = min(tons, key=lambda y: (abs(y - (ancre.get(b, centre) + centre) / 2), y)); ancre[b] = base
            fin_de_phrase = k == 3 or m == N - 1
            for (x, d, pas, u) in air[b]:
                temps_fort = x == 0 or (mesure == 4 and x == 2)
                if not temps_fort and u > densite: continue
                h = gamme[max(0, min(len(gamme) - 1, gamme.index(base) + pas))]
                pose = fin_de_phrase and x >= mesure / 2 - 1e-6
                if pose:   # la phrase se pose : ouverte la première fois, sur la tonique la seconde
                    repos = [y for y in tons if y % 12 == tonique] if (m - intro) // 4 % 2 or m == N - 1 else [y for y in tons if y % 12 != tonique]
                    h = min(repos or tons, key=lambda y: (abs(y - h), y)); d = (mesure - x) * 0.85
                elif temps_fort or d > 0.99: h = min(tons, key=lambda y: (abs(y - h), y))   # une note qui dure est une note de l'accord
                if avant is not None and abs(h - avant) > 9 and (h - 12 if h > avant else h + 12) in gamme: h += -12 if h > avant else 12   # jamais un grand saut
                avant = h
                P.n('melodie', m * tm + x * tb, d * tb * legato, h, force * (1.0 if temps_fort else 0.85))
                if temps_fort: tenue[m, x] = h % 12
                if pose: break
    milieu = (lo + hi) // 2
    chanter(intro, m_fort, 0.55, 0.6, 1.05, milieu - 2)
    chanter(m_fort, N, 0.85, 0.8, 1.0, min(milieu + 4, hi - 4))
    # le contre-chant : au sommet seulement, des notes longues qui passent d'un accord à l'autre au plus près, sous la mélodie
    if N - 1 - m_fort >= 2:
        cur = milieu - 9
        for m in range(m_fort, N):
            _, tons = notes_de(m, lo - 14, hi - 7, contre)
            for x in ((0, 2) if mesure == 4 else (0,)):
                libres = [y for y in tons if y % 12 != tenue.get((m, x))] or tons
                cur = min(libres, key=lambda y: (abs(y - cur) + (3 if x and y == cur else 0), y))
                P.n('contre', (m * tm) + x * tb, (2 if mesure == 4 else mesure) * tb * 1.05, cur, 0.55 if x == 0 else 0.48)
    # l'accord final, posé sur la fin et tenu jusqu'au bout
    r, iv = accord('i' if MODES[mode_de(A['mode'], grille)][2] == 3 else 'I', tonique)
    tf = N * tm; d = duree - tf + 0.3
    for h in voicing(r, iv, 52): P.n('nappe', tf, d, h, 0.75)
    for h in voicing(r, iv, 64): P.n('accomp', tf, d, h, 0.65)
    P.n('basse', tf, d, voicing(r, [0], bas_basse)[0], 0.8)
    bas, haut = dans_sa_tessiture(melo, lo, hi)
    P.n('melodie', tf, d, min((x for x in range(bas, haut + 1) if x % 12 == r), key=lambda x: abs(x - (lo + hi) // 2)), 0.6)
    P.vivant(random.Random(graine ^ 0x5EED))
    if perc not in ('aucune', 'peur', 'doux', 'balais'): P.x(tf, 'standard', 'cymbale', 0.75)
    if perc in ('epique', 'timbales', 'orchestre'): P.x(tf, 'orchestre', 'grosse_caisse', 0.9)
    infos = dict(ambiance=amb_id, graine=graine, duree=round(duree, 2), tempo=round(tempo, 1), mesure=mesure, tonique=tonique,
                 mode=A['mode'], instruments=[nappe, basse, accomp, melo, contre], percussions=perc, fort=round(m_fort * tm, 2),
                 intro=round(intro * tm, 2), grille=grille)
    return P, infos


def mode_de(mode, grille):
    """La gamme qui va avec ces accords : une grille en majeur (« I ») d'une ambiance en mineur se joue en majeur, et l'inverse."""
    if 'I' in grille and MODES[mode][2] == 3: return 'majeur'
    if 'i' in grille and MODES[mode][2] == 4: return 'mineur'
    return mode


def petit_air(rng, rythmes, mesure):
    """Deux mesures qu'on retient : [(temps, durée, pas dans la gamme depuis la note de départ, sa rareté)…] pour chacune."""
    air = []
    for _ in range(2):
        x, pas, sens, notes = 0.0, 0, rng.choice((1, -1)), []
        for d in faire_rythme(rng, rng.choice(rythmes), mesure):
            notes.append((round(x, 3), d, pas, rng.random())); x += d
            pas = max(-4, min(5, pas + (sens if rng.random() < 0.7 else -sens) * rng.choice((1, 1, 2))))
        air.append(notes)
    return air


TESSITURES = {}


def dans_sa_tessiture(inst, bas, haut):
    """La hauteur demandée, ramenée par octaves là où l'instrument sonne vrai (un violoncelle ne joue pas comme une flûte)."""
    if not TESSITURES:
        for k, v in json.loads((INSTR / 'index.json').read_text(encoding='utf-8'))['instruments'].items(): TESSITURES[k] = (min(v['notes']) - 2, max(v['notes']) + 2)
    mini, maxi = TESSITURES.get(inst, (0, 127))
    while haut > maxi and bas - 12 >= mini: bas -= 12; haut -= 12
    while bas < mini and haut + 12 <= maxi: bas += 12; haut += 12
    bas, haut = max(bas, mini), min(haut, maxi)
    return (bas, haut) if haut - bas >= 12 else (max(mini, haut - 12), haut) if haut - 12 >= mini else (mini, mini + 12)


def faire_rythme(rng, choix, mesure):
    out, x = [], 0.0
    while x < mesure - 1e-6:
        d = rng.choice(choix)
        if x + d > mesure: d = mesure - x
        out.append(d); x += d
    return out


def percussions(P, style, m, t, tb, mesure, L, N, m_fort, rng):
    X = P.x; f = {1: 0.45, 2: 0.6, 3: 0.72, 4: 0.85}[L]
    avant_fort = m == m_fort - 1
    if style == 'aucune': return
    if style == 'timbales':
        if m in (0, m_fort) or (L == 4 and m % 2 == 0): X(t, 'orchestre', 'grosse_caisse', f)
        if avant_fort:
            for k in range(8): X(t + (mesure - 2) * tb + k * tb / 4, 'orchestre', 'tom_grave', 0.35 + k * 0.07)
        if m == m_fort: X(t, 'orchestre', 'cymbale', 0.8)
        return
    if style == 'peur':
        if L >= 2 and m % 2 == 0: X(t, 'orchestre', 'grosse_caisse', f * 0.8)
        if L >= 3 and rng.random() < 0.5: X(t + rng.choice([1.5, 2.5, 3]) * tb, 'orchestre', 'tom_grave', f * 0.6)
        if m == m_fort: X(t, 'orchestre', 'cymbale', 0.7); X(t, 'puissant', 'tom_grave', 0.9)
        return
    if style == 'suspense':
        if L >= 1:
            for k in range(mesure * 2): X(t + k * tb / 2, 'standard', 'bloc_haut' if L < 3 else 'charleston', (0.35 if k % 2 else 0.5) * (f + 0.2))
        if L >= 2:
            for k in range(mesure): X(t + k * tb, 'puissant', 'tom_grave', f * (0.9 if k == 0 else 0.6))
        if avant_fort:
            for k in range(8): X(t + (mesure - 2) * tb + k * tb / 4, 'standard', 'caisse_claire', 0.3 + k * 0.08)
        if m == m_fort: X(t, 'standard', 'cymbale', 0.85)
        return
    if style == 'epique':
        if L >= 1:
            for x in ((0, 1.5, 2) if mesure == 4 else (0, 1.5)): X(t + x * tb, 'puissant', 'tom_grave', f * (1 if x == 0 else 0.75))
        if L >= 2:
            X(t, 'orchestre', 'grosse_caisse', f)
            if mesure == 4: X(t + 3.5 * tb, 'puissant', 'tom_bas', f * 0.8); X(t + 3.75 * tb, 'puissant', 'tom_grave', f * 0.85)
        if L >= 4:
            for k in range(mesure * 2): X(t + k * tb / 2, 'orchestre', 'caisse_claire', 0.35 + (0.25 if k % 2 == 0 else 0))
        if avant_fort:
            for k in range(8): X(t + (mesure - 2) * tb + k * tb / 4, 'orchestre', 'caisse_claire', 0.4 + k * 0.07)
        if m in (m_fort, max(1, N // 4)) or (L == 4 and (m - m_fort) % 4 == 0): X(t, 'orchestre', 'cymbale', 0.85)
        return
    if style == 'orchestre':
        if L >= 2 and m % 2 == 0: X(t, 'orchestre', 'grosse_caisse', f * 0.8)
        if L >= 3:
            for k in range(mesure): X(t + k * tb, 'orchestre', 'tambourin', 0.4 if k % 2 else 0.5)
        if m == m_fort: X(t, 'orchestre', 'cymbale', 0.8)
        return
    if style == 'marche':
        if L >= 2:
            for k in range(mesure): X(t + k * tb, 'orchestre', 'grosse_caisse' if k % 2 == 0 else 'caisse_claire', f * 0.8)
            if L >= 3:
                for k in range(mesure * 2): X(t + k * tb / 2 + tb / 4, 'orchestre', 'caisse_claire', 0.3)
        if m == m_fort: X(t, 'orchestre', 'cymbale', 0.8)
        return
    if style == 'comique':
        for k in range(mesure):
            if L >= 2: X(t + k * tb, 'standard', 'bloc_haut' if k % 2 else 'bloc_bas', f * 0.7)
        if L >= 3 and mesure == 4: X(t + 3.5 * tb, 'standard', 'cloche_vache', 0.45)
        if m == m_fort: X(t, 'standard', 'splash', 0.7)
        return
    if style == 'balais':
        if L >= 2:
            X(t, 'balais', 'grosse_caisse', f * 0.6)
            for k in range(mesure):
                X(t + k * tb, 'balais', 'ride', 0.35 + (0.1 if k % 2 else 0)); X(t + k * tb + tb * 0.66, 'balais', 'ride', 0.25)
                if k % 2: X(t + k * tb, 'balais', 'caisse_claire', f * 0.55)
        return
    if style == 'doux':
        if L >= 2:
            for k in range(mesure * 2): X(t + k * tb / 2, 'standard', 'maracas', 0.22 if k % 2 else 0.3)
            X(t, 'standard', 'grosse_caisse', f * 0.55)
            if mesure == 4: X(t + 2 * tb, 'standard', 'cercle', f * 0.45)
        return
    if style in ('pop', 'electro', 'retro'):
        kit = {'pop': 'standard', 'electro': 'electronique', 'retro': 'tr808'}[style]
        if L >= 2:
            coups = (0, 2) if style == 'pop' else tuple(range(mesure))
            if style == 'pop' and mesure == 4 and rng.random() < 0.5: coups = (0, 2, 2.5)
            for x in coups: X(t + x * tb, kit, 'grosse_caisse', f)
            for x in range(1, mesure, 2): X(t + x * tb, kit, 'claquement' if L >= 4 or style != 'pop' else 'caisse_claire', f * 0.85)
            pas = 4 if (style == 'electro' and L >= 4) else 2
            for k in range(mesure * pas): X(t + k * tb / pas, kit, 'charleston', 0.28 if k % 2 else 0.38)
            if L >= 4 and style == 'pop':
                for k in range(mesure): X(t + k * tb + tb / 2, 'standard', 'tambourin', 0.3)
        elif L == 1 and style != 'pop':
            X(t, kit, 'grosse_caisse', 0.4)
        if avant_fort:
            for k in range(4): X(t + (mesure - 1) * tb + k * tb / 4, kit if kit != 'tr808' else 'standard', 'caisse_claire', 0.4 + k * 0.1)
        if m == m_fort: X(t, 'standard', 'cymbale', 0.8)
        return


ENTREE = 3.5   # l'entrée (une ou deux mesures, peu d'instruments) : jamais plus de 3,5 dB sous la force de toute la musique


def au_volume(son, cible=-16.0, intro=0.0):
    """Le volume final (3.33) : UN SEUL réglage pour toute la musique, pour qu'elle monte vraiment jusqu'au moment fort (le réglage
    d'avant remontait sans cesse les passages doux et écrasait la montée). Les graves qu'un téléphone ne sait pas jouer sont allégés, la
    force est mesurée comme l'oreille l'entend (BS.1770), et rien ne sature.
    intro : la durée de l'entrée. Dans une vidéo sans voix, c'est elle qu'on entend en premier : « Jeu » commençait 10 dB sous le reste,
    presque du silence. Sa douceur reste, à 3,5 dB, et le volume rejoint la suite au moment où les autres instruments entrent."""
    n = son.shape[1]; N = 1 << max(1, (n + R - 1)).bit_length(); f = np.fft.rfftfreq(N, 1 / R); s = 2j * np.pi * f
    clair = (f / 32) ** 4 / (1 + (f / 32) ** 4) * (1 - 0.3 / (1 + (f / 130) ** 4))
    w, vh, q = 2 * np.pi * 1681.97, 10 ** (3.99984 / 20), 0.7071752
    w2, q2 = 2 * np.pi * 38.13547, 0.5003270
    oreille = np.abs((vh * s ** 2 + vh ** 0.49967 * w / q * s + w ** 2) / (s ** 2 + w / q * s + w ** 2)) * np.abs(s ** 2 / (s ** 2 + w2 / q2 * s + w2 ** 2))
    sortie, force = np.zeros_like(son), 0.0
    bloc, pas = int(0.4 * R), int(0.1 * R)
    for c in range(son.shape[0]):   # un côté à la fois : une longue vidéo ne remplit pas la mémoire
        F = np.fft.rfft(son[c], N) * clair
        sortie[c] = np.fft.irfft(F, N)[:n]
        k = np.concatenate([[0.0], np.cumsum(np.fft.irfft(F * oreille, N)[:n] ** 2)])
        debuts = np.arange(0, max(1, n - bloc), pas); force = force + (k[np.minimum(debuts + bloc, n)] - k[debuts]) / bloc
    db = lambda x: -0.691 + 10 * np.log10(np.maximum(x, 1e-12))
    def utile(x):
        x = x[db(x) > -70]
        return x[db(x) > db(x.mean()) - 10] if len(x) else x
    garde = utile(force)
    if not len(garde): return sortie
    if intro >= 0.8:
        plus = min(8.0, max(0.0, float(db(garde.mean()) - db(force[:int((intro - 0.4) / 0.1) + 1].mean())) - ENTREE))
        courbe = lambda t: 10 ** (np.interp(t, [intro - 0.5, intro + 0.5], [plus, 0.0]) / 20)
        m = min(n, int((intro + 0.5) * R)); sortie[:, :m] *= courbe(np.arange(m) / R).astype(sortie.dtype)
        garde = utile(force * courbe(debuts / R + 0.2) ** 2)
    sortie *= 10 ** ((cible - float(db(garde.mean()))) / 20)
    fort = np.abs(sortie) > 0.7   # au-dessus, les crêtes s'arrondissent au lieu de saturer
    sortie[fort] = np.sign(sortie[fort]) * (0.7 + 0.15 * np.tanh((np.abs(sortie[fort]) - 0.7) / 0.15))
    return sortie.astype(np.float32)


# ——— fabriquer le fichier ———
def fabriquer(amb_id, duree, graine, sortie, fort=None, calmes=()):
    if amb_id in ALIAS: amb_id = ALIAS[amb_id]
    if amb_id not in AMBIANCES: raise SystemExit(f"Ambiance inconnue : {amb_id} (voir --liste)")
    P, infos = composer(amb_id, duree, graine, fort, calmes)
    son = jouer(P, Banque(), duree)
    son = son[:, : int(duree * R)]
    # les temps de réponse des quiz : la musique BAISSE (elle ne se tait jamais : un trou de silence fait croire que la vidéo
    # a coupé), le compte à rebours joue son tic-tac par-dessus, puis elle remonte doucement
    BAS = 0.45
    if calmes:
        g = np.ones(son.shape[1], np.float32)
        for (a, d) in calmes:
            i0, i1 = int(max(0, a - 0.15) * R), int((a + d) * R)
            if i0 >= len(g): continue
            g[i0:min(i1, len(g))] = BAS
            f0 = int(0.3 * R); j = max(0, i0 - f0); g[j:i0] = np.minimum(g[j:i0], np.linspace(1, BAS, i0 - j))
            k = min(len(g), i1 + int(0.6 * R)); g[i1:k] = np.minimum(g[i1:k], np.linspace(BAS, 1, max(0, k - i1)))
        son *= g
        infos['calmes'] = [[round(a, 2), round(d, 2)] for a, d in calmes]; infos['calmes_niveau'] = BAS
    son = au_volume(son, intro=infos['intro'])
    n0 = min(son.shape[1], int(0.05 * R)); son[:, :n0] *= np.linspace(0, 1, n0, dtype=son.dtype)   # l'attaque adoucie (le filtre afade manque)
    import systeme
    ff = systeme.ffmpeg()
    tmp = str(sortie) + '.raw'
    son.T.astype(np.float32).tofile(tmp)
    try:
        subprocess.run([ff, '-v', 'error', '-y', '-f', 'f32le', '-ar', str(R), '-ac', '2', '-i', tmp,
                        '-b:a', '160k', str(sortie)], check=True)
    finally:
        try: os.remove(tmp)
        except OSError: pass
    return infos


def graine_neuve():
    """Une graine jamais utilisée sur cet ordinateur (et, tirée sur 48 bits, pratiquement jamais ailleurs)."""
    deja = set()
    try: deja = set(json.loads(GRAINES.read_text(encoding='utf-8')))
    except Exception: pass
    while True:
        g = random.SystemRandom().getrandbits(48)
        if g not in deja: break
    try:
        GRAINES.parent.mkdir(parents=True, exist_ok=True)
        GRAINES.write_text(json.dumps(sorted(deja | {g})[-20000:]), encoding='utf-8')
    except Exception: pass
    return g


def duree_de(D):
    for f, cle, plus in (('config.json', 'duree', 0.0), ('minutage.json', 'duree', 1.5)):
        try:
            v = float(json.loads((D / f).read_text(encoding='utf-8'))[cle])
            if v > 0: return v + plus
        except Exception: pass
    return None


def calmes_de(D):
    try: return [(float(p['t']), float(p['duree'])) for p in json.loads((D / 'pauses_inserees.json').read_text(encoding='utf-8'))]
    except Exception: return []


def pour_video(D, ambiance=None, fort=None, duree=None, graine=None, meme=False):
    D = pathlib.Path(D)
    avant = {}
    try: avant = json.loads((D / 'musique.json').read_text(encoding='utf-8'))
    except Exception: pass
    ambiance = ambiance or avant.get('ambiance') or 'joyeuse'
    ambiance = ALIAS.get(ambiance, ambiance)
    duree = duree or duree_de(D)
    if not duree: raise SystemExit('Durée de la vidéo inconnue : écris d’abord config.json (duree).')
    if graine is None:
        graine = avant['graine'] if meme and avant.get('graine') is not None and avant.get('ambiance') == ambiance else graine_neuve()
    t0 = time.time()
    infos = fabriquer(ambiance, duree, graine, D / 'musique.mp3', fort, calmes_de(D))
    infos['calcul_s'] = round(time.time() - t0, 1)
    if fort is not None: infos['fort_demande'] = fort
    anciennes = list(avant.get('anciennes', []))
    if avant.get('graine') is not None and avant.get('graine') != graine: anciennes = (anciennes + [{k: avant[k] for k in ('ambiance', 'graine') if k in avant}])[-10:]
    if anciennes: infos['anciennes'] = anciennes
    (D / 'musique.json').write_text(json.dumps(infos, ensure_ascii=False, indent=1), encoding='utf-8')
    return infos


def a_jour(D, cfg_mus, duree):
    """Vrai si musique.mp3 correspond déjà à cette ambiance, cette durée et ces silences (rien à recomposer)."""
    try:
        m = json.loads((pathlib.Path(D) / 'musique.json').read_text(encoding='utf-8'))
        amb = ALIAS.get(cfg_mus.get('ambiance'), cfg_mus.get('ambiance'))
        return ((pathlib.Path(D) / 'musique.mp3').exists() and (not amb or m.get('ambiance') == amb)
                and abs(float(m.get('duree', 0)) - duree) < 0.3
                and [[round(a, 2), round(d, 2)] for a, d in calmes_de(D)] == m.get('calmes', [])
                and (not m.get('calmes') or m.get('calmes_niveau') == 0.45)   # une musique d'avant 2.61 (muette au compte à rebours) se refait
                and (cfg_mus.get('fort') is None or abs(float(m.get('fort_demande', -99)) - float(cfg_mus['fort'])) < 0.05))
    except Exception:
        return False


# les musiques toutes faites de Clap (liste.json) : l'ambiance composée qui leur ressemble
DE_LA_BIBLIOTHEQUE = {'marche': 'comique', 'mystere': 'mystere', 'joyeuse': 'joyeuse', 'epique': 'epique', 'nostalgie': 'nostalgie', 'suspense': 'suspense'}
SANS_MUSIQUE_A_PART = "Cette vidéo a sa musique mêlée au son (course, défi ou illusion) : elle ne se change pas."


def remplacer(D, ambiance=None):
    """« Une autre musique » : la vidéo passe à la musique composée (ou en change), avec une graine neuve ; rendu.py la monte."""
    D = pathlib.Path(D); f = D / 'config.json'
    cfg = json.loads(f.read_text(encoding='utf-8'))
    if (D / 'son_tiktok.wav').exists() or ((D / 'plans.tsx').exists() and 'formats/illusion' in (D / 'plans.tsx').read_text(encoding='utf-8')):
        raise SystemExit(SANS_MUSIQUE_A_PART)
    m = cfg.get('musique') or {}
    if not ambiance:
        ambiance = m.get('ambiance') if m.get('fichier') == 'composee' else DE_LA_BIBLIOTHEQUE.get(pathlib.Path(str(m.get('fichier') or '')).stem)
    ambiance = ALIAS.get(ambiance, ambiance) or 'joyeuse'
    if ambiance not in AMBIANCES: raise SystemExit(f'Ambiance inconnue : {ambiance}')
    cfg['musique'] = {'fichier': 'composee', 'ambiance': ambiance, 'volume': float(m.get('volume') or 0.15), **({'fort': m['fort']} if m.get('fort') is not None and m.get('fichier') == 'composee' else {})}
    f.write_text(json.dumps(cfg, ensure_ascii=False), encoding='utf-8')
    return pour_video(D, ambiance, cfg['musique'].get('fort'), None, None, False)


def main():
    a = sys.argv[1:]
    def opt(n, d=None):
        return a[a.index(n) + 1] if n in a and a.index(n) + 1 < len(a) else d
    if not a or a[0] in ('-h', '--aide'): print(__doc__); return
    if a[0] == '--liste':
        print(json.dumps([{'id': k, 'nom': v['nom'], 'pour': v['pour']} for k, v in AMBIANCES.items()], ensure_ascii=False, indent=1)); return
    if a[0] == '--exemple':
        amb, sortie = a[1], a[2]; g = int(opt('--graine', '0')) or graine_neuve()
        print(json.dumps(fabriquer(amb, float(opt('--duree', '30')), g, sortie), ensure_ascii=False)); return
    D = pathlib.Path(a[0])
    if not D.is_dir(): raise SystemExit(f'Dossier introuvable : {D}')
    if '--remplacer' in a:
        infos = remplacer(D, opt('--ambiance'))
        print(f"Nouvelle musique : {AMBIANCES[infos['ambiance']]['nom']}, {infos['duree']} s, instruments : {', '.join(infos['instruments'])}"); return
    g = opt('--graine'); g = None if g in (None, 'auto') else int(g)
    fort = opt('--fort'); fort = float(fort) if fort else None
    infos = pour_video(D, opt('--ambiance'), fort, float(opt('--duree')) if opt('--duree') else None, g, '--meme' in a and '--nouvelle' not in a)
    print(f"Musique composée : {D / 'musique.mp3'} ({AMBIANCES[infos['ambiance']]['nom']}, {infos['duree']} s, "
          f"{infos['tempo']} à la minute, instruments : {', '.join(infos['instruments'])}, calculée en {infos.get('calcul_s')} s)")


if __name__ == '__main__':
    main()
