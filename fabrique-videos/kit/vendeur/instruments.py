#!/usr/bin/env python3
"""Fabrique la banque d'instruments de Clap (outil du vendeur, jamais lancé chez le client).

  python3 vendeur/instruments.py /usr/share/sounds/sf2/FluidR3_GM.sf2 moteur/instruments

Chaque instrument est joué note par note (une note toutes les 3 demi-tons, sans réverbération) par FluidSynth, avec la
banque de sons FluidR3_GM (Frank Wen, licence MIT), puis rangé dans un seul fichier <id>.ogg : la note k commence à
k × `case` secondes. index.json dit, pour chaque instrument, ses notes, la longueur de chaque case et s'il est tenu
(cordes, nappes : on boucle la fin du son) ou s'il s'éteint tout seul (piano, pizzicato…). outils/musique.py s'en sert
pour jouer les partitions qu'il compose, sur l'ordinateur du client, avec seulement numpy et FFmpeg.
"""
import json, os, subprocess, sys, tempfile
import mido

# id: (nom, programme, banque, note basse, note haute, tenu, durée jouée, relâche en s)
INSTRUMENTS = {
    'piano': ('Piano', 0, 0, 33, 96, False, 3.5, 0.25),
    'piano_electrique': ('Piano électrique', 4, 0, 40, 88, False, 3.0, 0.3),
    'celesta': ('Célesta', 8, 0, 60, 96, False, 2.5, 0.3),
    'glockenspiel': ('Glockenspiel', 9, 0, 72, 105, False, 2.0, 0.3),
    'boite_a_musique': ('Boîte à musique', 10, 0, 60, 96, False, 2.5, 0.3),
    'vibraphone': ('Vibraphone', 11, 0, 53, 89, False, 3.0, 0.3),
    'marimba': ('Marimba', 12, 0, 45, 96, False, 1.5, 0.15),
    'xylophone': ('Xylophone', 13, 0, 65, 108, False, 1.2, 0.1),
    'cloches': ('Cloches tubulaires', 14, 0, 60, 84, False, 4.0, 0.6),
    'accordeon': ('Accordéon', 21, 0, 53, 89, True, 3.0, 0.15),
    'guitare_nylon': ('Guitare classique', 24, 0, 40, 84, False, 2.5, 0.2),
    'guitare_folk': ('Guitare folk', 25, 0, 40, 84, False, 2.5, 0.2),
    'guitare_electrique': ('Guitare électrique claire', 27, 0, 40, 84, False, 2.5, 0.2),
    'basse_acoustique': ('Contrebasse jazz', 32, 0, 28, 60, False, 2.0, 0.12),
    'basse': ('Basse électrique', 33, 0, 28, 60, False, 2.0, 0.1),
    'basse_synthe': ('Basse synthétique', 38, 0, 28, 60, False, 1.5, 0.08),
    'violon': ('Violon', 40, 0, 55, 96, True, 3.0, 0.25),
    'violoncelle': ('Violoncelle', 42, 0, 36, 76, True, 3.0, 0.3),
    'contrebasse': ('Contrebasse', 43, 0, 28, 60, True, 3.0, 0.3),
    'tremolo': ('Cordes en trémolo', 44, 0, 40, 88, True, 3.0, 0.3),
    'pizzicato': ('Cordes pincées', 45, 0, 36, 88, False, 1.2, 0.1),
    'harpe': ('Harpe', 46, 0, 36, 96, False, 3.0, 0.3),
    'timbales': ('Timbales', 47, 0, 36, 60, False, 2.5, 0.4),
    'cordes': ('Cordes', 48, 0, 36, 96, True, 4.0, 0.4),
    'cordes_lentes': ('Cordes lentes', 49, 0, 36, 96, True, 4.0, 0.6),
    'choeur': ('Chœur', 52, 0, 48, 84, True, 4.0, 0.6),
    'trompette': ('Trompette', 56, 0, 54, 86, True, 2.5, 0.15),
    'trombone': ('Trombone', 57, 0, 40, 72, True, 2.5, 0.15),
    'cor': ('Cor', 60, 0, 41, 77, True, 3.0, 0.25),
    'cuivres': ('Cuivres', 61, 0, 40, 84, True, 3.0, 0.2),
    'hautbois': ('Hautbois', 68, 0, 58, 91, True, 2.5, 0.15),
    'clarinette': ('Clarinette', 71, 0, 50, 91, True, 2.5, 0.15),
    'flute': ('Flûte', 73, 0, 60, 96, True, 2.5, 0.15),
    'flute_de_pan': ('Flûte de pan', 75, 0, 60, 96, True, 2.5, 0.2),
    'sifflet': ('Sifflement', 78, 0, 60, 96, True, 2.0, 0.15),
    'ocarina': ('Ocarina', 79, 0, 60, 96, True, 2.0, 0.15),
    'synthe_carre': ('Synthé rétro', 80, 0, 48, 96, True, 2.0, 0.08),
    'synthe_scie': ('Synthé vif', 81, 0, 48, 96, True, 2.0, 0.08),
    'nappe_chaude': ('Nappe chaude', 89, 0, 36, 88, True, 5.0, 0.8),
    'nappe_voix': ('Nappe de voix', 91, 0, 36, 88, True, 5.0, 0.8),
    'nappe_halo': ('Nappe halo', 94, 0, 36, 88, True, 5.0, 0.9),
    'nappe_cristal': ('Nappe de cristal', 98, 0, 48, 96, False, 4.0, 0.8),
    'banjo': ('Banjo', 105, 0, 48, 84, False, 1.5, 0.1),
    'kalimba': ('Kalimba', 108, 0, 55, 96, False, 1.5, 0.15),
}
# les percussions : kits de FluidR3 (banque 128) et les sons pris dans chacun
KITS = {'standard': 0, 'piece': 8, 'puissant': 16, 'electronique': 24, 'tr808': 25, 'jazz': 32, 'balais': 40, 'orchestre': 48}
FRAPPES = {
    'grosse_caisse': 36, 'grosse_caisse_2': 35, 'caisse_claire': 38, 'cercle': 37, 'claquement': 39, 'caisse_claire_2': 40,
    'charleston': 42, 'charleston_pied': 44, 'charleston_ouvert': 46, 'cymbale': 49, 'ride': 51, 'chinoise': 52,
    'cloche_ride': 53, 'tambourin': 54, 'splash': 55, 'cloche_vache': 56, 'cymbale_2': 57, 'tom_grave': 41, 'tom_bas': 43,
    'tom_moyen': 45, 'tom_haut': 48, 'tom_aigu': 50, 'bongo_haut': 60, 'bongo_bas': 61, 'conga': 63, 'conga_bas': 64,
    'cabasa': 69, 'maracas': 70, 'bloc_haut': 76, 'bloc_bas': 77, 'triangle': 81, 'triangle_ferme': 80, 'grelots': 83,
}
KITS_SONS = {'standard': None, 'piece': None, 'puissant': ['grosse_caisse', 'caisse_claire', 'tom_grave', 'tom_bas', 'tom_moyen', 'tom_haut'],
             'electronique': ['grosse_caisse', 'caisse_claire', 'claquement', 'charleston', 'charleston_ouvert', 'tom_grave', 'tom_haut'],
             'tr808': ['grosse_caisse', 'caisse_claire', 'claquement', 'charleston', 'charleston_ouvert', 'cloche_vache', 'cymbale', 'tom_grave', 'tom_haut', 'maracas', 'cercle'],
             'jazz': ['grosse_caisse', 'caisse_claire', 'charleston', 'charleston_pied', 'ride', 'cloche_ride', 'cymbale'],
             'balais': ['grosse_caisse', 'caisse_claire', 'cercle', 'charleston', 'ride'],
             'orchestre': ['grosse_caisse', 'caisse_claire', 'cymbale', 'tom_grave', 'tom_bas', 'tom_moyen', 'triangle', 'grelots', 'tambourin']}
