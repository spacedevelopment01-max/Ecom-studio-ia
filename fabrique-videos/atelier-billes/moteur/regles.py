"""Les trois règles du propriétaire, vérifiées automatiquement (le rendu est refusé si l'une échoue) :
 (a) les notes jouées sont exactement celles du MIDI : même nombre, mêmes instants (écart nul, au seul décalage de
     départ près, constant et déclaré), mêmes hauteurs ;
 (b) chaque note de la mélodie a un contact : un REBOND sur un élément frappé (touche, plaque, capsule) ;
 (c) aucun passage (tube, rail, plateforme) ne recouvre l'instant d'une note.
Usage : python3 regles.py DOSSIER_ESSAI MIDI [--duree 10]"""
import sys, os, json, argparse
ICI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, ICI)
import midi

FRAPPES = ('touche', 'plaque', 'capsule')


def verifier(plan, chemin_midi, duree=None):
    lignes, ok = [], True
    mu = plan['musique']
    dec = mu['decalage']; dec_h = mu.get('decalage_hauteur', 0)
    m = midi.lire(chemin_midi)
    t0 = min(n['debut'] for n in m['notes'])
    att = sorted((round(n['debut'] - t0 + dec, 9), n['note'] + dec_h) for n in m['notes']
                 if duree is None or n['debut'] - t0 + dec < duree)
    jou = sorted((round(n['t'], 9), n['note']) for n in mu['notes'] if duree is None or n['t'] < duree)
    ecart = max((abs(a[0] - b[0]) for a, b in zip(att, jou)), default=0.0)
    a_ok = len(att) == len(jou) and all(a == b for a, b in zip(att, jou))
    lignes.append(f"(a) notes jouées = notes du MIDI : {'OUI' if a_ok else 'NON'} — {len(jou)} jouées, {len(att)} dans le MIDI"
                  f" sur la durée, plus grand écart d'instant {ecart * 1000:.6f} ms (décalage de départ constant {dec:g} s,"
                  f" transposition d'instrument {dec_h:+d} demi-tons)")
    ok &= a_ok
    # mélodie complète du MIDI contre les contacts du plan
    pistes_mel = [k for k, nom in m['noms_pistes'].items() if nom.strip().lower() in ('melodie', 'mélodie', 'melody', 'lead')]
    if pistes_mel:
        mel = sorted({round(n['debut'] - t0 + dec, 9) for n in m['notes'] if n['piste'] in pistes_mel})
        nc = sorted(round(c['t'], 9) for c in plan['notes_contacts'])
        mel_ok = mel == nc
        lignes.append(f"    attaques de la mélodie du MIDI = contacts du parcours : {'OUI' if mel_ok else 'NON'} ({len(mel)} / {len(nc)})")
        ok &= mel_ok
    # (b) chaque note de la mélodie = un rebond sur un élément frappé
    els = {e['id']: e for e in plan['elements']}
    par_note = {}
    for c in plan['contacts']:
        par_note.setdefault(c['i'], []).append(c)
    manque, mauvais = [], []
    for nc in plan['notes_contacts']:
        cs = par_note.get(nc['i'], [])
        if not cs:
            manque.append(nc['i']); continue
        for c in cs:
            if c['type'] != 'rebond' or els[c['element']]['type'] not in FRAPPES:
                mauvais.append(nc['i'])
    b_ok = not manque and not mauvais
    lignes.append(f"(b) chaque note = un rebond sur une touche / plaque / capsule : {'OUI' if b_ok else 'NON'} — "
                  f"{len(plan['notes_contacts'])} notes, {len(plan['notes_contacts']) - len(set(manque + mauvais))} rebonds frappés"
                  + (f", sans contact : {manque}" if manque else '') + (f", contact non frappé : {sorted(set(mauvais))}" if mauvais else ''))
    ok &= b_ok
    # (c) aucun passage ne recouvre une note
    instants = sorted({round(n['t'], 9) for n in mu['notes']} | {round(c['t'], 9) for c in plan['notes_contacts']})
    passages = [e for e in plan['elements'] if 'points' in e]
    conflits = []
    for e in passages:
        for t in instants:
            if e['t_entree'] - 1e-9 <= t <= e['t_sortie'] + 1e-9:
                conflits.append((e['id'], t))
    c_ok = not conflits
    marge = min((min(abs(t - e['t_entree']) for t in instants) for e in passages), default=None)
    marge2 = min((min(abs(t - e['t_sortie']) for t in instants) for e in passages), default=None)
    lignes.append(f"(c) aucun passage ne recouvre une note : {'OUI' if c_ok else 'NON'} — {len(passages)} passage(s)"
                  + (f", entrée au plus près {marge:.3f} s après une note, sortie au plus près {marge2:.3f} s avant la suivante"
                     if passages else '') + (f", conflits : {conflits[:5]}" if conflits else ''))
    ok &= c_ok
    lignes.append('RÈGLES : ' + ('toutes respectées' if ok else 'ÉCHEC — rendu refusé'))
    return ok, lignes


if __name__ == '__main__':
    ap = argparse.ArgumentParser(); ap.add_argument('dossier'); ap.add_argument('midi'); ap.add_argument('--duree', type=float)
    a = ap.parse_args()
    ok, l = verifier(json.load(open(os.path.join(a.dossier, 'plan.json'))), a.midi, a.duree)
    print('\n'.join(l)); sys.exit(0 if ok else 1)
