#!/usr/bin/env python3
"""La banque de bruitages en vrais enregistrements (outil du vendeur, décembre 2026 : « je veux des vrais sons pas des
truc des années 80 »). Pour chaque situation de vendeur/situations-source.py (« une porte qui claque »…) :

1. cherche sur Freesound les enregistrements sous licence CC0 (domaine public : utilisables partout, même dans des vidéos
   monétisées, sans citer l'auteur), les mieux notés d'abord ;
2. écoute chaque enregistrement avec les deux modèles d'écoute : LAION-CLAP note chaque moment (chaque attaque d'un son,
   ou chaque tranche de 12 s d'une ambiance) contre TOUTES les situations à la fois, plus quelques confusions connues (la
   poignée d'une porte, un verre posé qui ne casse pas, un tonnerre au loin, un porte-monnaie qu'on vide) : un moment
   n'est gardé que s'il ressemble plus à sa situation qu'aux autres ; PANNs doit y entendre l'une des étiquettes attendues
   (ATTENDU) et pas une voix ; seule exception, un moment que CLAP place nettement en tête de toutes les situations (PANNs
   entend mal certains bruits, comme une porte qui grince) ;
3. garde les meilleurs moments (au plus 5 par situation, 3 pour une ambiance, jamais deux du même enregistrement), coupés
   sur leur attaque, sans le silence de la fin, avec un fondu, au même niveau ressenti (gain), en mp3.

  python3 vendeur/banque_reelle.py --travail <dossier de travail> [--seulement porte-claque,verre-brise] [--refaire]
        -> écoute et garde les moments dans <travail>/choix/<situation>.json (reprend où il en était)
  python3 vendeur/banque_reelle.py --travail <dossier> --ecrire
        -> remplace la banque (moteur/public/bruitages/) : les fichiers, catalogue.json, situations.json, LICENCES.txt ;
           seuls restent les sons des jeux que les formats appellent par leur nom (clochette, bulle). Seuls les sons que le
           propriétaire a gardés à l'écoute (Atelier des sons) entrent dans la banque ; une situation qu'il n'a pas encore
           écoutée n'a pas de son (--tout : aussi ceux que les modèles ont choisis, pour un essai, jamais pour un client).

L'Atelier des sons (décembre 2026 : « comment on peut installer dans Clap un vrai truc pour que les sons soient de haut
niveau et surtout bien choisis ») : les deux modèles font le premier tri, l'oreille du propriétaire décide.
  python3 vendeur/banque_reelle.py --travail <dossier> --atelier <dossier de la page>
        -> pour chaque situation, un mp3 qui enchaîne ses sons (au même niveau ressenti) et sons.json (où commence chacun,
           sa forme d'onde, son auteur), lus par la page de l'atelier (vendeur/atelier-sons.html)
  python3 vendeur/banque_reelle.py --travail <dossier> --avis <avis.json>
        -> range ses choix ({situation: {garde: [clés], jete: [clés], autres}}) : un son gardé est mis de côté pour de bon
           (<travail>/gardes/), un enregistrement jeté ne revient jamais pour cette situation (<travail>/rejets.json) ; donne
           les situations où il veut d'autres sons (à relancer avec --seulement … --refaire : les enregistrements déjà
           entendus sont écartés)
"""
import concurrent.futures as CF, json, pathlib, re, shutil, subprocess, sys, time, urllib.parse
import numpy as np

