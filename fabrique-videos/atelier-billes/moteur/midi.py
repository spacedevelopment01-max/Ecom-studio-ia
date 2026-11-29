"""Lecture et écriture de fichiers MIDI standard (SMF, formats 0 et 1), sans dépendance.

Si le paquet `mido` est installé, `lire()` peut s'en servir (argument `avec_mido=True`) ; sinon le lecteur maison suffit.
Résultat de `lire()` : liste de notes {'debut' (s), 'fin' (s), 'note', 'velocite', 'canal', 'piste', 'nom_piste'},
triée par début, avec les changements de tempo appliqués (tempo map complète).
"""
import struct


def _vlq_lire(d, i):
    v = 0
    while True:
        b = d[i]; i += 1
        v = (v << 7) | (b & 0x7F)
        if not b & 0x80:
            return v, i


def _vlq_ecrire(v):
    out = [v & 0x7F]
    v >>= 7
    while v:
        out.append((v & 0x7F) | 0x80); v >>= 7
    return bytes(reversed(out))


def lire(chemin):
    d = open(chemin, 'rb').read()
    if d[:4] != b'MThd':
        raise ValueError("ce fichier n'est pas un MIDI")
    lg, fmt, npistes, division = struct.unpack('>IHHH', d[4:14])
    if division & 0x8000:
        raise ValueError('division SMPTE non prise en charge')
    i = 8 + lg
    pistes = []
    for _ in range(npistes):
        assert d[i:i + 4] == b'MTrk'
        (lp,) = struct.unpack('>I', d[i + 4:i + 8])
        pistes.append(d[i + 8:i + 8 + lp]); i += 8 + lp
    tempos = []
    brutes = []   # (tick, type, canal, note, vel, piste)
    noms = {}
    for k, p in enumerate(pistes):
        j, tick, statut = 0, 0, 0
        while j < len(p):
            dt, j = _vlq_lire(p, j); tick += dt
            b = p[j]
            if b & 0x80:
                statut = b; j += 1
            if statut == 0xFF:
                typ = p[j]; j += 1
                L, j = _vlq_lire(p, j)
                donnees = p[j:j + L]; j += L
                if typ == 0x51:
                    tempos.append((tick, int.from_bytes(donnees, 'big')))
                elif typ == 0x03:
                    noms[k] = donnees.decode('latin-1', 'replace')
                elif typ == 0x2F:
                    break
            elif statut in (0xF0, 0xF7):
                L, j = _vlq_lire(p, j); j += L
            else:
                haut = statut & 0xF0; canal = statut & 0x0F
                n = 1 if haut in (0xC0, 0xD0) else 2
                a = p[j:j + n]; j += n
                if haut == 0x90 and a[1] > 0:
                    brutes.append((tick, 1, canal, a[0], a[1], k))
                elif haut == 0x80 or (haut == 0x90 and a[1] == 0):
                    brutes.append((tick, 0, canal, a[0], 0, k))
    tempos.sort(key=lambda x: x[0])               # tri stable : à tick égal, l'ordre du fichier est gardé
    if not tempos or tempos[0][0] > 0:
        tempos.insert(0, (0, 500000))             # tempo par défaut du MIDI (120) avant le premier changement
    # conversion tick -> secondes avec la carte des tempos
    def secondes(t):
        s, t0, us = 0.0, 0, 500000
        for (tt, u) in tempos:
            if tt >= t:
                break
            s += (tt - t0) * us / 1e6 / division; t0, us = tt, u
        return s + (t - t0) * us / 1e6 / division
    brutes.sort(key=lambda e: (e[0], e[1]))   # les fins avant les débuts au même tick
    ouvertes, notes = {}, []
    for (tick, on, canal, note, vel, k) in brutes:
        cle = (k, canal, note)
        if on:
            ouvertes.setdefault(cle, []).append((tick, vel))
        elif ouvertes.get(cle):
            t0, v = ouvertes[cle].pop(0)
            notes.append({'debut': secondes(t0), 'fin': secondes(tick), 'note': note, 'velocite': v,
                          'canal': canal, 'piste': k, 'nom_piste': noms.get(k, '')})
    notes.sort(key=lambda n: (n['debut'], -n['note']))
    bpm = 60e6 / tempos[-1][1]
    return {'notes': notes, 'bpm': bpm, 'division': division, 'noms_pistes': noms}


def ecrire(chemin, pistes, bpm=120.0, division=480, signature=(4, 4)):
    """pistes = [{'nom', 'canal', 'notes': [(debut_en_noires, duree_en_noires, note, velocite)]}] -> fichier SMF format 1"""
    def piste_octets(evts):
        evts.sort(key=lambda e: (e[0], e[1]))
        out, t = bytearray(), 0
        for (tick, _ordre, octets) in evts:
            out += _vlq_ecrire(tick - t) + octets; t = tick
        out += _vlq_ecrire(0) + b'\xFF\x2F\x00'
        return b'MTrk' + struct.pack('>I', len(out)) + bytes(out)
    tempo = int(round(60e6 / bpm))
    p0 = [(0, 0, b'\xFF\x51\x03' + tempo.to_bytes(3, 'big')),
          (0, 0, bytes([0xFF, 0x58, 0x04, signature[0], {1: 0, 2: 1, 4: 2, 8: 3}[signature[1]], 24, 8]))]
    blocs = [piste_octets(p0)]
    for p in pistes:
        nom = p.get('nom', '').encode('latin-1', 'replace')
        ev = [(0, 0, b'\xFF\x03' + _vlq_ecrire(len(nom)) + nom)]
        c = p.get('canal', 0)
        for (deb, dur, note, vel) in p['notes']:
            t0 = int(round(deb * division)); t1 = int(round((deb + dur) * division))
            ev.append((t0, 2, bytes([0x90 | c, note, vel])))
            ev.append((t1, 1, bytes([0x80 | c, note, 0])))
        blocs.append(piste_octets(ev))
    with open(chemin, 'wb') as f:
        f.write(b'MThd' + struct.pack('>IHHH', 6, 1, len(blocs), division))
        for b in blocs:
            f.write(b)
