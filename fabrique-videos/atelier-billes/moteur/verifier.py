"""Contrôles d'un essai : synchronisation image/son, allumage (rien avant le contact), volume du son.

  python3 verifier.py DOSSIER_ESSAI [--duree 10] [--bpy CHEMIN] [--video video.mp4]
Écrit DOSSIER_ESSAI/synchro.txt.

1) Instant de chaque note : la timeline (plan.json -> notes_contacts).
2) Instant où le son attaque vraiment : détecté dans son.wav (montée d'énergie), indépendamment de la timeline.
3) Instant du contact physique : recalculé sur la trajectoire fine de la bille et la géométrie des objets
   (écart bille / surface minimal = contact ; pour une piste, passage au repère).
4) Image où l'élément s'allume : lue dans l'animation de la scène Blender construite (option --controle).
"""
import sys, os, json, math, re, argparse
import subprocess
import numpy as np
ICI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, ICI)
import instruments


def attaques(wav, temps, fen=0.06):
    x, sr = instruments.lire_wav(wav)
    m = x.sum(0)
    hp = np.diff(m, n=2, prepend=[m[0], m[0]])          # passe-haut : on garde le coup sec de l'attaque
    h = int(0.001 * sr)
    env = np.sqrt(np.convolve(hp ** 2, np.ones(h) / h, mode='same'))
    d = np.diff(env, prepend=env[0])
    res = []
    for t in temps:
        a, b = max(0, int((t - fen) * sr)), min(len(d), int((t + fen) * sr))
        k = a + int(np.argmax(d[a:b]))
        res.append(k / sr)
    return res


def affiner(T, g, k):
    """instant du contact = sommet du « V » de l'écart (intersection des deux droites de part et d'autre)"""
    if k < 2 or k > len(g) - 3:
        return float(T[k]), float(g[k])
    a1 = (g[k - 1] - g[k - 2]) / (T[k - 1] - T[k - 2]); b1 = g[k - 1] - a1 * T[k - 1]
    a2 = (g[k + 2] - g[k + 1]) / (T[k + 2] - T[k + 1]); b2 = g[k + 1] - a2 * T[k + 1]
    if abs(a1 - a2) < 1e-9:
        return float(T[k]), float(g[k])
    t = (b2 - b1) / (a1 - a2)
    if T[k - 1] <= t <= T[k + 1]:
        return float(t), float(a1 * t + b1)
    return float(T[k]), float(g[k])


def contact_physique(plan, c, T, P):
    """instant et écart minimal entre la bille et la surface de l'élément touché, autour de l'instant prévu"""
    r = plan['rayon']
    els = {e['id']: e for e in plan['elements']}
    el = els[c['element']]
    m = (T > c['t'] - 0.15) & (T < c['t'] + 0.15)
    Tw, Pw = T[m], P[m]
    if 'points' not in el:
        n = np.array([el['nx'], el['nz']]); cen = np.array([el['x'], el['z']])
        import parcours
        dims = el.get('dims') or parcours.UNIVERS[plan['univers']][el['type']]
        if el['type'] == 'capsule':
            gap = np.hypot(*(Pw - cen).T) - (dims['R'] + r)
        else:
            gap = (Pw - (cen + n * dims['e'] / 2)) @ n - r
        k = int(np.argmin(gap))
        return affiner(Tw, gap, k)
    # piste : passage au repère (point de la piste à l'abscisse du repère, décalé de la bille)
    pts = np.array(el['points']); S = np.array(el['abscisses'])
    s = c.get('s', 0.0)
    q = np.array([np.interp(s, S, pts[:, 0]), np.interp(s, S, pts[:, 1])])
    d = np.hypot(*(Pw - q).T)
    k = int(np.argmin(d))
    # passage au repère : la projection sur la direction de la piste change de signe
    k2 = min(len(S) - 1, int(np.searchsorted(S, s)) + 1); k1 = max(0, k2 - 2)
    tg = pts[k2] - pts[k1]; tg = tg / (np.hypot(*tg) or 1)
    f = (Pw - q) @ tg
    j = np.where((f[:-1] <= 0) & (f[1:] > 0))[0]
    if len(j):
        j = j[np.argmin(np.abs(j - k))]
        t = Tw[j] + (Tw[j + 1] - Tw[j]) * (-f[j]) / (f[j + 1] - f[j])
        return float(t), float(d[k])
    return float(Tw[k]), float(d[k])