KIT = pathlib.Path(__file__).resolve().parent.parent
B = KIT / 'moteur' / 'public' / 'bruitages'
exec((KIT / 'vendeur' / 'situations-source.py').read_text(encoding='utf-8'))   # -> S, ATTENDU
SR = 48000
UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)'
VOLUME = {'action': 0.35, 'discret': 0.2, 'fort': 0.45, 'ambiance': 0.15, 'jeu': 0.3}
GARDER = {'ambiance': 3}; GARDER_DEFAUT = 5
# la longueur au plus d'un son (il est ensuite raccourci à sa vraie fin) ; une ambiance dure 12 s
LONG = {'discret': 2.0, 'action': 2.6, 'fort': 4.5, 'jeu': 2.6}
LONG_SIT = {'tonnerre': 5.0, 'explosion': 4.5, 'reveil': 3.0, 'vieux-telephone': 3.5, 'sonnette': 2.6, 'chasse-eau': 4.5,
            'applaudir-peu': 3.0, 'arbre-tombe': 4.5, 'ecroulement': 4.5, 'accident-voiture': 4.0, 'cheval-galop': 4.0,
            'pas-bois': 3.0, 'pas-gravier': 3.0, 'pas-neige': 3.0, 'pas-course': 3.0, 'pas-talons': 3.0, 'clavier': 3.0,
            'machine-ecrire': 3.0, 'scie': 3.0, 'perceuse': 3.0, 'train-passe': 6.0, 'avion': 6.0, 'voiture-passe': 4.0,
            'helicoptere': 5.0, 'decollage': 6.0, 'sirene-police': 4.0, 'sirene-pompiers': 4.0, 'cloche-eglise': 4.0,
            'cloche-ecole': 3.5, 'gong': 4.0, 'roulement-tambour': 3.5, 'harpe': 3.0, 'victoire': 3.5, 'defaite': 3.5,
            'loup': 4.0, 'baleine': 6.0, 'volcan': 5.0, 'tremblement': 5.0, 'bateau-corne': 4.0, 'train-sifflet': 3.5,
            'moto': 3.5, 'camion': 4.0, 'voiture-moteur': 3.5, 'freinage': 3.0, 'bouilloire': 3.5, 'chat-ronronne': 3.0,
            'coeur-rapide': 3.0, 'moniteur-coeur': 3.0, 'ordinateur': 3.0, 'radio': 3.0, 'carillon': 3.0, 'tic-tac': 12}
# ce qu'on cherche sur Freesound, quand la phrase anglaise de la situation ne suffit pas
CHERCHE = {
    'notification': ['smartphone ringtone', 'mobile phone ringtone', 'cell phone ringing', 'phone notification'],   # « sonnerie de téléphone portable style iPhone » (jamais la vraie sonnerie d'Apple, protégée)
    'couteau': ['knife chopping board', 'knife cutting vegetables', 'chopping vegetables knife'],
    'porte-claque': ['door slam', 'door slamming shut'], 'verre-brise': ['glass shatter', 'glass smash break'],
    'vitre-brise': ['window smash', 'window glass break'], 'tonnerre': ['thunder crack close', 'thunderclap loud'],
    'pieces': ['coin drop floor', 'coins drop'], 'piece-roule': ['coin spin', 'coin rolling'], 'sac-pieces': ['coin bag jingle'],
    'cle-serrure': ['key lock turn', 'unlock door key'], 'chute-sol': ['body fall', 'body fall thud'], 'coup-poing': ['punch impact', 'punch'],
    'tir': ['gunshot', 'gun shot'], 'epee': ['sword clash', 'swords fight'], 'epee-degaine': ['sword unsheathe', 'sword draw'],
    'fleche': ['arrow whoosh impact', 'arrow shot'], 'passage': ['whoosh fast', 'swoosh'], 'passage-lourd': ['cinematic whoosh deep', 'whoosh heavy'],
    'pop': ['pop mouth', 'cork pop small'], 'ressort': ['boing spring', 'spring boing'], 'chute-comique': ['slide whistle down', 'slide whistle'],
    'glissade': ['slip slide', 'banana slip'], 'bonne-reponse': ['correct answer ding', 'correct chime'], 'mauvaise-reponse': ['wrong buzzer', 'buzzer wrong answer'],
    'victoire': ['victory fanfare', 'win fanfare'], 'defaite': ['game over trombone', 'sad trombone'], 'choc-peur': ['jump scare', 'horror hit'],
    'dinosaure': ['monster roar', 'creature roar'], 'bulle-message': ['message notification pop', 'bubble pop'],
    'ambiance-peur': ['horror drone', 'dark ambient drone'], 'tension': ['suspense riser', 'tension rising'],
    'teleportation': ['teleport', 'sci-fi teleport'], 'laser': ['laser shot', 'laser blast'], 'magie': ['magic sparkle', 'magic shimmer'],
    'sort': ['magic spell', 'spell cast'], 'fantome': ['ghost whoosh', 'ghostly'], 'scanner': ['scanner beep sci-fi', 'scan sweep'],
}
# ce avec quoi un moment se confond souvent : il doit ressembler plus à sa situation qu'à ces phrases-là
CONFUSIONS = {
    'couteau': ['a knife being sharpened', 'a knife scraping on a plate', 'cutlery clattering'],
    'porte-claque': ['a door handle turning', 'a door latch clicking', 'a key in a lock'],
    'verre-brise': ['a glass dropped on a table without breaking', 'a glass set down on a table', 'glasses clinking'],
    'vitre-brise': ['a glass dropped on a table without breaking'],
    'tonnerre': ['distant rolling thunder far away', 'rain falling'],
    'pieces': ['a purse full of coins being emptied', 'coins jingling in a pocket', 'keys jingling'],
    'assiette-casse': ['a plate set down on a table', 'dishes clattering'],
    'branche': ['footsteps on dry leaves'], 'bois-casse': ['a wooden knock'],
    'pas-course': ['footsteps walking slowly'],
}
VIDES = {'a', 'an', 'the', 'on', 'in', 'of', 'into', 'from', 'with', 'while', 'and', 'at', 'by', 'to', 'its', 'being', 'slowly', 'very',
         'big', 'small', 'old', 'single', 'few', 'loud', 'out', 'up', 'down', 'over', 'something', 'quiet'}