PAS = 3
R = 44100


def rendre(sf, mid, wav):
    subprocess.run(['fluidsynth', '-ni', '-R', '0', '-C', '0', '-g', '0.45', '-r', str(R), '-F', wav, sf, mid],
                   check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)


def ogg(wav, sortie):
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', wav, '-ac', '1', '-ar', str(R), '-c:a', 'libvorbis',
                    '-q:a', '4', sortie], check=True)


def fichier_midi(notes, case, joue, programme, banque, canal):
    mid = mido.MidiFile(ticks_per_beat=480); tr = mido.MidiTrack(); mid.tracks.append(tr)
    tr.append(mido.MetaMessage('set_tempo', tempo=500000))  # 120 : un temps = 0,5 s = 480 tics
    tps = lambda s: int(round(s * 960))
    tr.append(mido.Message('control_change', channel=canal, control=0, value=banque if banque < 128 else 0, time=0))
    if canal != 9: tr.append(mido.Message('program_change', channel=canal, program=programme, time=0))
    else: tr.append(mido.Message('program_change', channel=9, program=programme, time=0))
    tr.append(mido.Message('control_change', channel=canal, control=91, value=0, time=0))
    tr.append(mido.Message('control_change', channel=canal, control=93, value=0, time=0))
    t = 0
    for k, n in enumerate(notes):
        a = tps(k * case + 0.05); b = tps(k * case + 0.05 + joue)
        tr.append(mido.Message('note_on', channel=canal, note=n, velocity=100, time=a - t)); t = a
        tr.append(mido.Message('note_off', channel=canal, note=n, velocity=0, time=b - t)); t = b
    tr.append(mido.Message('control_change', channel=canal, control=7, value=100, time=tps(case)))
    return mid