def synchro(plan, wav, duree, allum):
    """contrôle de synchronisation (sans Blender) ; allum = liste {contact, entree_tube, premiere_image_allumee}
    lue dans la scène. Rend (ok, lignes) ; ok = tout contact à moins d'une image de sa note, son à l'heure,
    rien d'allumé avant son contact."""
    fps = plan['fps']
    tf = plan['trajectoire_fine']
    T = np.array(tf['t']); P = np.stack([tf['x'], tf['z']], 1)
    contacts = [c for c in plan['contacts'] if c['t'] <= duree]
    notes = {n['i']: n for n in plan['notes_contacts']}
    t_sons = attaques(wav, [notes[c['i']]['t'] for c in contacts])
    par_contact = {}
    for o in allum:
        if o['contact'] is not None:
            par_contact.setdefault(int(o['contact']), []).append(o)
    lignes = [f"Synchronisation — univers {plan['univers']}, graine {plan['graine']}, {fps} images/s, "
              f"{len(contacts)} contacts sur {duree:g} s", '',
              "Instants en secondes ; « img » = numéro d'image (instant x 30, arrondi) ; écart = (t_contact - t_note) en images.",
              "jeu = écart bille / surface au contact (mm, négatif = enfoncement) ; pour une piste : distance au repère.", '',
              'n°  note(s)        t_note    t_son     t_contact  img_note img_contact écart(img) écart_son(ms) jeu(mm) allumé_à  type']
    pires, pire_son, avant = 0.0, 0.0, 0
    for c, ts in zip(contacts, t_sons):
        tn = notes[c['i']]['t']
        tp, gap = contact_physique(plan, c, T, P)
        fn, fp = math.floor(tn * fps + 0.5), math.floor(tp * fps + 0.5)
        objs = par_contact.get(c['i'], [])
        f_all = min((o['premiere_image_allumee'] for o in objs if o['premiere_image_allumee'] is not None), default=None)
        if f_all is not None and f_all < fp and f_all < fn:
            avant += 1
        pires = max(pires, abs(tp - tn) * fps); pire_son = max(pire_son, abs(ts - tn) * 1000)
        nn = ','.join(str(x) for x in notes[c['i']]['notes'][:4])
        lignes.append(f"{c['i']:<3} {nn:<14} {tn:8.4f}  {ts:8.4f}  {tp:8.4f}   {fn:6d}   {fp:6d}     {(tp - tn) * fps:+6.3f}     "
                      f"{(ts - tn) * 1000:+7.1f}     {gap * 1000:6.1f}   {str(f_all):>6}    {c['type']}")
    tubes_ok = all(o['premiere_image_allumee'] is None or o['premiere_image_allumee'] >= round(o['entree_tube'] * fps)
                   for o in allum if o.get('entree_tube') is not None)
    x, _ = instruments.lire_wav(wav)
    L = instruments.lufs(x); tp_db = instruments.pic_reel(x)
    lignes += ['', f"Plus grand écart contact / note : {pires:.3f} image ({pires / fps * 1000:.1f} ms) (exigé : moins d'une image).",
               f"Plus grand écart attaque du son / note : {pire_son:.1f} ms (le son est joué depuis la timeline).",
               f"Éléments allumés avant leur contact : {avant} ; tubes allumés avant l'entrée de la bille : "
               f"{'aucun' if tubes_ok else 'OUI'}.",
               f"Son : {L:.2f} LUFS intégrés (cible -14), pic réel {tp_db:.2f} dBTP (aucune saturation si < 0)."]
    ok = pires < 1.0 and pire_son < 1000 / fps and avant == 0 and tubes_ok and tp_db < 0
    return ok, lignes


def principal():
    ap = argparse.ArgumentParser()
    ap.add_argument('dossier'); ap.add_argument('--duree', type=float, default=10.0)
    ap.add_argument('--bpy', default=os.path.join(ICI, '..', '..', 'blender-env', 'bin', 'python'))
    ap.add_argument('--video', default=None)
    a = ap.parse_args()
    D = a.dossier
    plan = json.load(open(os.path.join(D, 'plan.json')))
    fps = plan['fps']
    ctrl = os.path.join(D, 'controle-allumage.json')
    subprocess.run([a.bpy, os.path.join(ICI, 'scene_blender.py'), '--', '--plan', os.path.join(D, 'plan.json'),
                    '--controle', ctrl, '--images', str(int(a.duree * fps))], capture_output=True)
    allum = json.load(open(ctrl))
    ok, lignes = synchro(plan, os.path.join(D, 'son.wav'), a.duree, allum)
    if a.video and os.path.exists(a.video):
        r = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-i', a.video, '-af', 'ebur128=peak=true', '-f', 'null', '-'],
                           capture_output=True, text=True).stderr
        r = r[r.rfind('Summary'):]
        I = re.search(r'I:\s+(-?[\d.]+)', r); pk = re.search(r'Peak:\s+(-?[\d.]+)', r)
        lignes.append(f"Son de la vidéo MP4 (mesuré par ffmpeg) : {I.group(1) if I else '?'} LUFS, pic {pk.group(1) if pk else '?'} dBFS.")
    import regles
    mc = plan['musique'].get('midi_chemin')
    if mc and os.path.exists(mc):
        ok_r, lr = regles.verifier(plan, mc, a.duree)
        lignes += ['', 'Règles du propriétaire (vérification automatique) :'] + lr
    open(os.path.join(D, 'synchro.txt'), 'w').write('\n'.join(lignes) + '\n')
    print('\n'.join(lignes[-5:]))


if __name__ == '__main__':
    principal()