VOIX_OK = {'foule', 'stade', 'applaudissements', 'bataille', 'ville', 'chantier'}   # là, on entend forcément des gens
# les situations des vieux jeux vidéo (sons 8 bits) ne sont plus dans la banque : « pas des trucs des années 80 »
RETIREES = {'piece-jeu', 'saut-jeu', 'bonus'}
# les sons que les formats appellent par leur nom (moteur/src/formats/base.tsx) : gardés tels quels
GARDES = ['bruitages/clochette/clochette-s17.mp3', 'bruitages/clochette/clochette-s15.mp3', 'bruitages/clochette/clochette-s11.mp3',
          'bruitages/bulle/bulle-s11.mp3', 'bruitages/bulle/bulle-s19.mp3']


def get(url, tries=3):
    for k in range(tries):
        r = subprocess.run(['curl', '-s', '-L', '-m', '60', '-A', UA, url], capture_output=True)
        if r.returncode == 0 and r.stdout: return r.stdout
        time.sleep(2 * (k + 1))
    return b''


def chercher(q, ambiance):
    duree = '%5B12+TO+600%5D' if ambiance else '%5B0.2+TO+30%5D'
    u = ('https://freesound.org/search/?q=' + urllib.parse.quote_plus(q) + f'&f=duration:{duree}+license:%22Creative+Commons+0%22'
         + '&s=Rating+(highest+first)')
    h = get(u).decode('utf8', 'ignore')
    res = []
    for bloc in h.split('class="bw-player"')[1:]:
        g = lambda k: (re.search(rf'{k}="([^"]*)"', bloc) or [None, None])[1]
        if g('data-sound-id') and g('data-mp3'):
            res.append({'id': int(g('data-sound-id')), 'auteur': g('data-username'), 'mp3': g('data-mp3').replace('-lq.mp3', '-hq.mp3'),
                        'duree': float(g('data-duration') or 0)})
    return res


def lire(f):
    b = subprocess.run(['ffmpeg', '-v', 'error', '-i', str(f), '-ac', '1', '-ar', str(SR), '-t', '240', '-f', 'f32le', '-'], capture_output=True).stdout
    return np.frombuffer(b, np.float32).copy()


def attaques(x, n=6):
    """le début de chaque son dans l'enregistrement (une montée nette d'énergie), les plus forts d'abord"""
    h = int(0.01 * SR); m = len(x) // h
    if m < 10: return [0]
    e = 20 * np.log10(np.sqrt((x[:m * h].reshape(m, h) ** 2).mean(1)) + 1e-7)
    seuil = e.max() - 24; debuts, bas = [], True
    for i in range(1, m):
        if bas and e[i] > seuil and e[i] - e[max(0, i - 8):i].min() > 9:
            debuts.append(i); bas = False
        elif e[i] < seuil - 8: bas = True
    if not debuts: debuts = [int(np.argmax(e))]
    debuts.sort(key=lambda i: -e[i:i + 20].max())
    return [max(0, i * h - int(0.03 * SR)) for i in debuts[:n]]


def couper(x, d, long, ambiance):
    """le moment gardé : de l'attaque à sa vraie fin (sans le silence), au plus `long` secondes"""
    y = x[d:d + int(long * SR)].copy()
    if not ambiance and len(y) > SR // 4:
        h = int(0.01 * SR); m = len(y) // h
        e = 20 * np.log10(np.sqrt((y[:m * h].reshape(m, h) ** 2).mean(1)) + 1e-7)
        vivant = np.where(e > e.max() - 42)[0]
        fin = min(len(y), (int(vivant[-1]) + 6) * h) if len(vivant) else len(y)
        y = y[:max(int(0.15 * SR), fin)]
    return y


