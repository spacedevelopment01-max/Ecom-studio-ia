#!/usr/bin/env python3
"""Le juge du vrai début (3.20) : une fois la vidéo montée, un autre Claude, qui ne l'a pas fabriquée et ne connaît ni la
chaîne ni l'histoire, regarde les VRAIES images des 3 premières secondes et lit ce que la voix dit à chaque instant, comme un
spectateur pressé qui fait défiler. Il dit s'il se serait arrêté. Gratuit (l'abonnement Claude de l'utilisateur), une ou deux
minutes.

Pourquoi : le juge des accroches (outils/juge_accroches.py) note une DESCRIPTION de l'image 0 et la phrase écrite ; il a mis
9,5 à une accroche que le propriétaire a trouvée nulle. Les créateurs qui font des milliards de vues (Kallaway) répètent
qu'une vidéo passe de 500 à 500 000 vues quand l'image, la voix, le texte à l'écran et le son disent exactement la même chose
au même moment : cela ne se voit que sur la vidéo montée.

  python3 outils/juge_debut.py --compte <compte> --video <id>

Fabrique <dossier>/controle/debut.jpg (les images à 0 ; 0,5 ; 1 ; 1,5 ; 2 et 3 s, avec leur temps), le fait juger, recalcule
la note et écrit <dossier>/debut-jugement.json = {empreinte, tours, note, ressenti, criteres, defaut, a_changer, mieux}. Le
jugement ne vaut que pour la vidéo jugée (son empreinte) : un nouveau rendu demande un nouveau jugement (outils/verifier.py
le vérifie). Note 8 ou plus : le début arrête le pouce.
"""
import json, os, pathlib, sys, time
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import comptes, systeme
from systeme import lire_texte, ecrire_json, RACINE

for f in (sys.stdout, sys.stderr):
    try: f.reconfigure(encoding='utf-8')
    except Exception: pass

NOTE_MIN = 8
TOURS_MAX = 3            # au bout de 3 jugements, la vidéo continue : le reste est noté pour le contrôleur (comme l'épreuve de clarté)
TEMPS = (0.0, 0.5, 1.0, 1.5, 2.0, 3.0)
CRITERES = ('image 0', 'ensemble', 'vite', 'verrou', 'lisible')

def fichier_video(base, v, d):
    f = (v.get('video') or {}).get('fichier')
    return base / f if f else d / 'video.mp4'

def empreinte(V):
    """la vidéo jugée : sa taille et sa date ; un nouveau rendu change l'empreinte"""
    s = os.stat(V); return f'{s.st_size}-{int(s.st_mtime)}'

