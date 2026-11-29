"""Les deux aperçus de 10 s (univers choisi par morceau), en un seul lancement, entièrement dans Blender :
    blender -b --factory-startup -P moteur/lancer_apercus.py
Tout tourne avec le Python intégré à Blender (numpy compris) : rien à installer.

Pour chaque morceau : 1) la timeline lue dans le MIDI ; 2) le son (glockenspiel calculé, -14 LUFS) ; 3) le parcours ;
4) les VÉRIFICATIONS, AVANT tout rendu : règles du propriétaire (chaque note = un rebond, notes identiques au MIDI,
aucun tube sur une note) et synchronisation (contact à moins d'une image de sa note, rien d'allumé avant son contact) ;
au moindre échec, arrêt avec un message clair ; 5) les 300 images en aperçu (540 x 960) ; 6) la vidéo MP4 avec le son
(FFmpeg intégré à Blender). Tout ce qui sort va dans le dossier « rendus » à côté du dossier « moteur ».
Options (après « -- ») : --sans-rendu (calculs et vérifications seulement), --qualite final, --appareil cpu.
"""
import sys, os, json, time, traceback, shutil

def _ici():
    try:
        return os.path.dirname(os.path.abspath(__file__))
    except NameError:
        for k, a in enumerate(sys.argv):
            if a == '-P' and k + 1 < len(sys.argv):
                return os.path.dirname(os.path.abspath(sys.argv[k + 1]))
        return os.getcwd()

ICI = _ici()
RACINE = os.path.dirname(ICI)
sys.path.insert(0, ICI)
try:
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')
except Exception:
    pass

import musique, instruments, parcours, regles, verifier, univers
import numpy as np

GRAINE = 1
DUREE = 10.0
FPS = 30
# (fichier, titre, univers voulu) ; la règle de choix (parcours.choisir_univers) peut écarter l'univers 3 (tubes)
# pour un morceau sans assez de blancs : « Shape of You » n'en a aucun, il passe en univers 1.
MORCEAUX = [
    ('shape-of-you', 'Shape of You (Ed Sheeran, 2017)', 1),
    ('seven-nation-army', 'Seven Nation Army (The White Stripes)', 3),
]
RENDUS = os.path.join(RACINE, 'rendus')
ETAT = os.path.join(RENDUS, 'ETAT.txt')


def dire(*morceaux):
    print(*morceaux, flush=True)


def etat(texte):
    os.makedirs(RENDUS, exist_ok=True)
    with open(ETAT, 'w', encoding='utf-8') as f:
        f.write(texte + '\n')


def arreter(message):
    dire('ERREUR : ' + message)
    etat('ECHEC\n' + message)
    sys.exit(1)


def preparer(nom, titre, voulu, dossier):
    midi = os.path.join(RACINE, 'musiques', nom + '.mid')
    if not os.path.exists(midi):
        arreter(f'le fichier de musique est introuvable : {midi}')
    tl = musique.timeline(midi, decalage=0.5)
    UNIVERS_N, pourquoi = parcours.choisir_univers(tl['contacts'], voulu, DUREE)
    dire(f'ETAPE {titre} : {pourquoi}.')
    ins = univers.UNIVERS[UNIVERS_N]['instrument']
    oct_ins = instruments.INSTRUMENTS[ins]['octave']
    dire(f'ETAPE {titre} : calcul du parcours...')
    plan, pl = parcours.calculer(tl['contacts'], UNIVERS_N, GRAINE, fps=FPS)
    dire(f'ETAPE {titre} : calcul du son ({ins})...')
    notes = [dict(n, note=n['note'] + 12 * oct_ins) for n in tl['notes'] if n['t'] < DUREE]
    pan = {}
    for c in plan['contacts']:
        f = int(round(c['t'] * FPS))
        if f < len(plan['bille']['x']):
            pan[c['i']] = (c['x'] - plan['bille']['x'][f]) / 0.7
    y, L, tp = instruments.mixer(notes, DUREE, ins, panoramique=pan)
    n = int(DUREE * instruments.SR); y = y[:, :n].copy()
    q = int(0.25 * instruments.SR); y[:, -q:] *= np.linspace(1, 0, q)
    L = instruments.lufs(y); y = instruments.limiteur(y * 10 ** ((-14.0 - L) / 20)); L = instruments.lufs(y)
    tp = instruments.pic_reel(y)
    wav = os.path.join(dossier, 'son.wav')
    instruments.ecrire_wav(wav, y)
    plan['musique'] = {'midi': os.path.basename(midi), 'midi_chemin': midi, 'instrument': ins,
                       'decalage_hauteur': 12 * oct_ins, 'lufs': round(L, 2), 'pic_reel_dbtp': round(tp, 2),
                       'bpm': tl['bpm'], 'decalage': tl['decalage'],
                       'notes': [{'t': x['t'], 'note': x['note'], 'contact': x.get('contact'), 'melodie': x['melodie']}
                                 for x in notes]}
    with open(os.path.join(dossier, 'plan.json'), 'w') as f:
        json.dump(plan, f, default=parcours._json)
    return plan, midi, wav, UNIVERS_N