def niveau(y, ambiance):
    """le réglage de niveau (comme vendeur/trier_bruitages.py) : même volume ressenti pour tous, jamais plus de −1 dB"""
    h = int(0.05 * SR); m = max(1, len(y) // h)
    e = np.sqrt((y[:m * h].reshape(m, h) ** 2).mean(1)) + 1e-9 if len(y) >= h else np.array([np.sqrt((y ** 2).mean()) + 1e-9])
    db = 20 * np.log10(e); actif = db[db > db.max() - 20]
    moyen = 20 * np.log10(np.sqrt((10 ** (actif / 10)).mean())); crete = 20 * np.log10(np.abs(y).max() + 1e-9)
    g = 10 ** (((-26 if ambiance else -20) - moyen) / 20); g = min(g, 10 ** ((-1 - crete) / 20))
    return round(max(0.05, min(4.0, g)), 3)


# 3.18 (« ils doivent pas tous être au même niveau de son à l'écoute ») : la force ressentie commune de tous les sons de la banque.
# Ramené à elle, un son « action » à son volume de 0,35 passe environ 6 dB sous la voix (mesuré sur une vraie vidéo).
CIBLE = -16.0

def egal(y):
    """le facteur qui ramène ce son à la force ressentie commune (CIBLE) : outils/bruitages.py le multiplie au volume du type"""
    h = int(0.05 * SR); m = max(1, len(y) // h)
    e = np.sqrt((y[:m * h].reshape(m, h) ** 2).mean(1)) + 1e-9 if len(y) >= h else np.array([np.sqrt((y ** 2).mean()) + 1e-9])
    db = 20 * np.log10(e); actif = db[db > db.max() - 20]
    moyen = 20 * np.log10(np.sqrt((10 ** (actif / 10)).mean()))
    return round(float(max(0.25, min(4.0, 10 ** ((CIBLE - moyen) / 20)))), 3)

def egaliser():
    """mesure chaque son de la banque déjà écrite et range son facteur « egal » dans catalogue.json"""
    C = json.loads((B / 'catalogue.json').read_text(encoding='utf-8'))
    for x in C:
        f = B.parent / x['fichier']
        if f.exists(): x['egal'] = egal(lire(f))
    (B / 'catalogue.json').write_text(json.dumps(C, ensure_ascii=False, indent=1, default=float), encoding='utf-8')
    v = sorted(x['egal'] for x in C if 'egal' in x)
    print(f"{len(v)} sons mesurés ; facteur de {v[0]} à {v[-1]} (médiane {v[len(v) // 2]})")


class Oreilles:
    def __init__(self):
        import torch
        from transformers import ClapModel, ClapProcessor
        from panns_inference import AudioTagging, labels
        torch.set_num_threads(4)
        self.torch, self.LAB = torch, labels
        self.proc = ClapProcessor.from_pretrained('laion/clap-htsat-unfused'); self.m = ClapModel.from_pretrained('laion/clap-htsat-unfused').eval()
        self.at = AudioTagging(checkpoint_path='/root/panns_data/Cnn14_mAP=0.431.pth', device='cpu')
        self.T = self.textes([f'the sound of {x[2]}' for x in S])

    def textes(self, L):
        with self.torch.no_grad():
            t = self.m.get_text_features(**self.proc(text=L, return_tensors='pt', padding=True))
        return self.torch.nn.functional.normalize(t, dim=-1).numpy()

    def audio(self, ys):
        with self.torch.no_grad():
            a = self.m.get_audio_features(**self.proc(audios=[y / (np.abs(y).max() + 1e-9) * 0.9 for y in ys], sampling_rate=SR, return_tensors='pt'))
        return self.torch.nn.functional.normalize(a, dim=-1).numpy()

    def panns(self, y):
        y32 = np.interp(np.arange(0, len(y), SR / 32000), np.arange(len(y)), y).astype(np.float32)
        if len(y32) < 32000: y32 = np.pad(y32, (0, 32000 - len(y32)))   # PANNs veut au moins une seconde
        p, _ = self.at.inference(y32[None, :]); return p[0]


def cle(m):
    """l'identité d'un son proposé : l'enregistrement et le moment"""
    return f"{m['son']}@{m['debut']}"


def deja_entendus(travail, sid):
    """les enregistrements que le propriétaire a déjà jugés pour cette situation (gardés ou jetés) : jamais reproposés"""
    r = json.loads((travail / 'rejets.json').read_text(encoding='utf-8')) if (travail / 'rejets.json').exists() else {}
    return set(r.get(sid, [])) | {m['son'] for m in gardes(travail, sid)}


def gardes(travail, sid):
    f = travail / 'gardes' / f'{sid}.json'
    return json.loads(f.read_text(encoding='utf-8')) if f.exists() else []


def ecouter_situation(O, j, travail):
    sid, fr, en, typ = S[j]; amb = typ == 'ambiance'
    entendus = deja_entendus(travail, sid)
    long = LONG_SIT.get(sid, 12.0 if amb else LONG[typ])
    # d'abord les recherches choisies, puis la phrase de la situation, puis des recherches plus courtes (Freesound cherche des
    # mots-clés : « knocking on a wooden door » ne trouve rien, « knocking door » trouve)
    mots = [w for w in re.findall(r"[a-z-]+", en.lower()) if w not in VIDES]
    qs = list(dict.fromkeys((CHERCHE.get(sid) or []) + [' '.join(mots), ' '.join(mots[:1] + mots[-1:]), ' '.join(mots[-2:]), mots[0]]))
    cands, vus, faites = [], set(), []
    for q in qs:
        if len(cands) >= 14 or not q: break
        faites.append(q)
        for c in chercher(q, amb):
            if c['id'] not in vus and c['id'] not in entendus: vus.add(c['id']); cands.append(c)
        time.sleep(1.0)
    qs = faites
    cands = cands[:18]
    dos = travail / 'cand' / sid; dos.mkdir(parents=True, exist_ok=True)
    def dl(c):
        f = dos / f"{c['id']}.mp3"
        if not f.exists() or f.stat().st_size < 1000: f.write_bytes(get(c['mp3']))
        return f
    with CF.ThreadPoolExecutor(6) as ex: fichiers = list(ex.map(dl, cands))
    neg = O.textes(CONFUSIONS[sid]) if sid in CONFUSIONS else None
    att = ATTENDU.get(sid) or []
    idx_att = [O.LAB.index(l) for l in att if l in O.LAB]
    i_parole = [O.LAB.index(l) for l in ('Speech', 'Male speech, man speaking', 'Female speech, woman speaking', 'Conversation', 'Narration, monologue')]
    moments = []
    for c, f in zip(cands, fichiers):
        x = lire(f)
        if len(x) < int(0.15 * SR): continue
        debuts = [int(k * SR) for k in np.linspace(0, max(0, len(x) / SR - long), 4)] if amb else attaques(x)
        ys = [(d, couper(x, d, long, amb)) for d in dict.fromkeys(debuts)]
        ys = [(d, y) for d, y in ys if len(y) >= int((6 if amb else 0.12) * SR) and np.abs(y).max() > 1e-3]
        if not ys: continue
        A = O.audio([y for _, y in ys])
        for (d, y), a in zip(ys, A):
            sims = O.T @ a; cible = float(sims[j]); autres = np.delete(sims, j)
            rang = int((autres > cible).sum()) + 1
            pire_neg = float((neg @ a).max()) if neg is not None else -1.0
            p = O.panns(y); pa = float(max([p[i] for i in idx_att] or [0])); parole = float(max(p[i] for i in i_parole))
            moments.append({'son': c['id'], 'auteur': c['auteur'], 'url': f"https://freesound.org/people/{c['auteur']}/sounds/{c['id']}/",
                            'fichier': str(f), 'debut': round(d / SR, 3), 'duree': round(len(y) / SR, 3), 'clap': round(cible, 3),
                            'rang': rang, 'marge': round(cible - float(autres.max()), 3), 'confusion': round(pire_neg, 3),
                            'panns': round(pa, 3), 'parole': round(parole, 3)})
    def ok(m):
        return (m['rang'] <= 3 and m['clap'] >= 0.2 and m['clap'] > m['confusion'] + 0.02
                and (m['panns'] >= 0.1 or not att or (m['rang'] == 1 and m['marge'] >= 0.06 and m['clap'] >= 0.4)) and (m['parole'] < 0.25 or sid in VOIX_OK))
    bons = sorted([m for m in moments if ok(m)], key=lambda m: -(m['clap'] + 0.3 * m['panns'] + 0.5 * m['marge']))
    garde, pris, auteurs = [], set(), {}
    for m in bons:
        if m['son'] in pris or auteurs.get(m['auteur'], 0) >= 2: continue
        garde.append(m); pris.add(m['son']); auteurs[m['auteur']] = auteurs.get(m['auteur'], 0) + 1
        if len(garde) >= GARDER.get(typ, GARDER_DEFAUT): break
    r = {'id': sid, 'fr': fr, 'type': typ, 'cherche': qs, 'candidats': len(cands), 'moments': len(moments), 'garde': garde,
         'meilleurs_refuses': [m for m in sorted(moments, key=lambda m: -m['clap']) if not ok(m)][:3]}
    (travail / 'choix').mkdir(parents=True, exist_ok=True)
    (travail / 'choix' / f'{sid}.json').write_text(json.dumps(r, ensure_ascii=False, indent=1), encoding='utf-8')
    return r


def ecouter(travail, seulement, refaire):
    O = Oreilles()
    for j, s in enumerate(S):
        sid = s[0]
        if sid in RETIREES or (seulement and sid not in seulement): continue
        if (travail / 'choix' / f'{sid}.json').exists() and not refaire: continue
        t0 = time.time()
        try: r = ecouter_situation(O, j, travail)
        except Exception as x: print(f'{sid}: erreur {x}', flush=True); continue
        g = r['garde']
        print(f"{sid:18} {len(g)} gardés / {r['candidats']} enregistrements ({time.time() - t0:.0f} s) "
              + ' ; '.join(f"{m['son']}@{m['debut']}s {m['clap']:.2f}/{m['panns']:.2f}" for m in g[:3]), flush=True)
        if '--garder-candidats' not in sys.argv:
            for f in (travail / 'cand' / sid).glob('*.mp3'):
                if not any(m['fichier'] == str(f) for m in g): f.unlink()


def preparer(m, amb):
    """le son tel qu'il entre dans la banque : coupé, fondu, au plus fort sans saturer"""
    x = lire(m['fichier']); y = couper(x, int(m['debut'] * SR), m['duree'] + 0.001, True)
    fo = int((0.3 if amb else 0.06) * SR); fo = min(fo, len(y) // 3)
    y[-fo:] *= np.linspace(1, 0, fo)
    if amb: fi = int(0.3 * SR); y[:fi] *= np.linspace(0, 1, fi)
    return y / (np.abs(y).max() + 1e-9) * 0.89


def familles():
    """la famille de chaque situation (les titres « — la maison, les objets — » de situations-source.py)"""
    fam, cur = {}, ''
    for l in (KIT / 'vendeur' / 'situations-source.py').read_text(encoding='utf-8').splitlines():
        t = re.match(r"\s*#\s*—\s*(.+?)\s*—", l)
        if t: cur = t.group(1); continue
        t = re.match(r"\s*\['([a-z0-9-]+)'", l)
        if t: fam[t.group(1)] = cur
    return fam


def a_ecouter(travail, sid):
    """les sons d'une situation montrés dans l'atelier : ceux déjà gardés, puis ceux que les modèles proposent (sauf les
    enregistrements jetés)"""
    r = json.loads((travail / 'rejets.json').read_text(encoding='utf-8')) if (travail / 'rejets.json').exists() else {}
    jetes = set(r.get(sid, []))
    G = gardes(travail, sid); vus = {cle(m) for m in G}
    fj = travail / 'choix' / f'{sid}.json'
    P = json.loads(fj.read_text(encoding='utf-8'))['garde'] if fj.exists() else []
    return G + [m for m in P if cle(m) not in vus and m['son'] not in jetes]


def atelier(travail, sortie):
    """les sons de l'atelier : un mp3 par situation (ses sons à la suite, au même niveau ressenti, 0,6 s de silence entre
    deux) et sons.json ; une situation déjà faite et inchangée n'est pas refaite"""
    fam = familles(); (sortie / 'sons').mkdir(parents=True, exist_ok=True)
    ancien = {x['id']: x for x in json.loads((sortie / 'sons.json').read_text(encoding='utf-8'))} if (sortie / 'sons.json').exists() else {}
    L = []
    for sid, fr, en, typ in S:
        if sid in RETIREES: continue
        M = a_ecouter(travail, sid)
        if not M:   # écoutée par les modèles sans rien de sûr : l'atelier la montre vide (il peut demander d'autres sons)
            if (travail / 'choix' / f'{sid}.json').exists(): L.append({'id': sid, 'fr': fr, 'type': typ, 'famille': fam.get(sid, ''), 'sons': []})
            continue
        cles = [cle(m) for m in M]
        if sid in ancien and [x['cle'] for x in ancien[sid]['sons']] == cles and (sortie / 'sons' / f'{sid}.mp3').exists():
            L.append(ancien[sid]); continue
        amb = typ == 'ambiance'; morceaux, sons, t = [], [], 0.0
        for m in M:
            y = preparer(m, amb); y = y * niveau(y, amb)   # au niveau où il sonnera dans les vidéos
            y = np.clip(y, -0.95, 0.95)
            n = 48; h = max(1, len(y) // n); pics = np.abs(y[:h * n]).reshape(n, h).max(1); pics = pics / (pics.max() + 1e-9)
            sons.append({'cle': cle(m), 'debut': round(t, 3), 'duree': round(len(y) / SR, 3), 'auteur': m['auteur'], 'url': m['url'],
                         'forme': [round(float(v), 2) for v in pics]})
            morceaux += [y, np.zeros(int(0.6 * SR), np.float32)]; t += len(y) / SR + 0.6
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-ar', '44100',
                        '-c:a', 'libmp3lame', '-b:a', '80k', str(sortie / 'sons' / f'{sid}.mp3')],
                       input=np.concatenate(morceaux).astype(np.float32).tobytes(), check=True)
        L.append({'id': sid, 'fr': fr, 'type': typ, 'famille': fam.get(sid, ''), 'sons': sons})
        print(f'{sid:18} {len(sons)} sons', flush=True)
    (sortie / 'sons.json').write_text(json.dumps(L, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    print(f"{len(L)} situations, {sum(len(x['sons']) for x in L)} sons dans l'atelier")


def avis(travail, fichier):
    """range les choix du propriétaire faits dans l'atelier"""
    A = json.loads(pathlib.Path(fichier).read_text(encoding='utf-8'))
    rf = travail / 'rejets.json'
    R = json.loads(rf.read_text(encoding='utf-8')) if rf.exists() else {}
    (travail / 'gardes' / 'fichiers').mkdir(parents=True, exist_ok=True)
    autres, N = [], {}   # ses commentaires (« ce n'est pas une porte qui claque, c'est… ») : lus avant de chercher d'autres sons
    # un son gardé dont il dit « ça, c'est plutôt… » change de situation (RECLASSE, écrit d'après ses mots) ; None : jamais dans Clap
    rc = travail / 'reclasse.json'
    RC = json.loads(rc.read_text(encoding='utf-8')) if rc.exists() else {}
    for sid, a in A.items():
        M = {cle(m): m for m in a_ecouter(travail, sid)}
        G = [m for m in gardes(travail, sid) if cle(m) not in set(a.get('jete', []))]
        for k in a.get('garde', []):
            if k in M and all(cle(m) != k for m in G):
                m = dict(M[k]); f = travail / 'gardes' / 'fichiers' / f"{sid}-{m['son']}.mp3"
                if not f.exists(): shutil.copy(m['fichier'], f)
                m['fichier'] = str(f); G.append(m)
        for k in a.get('jete', []):
            son = int(k.split('@')[0])
            if son not in R.setdefault(sid, []): R[sid].append(son)
        for k, cible in RC.get(sid, {}).items():
            m = next((m for m in G if cle(m) == k), None)
            if m is None: continue
            G.remove(m)
            if m['son'] not in R.setdefault(sid, []): R[sid].append(m['son'])   # plus jamais proposé ici
            if cible:
                (travail / 'gardes').mkdir(exist_ok=True)
                H = gardes(travail, cible)
                if all(cle(x) != k for x in H):
                    H.append(dict(m, de=sid, note=a.get('notes', {}).get(k, '')))
                    (travail / 'gardes' / f'{cible}.json').write_text(json.dumps(H, ensure_ascii=False, indent=1), encoding='utf-8')
        (travail / 'gardes' / f'{sid}.json').write_text(json.dumps(G, ensure_ascii=False, indent=1), encoding='utf-8')
        if a.get('autres'): autres.append(sid)
        if a.get('notes') or a.get('note'): N[sid] = {'situation': a.get('note', ''), 'sons': a.get('notes', {})}
    (travail / 'commentaires.json').write_text(json.dumps(N, ensure_ascii=False, indent=1), encoding='utf-8')
    rf.write_text(json.dumps(R, ensure_ascii=False, indent=1), encoding='utf-8')
    print(f"{sum(len(gardes(travail, s[0])) for s in S)} sons gardés, {sum(len(v) for v in R.values())} enregistrements jetés")
    print('d\'autres sons pour : ' + (','.join(autres) or 'aucune'))
    for sid, n in N.items():
        print(f"{sid} : {n['situation']}" if n['situation'] else sid, *[f"  {k} : {t}" for k, t in n['sons'].items()], sep='\n')


def ecrire(travail):
    anciens = {x['fichier']: x for x in json.loads((B / 'catalogue.json').read_text(encoding='utf-8'))}
    neuf = B.parent / 'bruitages.neuf'
    if neuf.exists(): shutil.rmtree(neuf)
    neuf.mkdir()
    C = []
    for f in GARDES:
        (neuf / pathlib.Path(f).parent.name).mkdir(exist_ok=True); shutil.copy(B.parent / f, neuf.parent / f.replace('bruitages/', 'bruitages.neuf/'))
        x = dict(anciens[f]); x.pop('situations', None); C.append(x)
    sortie, licences = [], []
    for sid, fr, en, typ in S:
        if sid in RETIREES: continue
        g = a_ecouter(travail, sid) if '--tout' in sys.argv else gardes(travail, sid)   # seulement ce qu'il a gardé à l'écoute
        amb = typ == 'ambiance'; dossier = 'ambiance' if amb else sid; ids = []
        for k, m in enumerate(g, 1):
            y = preparer(m, amb)
            nid = f'{sid}-{k}'; rel = f'bruitages/{dossier}/{nid}.mp3'
            (neuf / dossier).mkdir(exist_ok=True)
            subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-ar', '44100',
                            '-c:a', 'libmp3lame', '-b:a', '112k', str(neuf / dossier / f'{nid}.mp3')], input=y.astype(np.float32).tobytes(), check=True)
            C.append({'id': nid, 'fichier': rel, 'categorie': dossier, 'description': fr, 'duree': round(len(y) / SR, 2),
                      'source': f"Freesound {m['son']} ({m['auteur']}, CC0)", 'url': m['url'], 'entendu': en, 'gain': niveau(y, amb), 'egal': egal(y),
                      'situations': [[sid, m['clap']]]})
            ids.append(nid); licences.append(f"{rel} : {m['url']} ({m['auteur']})")
        sortie.append({'id': sid, 'fr': fr, 'type': typ, 'volume': VOLUME[typ], **({'duree': 12} if amb else {}), 'sons': ids})
    (neuf / 'catalogue.json').write_text(json.dumps(C, ensure_ascii=False, indent=1, default=float), encoding='utf-8')
    (neuf / 'situations.json').write_text(json.dumps(sortie, ensure_ascii=False, indent=1, default=float), encoding='utf-8')
    (neuf / 'LICENCES.txt').write_text(
        "Les bruitages de Clap\n\nCe sont de vrais enregistrements, tous dans le domaine public (licence CC0 1.0 :\n"
        "https://creativecommons.org/publicdomain/zero/1.0/), pris sur Freesound.org (licence vérifiée par le filtre CC0 de la\n"
        f"recherche, le {time.strftime('%d/%m/%Y')}). Ils peuvent être utilisés librement, y compris dans des vidéos publiées et\n"
        "monétisées, sans citer leurs auteurs ; Clap les cite quand même ici, par respect.\n"
        "Les sons des jeux (clochette, bulle) viennent de l'ancienne banque, CC0 aussi (OpenGameArt.org).\n\n" + '\n'.join(licences) + '\n',
        encoding='utf-8')
    vieux = B.parent / 'bruitages.ancien'
    if vieux.exists(): shutil.rmtree(vieux)
    B.rename(vieux); neuf.rename(B); shutil.rmtree(vieux)
    vides = [s['id'] for s in sortie if not s['sons']]
    print(f"{sum(len(s['sons']) for s in sortie)} sons pour {len(sortie) - len(vides)} situations sur {len(sortie)} ; sans son : {', '.join(vides) or 'aucune'}")


def main():
    a = sys.argv[1:]
    if '--egaliser' in a: egaliser(); return
    if '--travail' not in a: print(__doc__); sys.exit(1)
    travail = pathlib.Path(a[a.index('--travail') + 1])
    if '--ecrire' in a: ecrire(travail); return
    if '--atelier' in a: atelier(travail, pathlib.Path(a[a.index('--atelier') + 1])); return
    if '--avis' in a: avis(travail, a[a.index('--avis') + 1]); return
    seul = set(a[a.index('--seulement') + 1].split(',')) if '--seulement' in a else None
    ecouter(travail, seul, '--refaire' in a)


if __name__ == '__main__': main()
