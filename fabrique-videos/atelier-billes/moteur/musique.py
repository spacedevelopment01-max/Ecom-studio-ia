"""La timeline musicale déterministe : c'est elle la référence, pour le son comme pour le parcours.

`timeline(chemin_midi)` rend :
  - 'notes'   : toutes les notes {'t', 'note', 'freq', 'vel', 'duree', 'piste', 'contact'} (instant en secondes)
  - 'contacts': un contact par attaque de la mélodie {'i', 't', 'notes' (la note de mélodie d'abord, puis les notes des
                autres pistes attaquées au même instant : un accord = plusieurs notes au même contact), 'vel', 'duree'}
  - 'bpm', 'duree'
La piste de mélodie est celle qui s'appelle « melodie » (ou « melody »), sinon la plus fournie en notes aiguës.
Paramètres : transposition (demi-tons), octave, decalage (secondes ajoutées devant la première note), tempo (facteur).
"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import midi

TOLERANCE_ACCORD = 0.015   # deux attaques à moins de 15 ms = même contact


def freq(n):
    return 440.0 * 2 ** ((n - 69) / 12)


def timeline(chemin, transposition=0, octave=0, decalage=0.5, tempo=1.0, debut=0.0, fin=None):
    m = midi.lire(chemin)
    notes = m['notes']
    if not notes:
        raise ValueError('aucune note dans ce MIDI')
    pistes = {}
    for n in notes:
        pistes.setdefault(n['piste'], []).append(n)
    mel = None
    for k, nom in m['noms_pistes'].items():
        if nom.strip().lower() in ('melodie', 'mélodie', 'melody', 'lead'):
            mel = k
    if mel is None:
        mel = max(pistes, key=lambda k: len(pistes[k]) * (sum(x['note'] for x in pistes[k]) / len(pistes[k])))
    t0 = min(n['debut'] for n in notes)
    dec = transposition + 12 * octave
    sortie = []
    for n in notes:
        t = (n['debut'] - t0) / tempo
        if t < debut - 1e-9 or (fin is not None and t > fin):
            continue
        sortie.append({'t': t - debut + decalage, 'note': n['note'] + dec, 'freq': freq(n['note'] + dec),
                       'vel': n['velocite'] / 127, 'duree': (n['fin'] - n['debut']) / tempo,
                       'piste': n['piste'], 'melodie': n['piste'] == mel})
    sortie.sort(key=lambda x: (x['t'], not x['melodie'], -x['note']))
    contacts = []
    for n in sortie:
        if n['melodie']:
            if contacts and abs(contacts[-1]['t'] - n['t']) < TOLERANCE_ACCORD:
                contacts[-1]['notes'].append(n['note'])      # accord dans la mélodie elle-même
                n['contact'] = contacts[-1]['i']; continue
            contacts.append({'i': len(contacts), 't': n['t'], 'notes': [n['note']], 'vel': n['vel'], 'duree': n['duree']})
            n['contact'] = contacts[-1]['i']
    # les notes des autres pistes attaquées en même temps qu'un contact sont jouées par ce contact (accord)
    import bisect
    tc = [c['t'] for c in contacts]
    for n in sortie:
        if n['melodie']:
            continue
        k = bisect.bisect_left(tc, n['t'] - TOLERANCE_ACCORD)
        n['contact'] = None
        if k < len(tc) and abs(tc[k] - n['t']) < TOLERANCE_ACCORD:
            n['contact'] = k
            contacts[k]['notes'].append(n['note'])
    duree = max(n['t'] + n['duree'] for n in sortie)
    return {'notes': sortie, 'contacts': contacts, 'bpm': m['bpm'] * tempo, 'duree': duree, 'decalage': decalage}


if __name__ == '__main__':
    tl = timeline(sys.argv[1], fin=float(sys.argv[2]) if len(sys.argv) > 2 else None)
    for c in tl['contacts'][:30]:
        print(c['i'], round(c['t'], 3), c['notes'])
    print(len(tl['contacts']), 'contacts', round(tl['bpm'], 1), 'bpm')