def principal():
    args = {}
    a = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    sans_rendu = '--sans-rendu' in a
    qual = 'final' if '--qualite' in a and a[a.index('--qualite') + 1] == 'final' else 'apercu'
    if '--appareil' in a:
        args['appareil'] = a[a.index('--appareil') + 1]
    os.makedirs(RENDUS, exist_ok=True)
    etat('EN COURS')
    import scene_blender as SB
    nb = int(DUREE * FPS)
    t_debut = time.time()
    plans = []
    # 1) tout calculer et tout vérifier AVANT le moindre rendu
    for nom, titre, voulu in MORCEAUX:
        dossier = os.path.join(RENDUS, nom)
        os.makedirs(dossier, exist_ok=True)
        plan, midi, wav, U = preparer(nom, titre, voulu, dossier)
        ok_r, lr = regles.verifier(plan, midi, DUREE)
        for l in lr:
            dire('REGLE ' + l)
        if not ok_r:
            arreter(f'« {titre} » : une règle de la musique n\'est pas respectée (voir ci-dessus). Rien n\'a été rendu.')
        sc, _ = SB.preparer_scene(plan, U, qual, nb + 2, {'appareil': 'cpu'})
        allum = SB.controle_allumage(nb + 2)
        ok_s, ls = verifier.synchro(plan, wav, DUREE, allum)
        texte = ls + ['', 'Règles du propriétaire (vérification automatique) :'] + lr
        with open(os.path.join(RENDUS, f'univers{U}-{nom}-synchro.txt'), 'w', encoding='utf-8') as f:
            f.write('\n'.join(texte) + '\n')
        for l in ls[-4:]:
            dire('REGLE ' + l)
        if not ok_s:
            arreter(f'« {titre} » : la synchronisation n\'est pas bonne (voir univers{U}-{nom}-synchro.txt). Rien n\'a été rendu.')
        nb_tubes = sum(1 for e in plan['elements'] if e['type'] == 'tube' and e['t_entree'] < DUREE)
        nb_notes = sum(1 for c in plan['notes_contacts'] if c['t'] <= DUREE)
        dire(f'ETAPE {titre} : vérifications réussies ({nb_notes} notes, toutes en rebond ; {nb_tubes} passages en tube).')
        plans.append((nom, titre, plan, wav, U))
    if sans_rendu:
        etat('OK (calculs et vérifications seulement)')
        dire('OK : calculs et vérifications terminés, aucun rendu demandé.')
        return
    # 2) les images, puis la vidéo avec le son
    for k, (nom, titre, plan, wav, U) in enumerate(plans):
        dossier_img = os.path.join(RENDUS, nom, 'images')
        os.makedirs(dossier_img, exist_ok=True)
        sc, appareil = SB.preparer_scene(plan, U, qual, nb + 2, args)
        dire(f'CALCUL sur {appareil}')
        dire(f'ETAPE {titre} : {nb} images à calculer ({k + 1}e morceau sur {len(plans)}).')
        temps = []
        for f in range(nb):
            chemin = os.path.join(dossier_img, f'image{f:05d}.png')
            if os.path.exists(chemin):
                continue
            sc.frame_set(f)
            sc.render.filepath = chemin
            t = time.time()
            SB.bpy.ops.render.render(write_still=True)
            temps.append(time.time() - t)
            moy = sum(temps[-10:]) / len(temps[-10:])
            reste = (nb - f - 1) * moy
            dire(f'IMAGE {f + 1}/{nb} de « {titre} » en {temps[-1]:.1f} s ; reste environ {reste / 60:.0f} min pour ce morceau')
        if temps:
            dire(f'TEMPS moyen : {sum(temps) / len(temps):.1f} s par image')
        video = os.path.join(RENDUS, f'univers{U}-{nom}.mp4')
        if os.path.exists(video):
            os.remove(video)
        dire(f'ETAPE {titre} : assemblage de la vidéo avec le son...')
        SB.assembler({'sortie': dossier_img, 'son': wav, 'video': video, 'fps': FPS})
        if not os.path.exists(video):
            arreter(f'la vidéo de « {titre} » n\'a pas pu être assemblée.')
        dire(f'VIDEO prête : {video}')
    etat('OK\n' + '\n'.join(os.path.join(RENDUS, f'univers{U}-{nom}.mp4') for nom, _, _, _, U in plans))
    dire(f'OK : terminé en {(time.time() - t_debut) / 60:.0f} min.')


if __name__ == '__main__':
    try:
        principal()
    except SystemExit:
        raise
    except Exception:
        traceback.print_exc()
        arreter('un problème imprévu est survenu (le détail est juste au-dessus).')