def main():
    sf, out = sys.argv[1], sys.argv[2]; os.makedirs(out, exist_ok=True)
    index = {'licence': 'Sons tirés de FluidR3_GM (Frank Wen, licence MIT).', 'frequence': R, 'decalage': 0.05,
             'instruments': {}, 'percussions': {}}
    with tempfile.TemporaryDirectory() as tmp:
        for i, (nom, prog, banque, lo, hi, tenu, joue, rel) in INSTRUMENTS.items():
            notes = list(range(lo, hi + 1, PAS))
            if notes[-1] != hi: notes.append(hi)
            case = joue + 1.0
            m = fichier_midi(notes, case, joue, prog, banque, 0); mp = f'{tmp}/{i}.mid'; wv = f'{tmp}/{i}.wav'
            m.save(mp); rendre(sf, mp, wv); ogg(wv, f'{out}/{i}.ogg')
            index['instruments'][i] = {'nom': nom, 'notes': notes, 'case': case, 'joue': joue, 'tenu': tenu, 'relache': rel}
            print(i, len(notes), 'notes')
        for kit, prog in KITS.items():
            sons = KITS_SONS[kit] or list(FRAPPES)
            notes = [FRAPPES[s] for s in sons]
            case = 2.5
            m = fichier_midi(notes, case, 0.3, prog, 128, 9); mp = f'{tmp}/k-{kit}.mid'; wv = f'{tmp}/k-{kit}.wav'
            m.save(mp); rendre(sf, mp, wv); ogg(wv, f'{out}/kit-{kit}.ogg')
            index['percussions'][kit] = {'sons': sons, 'case': case}
            print('kit', kit, len(sons))
    with open(f'{out}/index.json', 'w', encoding='utf-8') as f: json.dump(index, f, ensure_ascii=False, indent=1)
    with open(f'{out}/LICENCE.txt', 'w', encoding='utf-8') as f:
        f.write("Les sons de ces instruments viennent de la banque FluidR3_GM, de Frank Wen, publiée sous licence MIT :\n"
                "« I hereby release Fluid under the MIT license ». Copyright (c) 2000-2002, 2008 Frank Wen, 2008 Toby Smithe.\n"
                "Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated\n"
                "documentation files, to deal in the Software without restriction, including without limitation the rights to use,\n"
                "copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, subject to the following\n"
                "condition: the above copyright notice and this permission notice shall be included in all copies or substantial\n"
                "portions of the Software. THE SOFTWARE IS PROVIDED \"AS IS\", WITHOUT WARRANTY OF ANY KIND.\n")


if __name__ == '__main__':
    main()