def planche(V, d):
    """controle/debut.jpg : les 6 images du début côte à côte (2 rangées de 3), le temps écrit sur chacune"""
    import subprocess
    from PIL import Image, ImageDraw, ImageFont
    C = d / 'controle'; C.mkdir(exist_ok=True)
    I = []
    for t in TEMPS:
        f = C / f'debut-{int(t * 10):02d}.png'
        subprocess.run([systeme.ffmpeg(), '-v', 'error', '-y', '-ss', f'{t:.2f}', '-i', str(V), '-frames:v', '1', '-vf', 'scale=360:-2', str(f)],
                       capture_output=True)
        if f.exists(): I.append((t, Image.open(f).convert('RGB')))
    if not I: return None
    w, h = I[0][1].size
    P = Image.new('RGB', (w * 3 + 40, (h + 50) * 2 + 10), (24, 24, 24)); D = ImageDraw.Draw(P)
    try: police = ImageFont.truetype(str(RACINE / 'moteur' / 'public' / 'polices' / 'Bricolage-800.ttf'), 30)
    except Exception: police = ImageFont.load_default()
    for k, (t, im) in enumerate(I):
        x, y = 10 + (k % 3) * (w + 10), 10 + (k // 3) * (h + 50)
        P.paste(im.resize((w, h)), (x, y + 40))
        D.text((x, y), f'{t:.1f} s'.replace('.', ','), fill=(255, 220, 80), font=police)
    out = C / 'debut.jpg'; P.save(out, quality=88)
    for t in TEMPS:
        try: (C / f'debut-{int(t * 10):02d}.png').unlink()
        except FileNotFoundError: pass
    return out

def mots_du_debut(d, jusqua=5.0):
    """« 0,1 s : mot » pour chaque mot dit dans les 5 premières secondes (minutage.json, sinon mots.json)"""
    L = []
    for nom in ('minutage.json', 'mots.json'):
        f = d / nom
        if not f.exists(): continue
        try: j = json.loads(lire_texte(f))
        except Exception: continue
        M = j.get('mots') if isinstance(j, dict) else j
        for m in M or []:
            if not isinstance(m, dict) or not str(m.get('w', '')).strip(): continue
            s = float(m.get('s') or 0)
            if s > jusqua: break
            L.append(f"{s:.1f} s : {str(m['w']).strip()}".replace('.', ',', 1))
        if L: break
    return L

def consigne(compte, vid, d, mots, ecran, sans_voix):
    dv = f'donnees/comptes/{compte}/videos/{vid}'
    voix = ('Ce que la voix dit, mot par mot, avec le moment où chaque mot commence :\n' + '\n'.join(mots)) if mots else \
           ('Cette vidéo n’a pas de voix : tout passe par l’image et le texte à l’écran.' if sans_voix else 'La voix n’a pas pu être lue.')
    return f"""Tu es un SPECTATEUR PRESSÉ qui fait défiler des vidéos courtes sur son téléphone. Tu ne connais ni cette chaîne, ni cette histoire, ni comment la vidéo a été fabriquée, et tu ne cherches rien. Tu ne lis aucun autre fichier que ceux cités ici, et tu ne modifies rien d'autre que ton rapport.
Regarde l'image {dv}/controle/debut.jpg : ce sont les vraies images du début de la vidéo, à 0 ; 0,5 ; 1 ; 1,5 ; 2 et 3 secondes (le temps est écrit en jaune au-dessus de chacune).
{voix}
{('Le texte écrit à l’écran voulu par le monteur : « ' + ecran + ' » (vérifie sur les images qu’il est bien là, lisible).') if ecran else ''}
Mets-toi à la place de quelqu'un qui voit passer cette vidéo au milieu de cent autres. Écris d'abord ce que tu as RESSENTI à la première seconde (« ressenti », quelques mots), puis « arret » = 1 si tu te serais vraiment arrêté de faire défiler, 0 sinon (tu as seulement compris une information, rien ne t'a piqué, ou tu ne comprends pas de quoi ça parle).
Puis note 5 critères, chacun 0, 0,5 ou 1 :
1. « image 0 » : à 0 s, le sujet est déjà là, fort, et se comprend sans le son, comme une miniature (jamais un fond vide, un titre, un logo, un fondu, un élément qui arrive depuis rien) ;
2. « ensemble » : l'image, le texte à l'écran et la voix disent la même chose au même moment ; ce qu'on entend se voit (jamais une image qui parle d'autre chose que la voix) ;
3. « vite » : avant 2 s, tu sais de quoi ça parle et ce qu'on te promet ; aucune mise en place, aucune présentation, aucun contexte (date, lieu) avant l'étonnant ;
4. « verrou » : entre 2 et 5 s, quelque chose te donne une deuxième raison de rester (un détail qui contredit, l'enjeu qui monte, la promesse précise), sans te donner la réponse ;
5. « lisible » : tout texte à l'écran se lit d'un coup d'œil (grand, contrasté, rien de coupé, rien de caché par les sous-titres) et ne cache pas le sujet.
Écris ton rapport, et seulement lui, dans {dv}/debut-jugement-brut.json :
{{"ressenti": "…", "arret": 1, "criteres": [1, 1, 0.5, 1, 1], "defaut": "ce qui t'aurait fait partir, en une phrase simple (vide s'il n'y a rien)", "a_changer": "image 0" | "texte à l'écran" | "voix" | "le moment" | "rien", "mieux": "une piste concrète, jamais une phrase toute faite"}}
Puis arrête-toi."""

def juger_par_clap(compte, vid, texte):
    import urllib.error, urllib.request
    jeton, port = os.environ.get('CLAP_JETON', ''), os.environ.get('CLAP_PORT', '4317')
    corps = json.dumps({'compte': compte, 'video': vid, 'consigne': texte}).encode('utf-8')
    req = urllib.request.Request(f'http://127.0.0.1:{port}/api/juge-debut', data=corps, method='POST',
                                 headers={'x-clap-jeton': jeton, 'content-type': 'application/json'})
    try:
        with urllib.request.urlopen(req, timeout=3600) as r: j = json.loads(r.read().decode('utf-8') or '{}')
    except urllib.error.HTTPError as e:
        try: j = json.loads(e.read().decode('utf-8'))
        except Exception: j = {'erreur': f'erreur {e.code}'}
    except Exception as e: return f'le serveur de Clap ne répond pas ({e})'
    return j.get('erreur')

def juger_a_la_main(texte):
    """Copie personnelle du vendeur, sans serveur : le juge est lancé directement, sans recherche web."""
    import shutil, subprocess
    c = shutil.which('claude') or shutil.which('claude.cmd')
    if not c: return 'Claude introuvable pour juger'
    r = subprocess.run([c, '-p', '--permission-mode', 'acceptEdits', '--disallowedTools', 'WebSearch,WebFetch'], input=texte, text=True,
                       encoding='utf-8', cwd=str(RACINE), capture_output=True, timeout=3600)
    return None if r.returncode == 0 else (r.stderr or r.stdout or 'le juge s’est arrêté')[-300:]

def compter(criteres, arret):
    """la note sur 10, recalculée ici : 2 points par critère ; 0 si le spectateur ne se serait pas arrêté"""
    try: c = [min(1.0, max(0.0, float(x))) for x in criteres][:5]
    except Exception: return 0.0
    if len(c) < 5: return 0.0
    try:
        if float(arret) < 1: return 0.0
    except Exception: return 0.0
    return round(2 * sum(c), 1)

def jugement(d, V):
    """(jugement, None) si le début de cette vidéo-là a été jugé, sinon (None, la raison)"""
    f = d / 'debut-jugement.json'
    if not f.exists(): return None, 'le vrai début n’a pas été jugé : lance outils/juge_debut.py une fois la vidéo rendue'
    try: j = json.loads(lire_texte(f))
    except Exception: return None, 'debut-jugement.json illisible : refais juger le début (outils/juge_debut.py)'
    if j.get('empreinte') != empreinte(V): return None, 'la vidéo a été refaite depuis le jugement du début : refais-le juger (outils/juge_debut.py)'
    return j, None

def main():
    a = sys.argv[1:]
    if '--compte' not in a or '--video' not in a: print(__doc__); sys.exit(1)
    compte, vid = a[a.index('--compte') + 1], a[a.index('--video') + 1]
    base = comptes.dossier(compte); e = json.loads(lire_texte(base / 'etat.json'))
    v = (e.get('videos') or {}).get(vid)
    if v is None: sys.exit(f'La vidéo « {vid} » n’existe pas dans la chaîne « {compte} ».')
    d = base / 'videos' / vid; V = fichier_video(base, v, d)
    if not V.exists(): sys.exit('La vidéo n’est pas encore rendue : fais d’abord le rendu final, puis fais juger son début.')
    if not planche(V, d): sys.exit('⚠️ Je n’ai pas pu prendre les images du début (outils/moteur.py --reparer, puis recommence).')
    A = v.get('accroches') or []; i = v.get('accroche_choisie')
    ecran = str((A[i] if isinstance(i, int) and 0 <= i < len(A) and isinstance(A[i], dict) else {}).get('ecran') or '')
    sans_voix = bool(v.get('sans_voix')) or (v.get('style') in ('echappe', 'course', 'illusion', 'decoupe', 'pixels'))
    ancien = {}
    try: ancien = json.loads(lire_texte(d / 'debut-jugement.json'))
    except Exception: pass
    brut = d / 'debut-jugement-brut.json'
    try: brut.unlink()
    except FileNotFoundError: pass
    texte, debut = consigne(compte, vid, d, mots_du_debut(d), ecran, sans_voix), time.time()
    print('Un spectateur neuf regarde le vrai début de la vidéo…', flush=True)
    err = juger_par_clap(compte, vid, texte) if os.environ.get('CLAP_JETON') else juger_a_la_main(texte)
    try: j = json.loads(lire_texte(brut)) if brut.exists() and brut.stat().st_mtime >= debut - 1 else None
    except Exception: j = None
    if not isinstance(j, dict) or not isinstance(j.get('criteres'), list):
        sys.exit(f'⚠️ Le juge n’a pas rendu son rapport{" (" + err + ")" if err else ""}. Relance-le une fois ; s’il échoue encore, dis-le dans le mot de fin.')
    try: brut.unlink()
    except FileNotFoundError: pass
    tours = (int(ancien.get('tours') or 0) if isinstance(ancien, dict) else 0) + 1
    sortie = {'empreinte': empreinte(V), 'date': time.strftime('%Y-%m-%d %H:%M'), 'tours': tours,
              'note': compter(j.get('criteres') or [], j.get('arret', 0)), 'arret': j.get('arret', 0), 'ressenti': str(j.get('ressenti') or ''),
              'criteres': dict(zip(CRITERES, j.get('criteres') or [])), 'defaut': str(j.get('defaut') or ''),
              'a_changer': str(j.get('a_changer') or ''), 'mieux': str(j.get('mieux') or '')}
    ecrire_json(d / 'debut-jugement.json', sortie, ensure_ascii=False, indent=1)
    print(f"  {sortie['note']}/10 — ressenti : {sortie['ressenti']}")
    if sortie['note'] >= NOTE_MIN: print('✅ Le début arrête le pouce.')
    else:
        print(f"⚠️ Le début n’arrête pas le pouce ({sortie['note']}/10) : {sortie['defaut']} À changer : {sortie['a_changer']}. {sortie['mieux']}")
        print('   Change ce qui ne coûte rien (l’image 0, le texte à l’écran, le moment où chaque chose arrive), refais le rendu et refais juger.'
              + (f' ({tours} jugements : au prochain, la vidéo continue et la remarque va au contrôleur.)' if tours >= TOURS_MAX - 1 else ''))

if __name__ == '__main__': main()
