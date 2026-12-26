"""le nom et les mots français de chaque objet 3D livré avec Clap : python3 objets_fr.py <emojibase/fr/data.json> <cldr annotations.json>
(Emojibase, licence MIT ; Unicode CLDR, licence Unicode : libres)  →  objets-fr.json : code → {e, nom, mots, famille, parle}"""
import json, pathlib, re, sys
ICI = pathlib.Path(__file__).resolve().parent; EMO = ICI.parent / 'kit' / 'moteur' / 'public' / 'objets' / 'emo'
G = json.load(open(ICI / 'familles-emo.json')) if (ICI / 'familles-emo.json').exists() else {}
SOUS = {int(k): v for k, v in json.load(open(pathlib.Path(sys.argv[1]).parent.parent / 'meta' / 'groups.json'))['subgroups'].items()}; FAM = {0: 'visage', 1: 'personne', 3: 'nature', 4: 'nourriture', 5: 'lieu', 6: 'loisir', 7: 'objet', 8: 'signe', 9: 'drapeau'}
A = json.load(open(sys.argv[2]))['annotations']['annotations']; D = json.load(open(sys.argv[1])); L = {}
code = lambda e: '-'.join('%04x' % ord(c) for c in e if ord(c) != 0xfe0f and not 0x1f3fb <= ord(c) <= 0x1f3ff)
# ceux qui ont déjà des yeux, ou qui ne sont pas un objet : jamais un deuxième visage dessus
NON = set('🌚🌝🌛🌜🌞⛄☃🎃🧸🪆🎎🎭🗿🗽🪅🎠📎🖼🪪🎴🃏🀄🀀🦀🦞🦐🦑🐚🕴🤺🏇⛷🏂🏌🏄🚣🏊⛹🏋🚴🚵🤸🤼🤽🤾🤹🧘🛀🛌🗣👤👥🫂👣🌁🌃🌄🌅🌆🌇🌉🌌🏙🎆🎇🎑🏞🌠🌐🗺🗾🎏🚸🎐🔣🔤🔠🔡🔢🫆🧬⚕♨🌀🌫🌬🌪☄✨🎵🎶〰💮🏜🛣🛤🚏🪂👙📿💹🩻🛗🧿🪬')
# jamais non plus un lieu de culte ni un objet de deuil : par respect
NON |= set('🕌🛕🕍🕋⛩⛪💒⚰🪦⚱')
# ni ceux qui sont trop fins ou trop plats : le visage flotterait à côté (regardés un par un)
NON |= set('🦯🩼🥢🌾🥿🥍🏸🪢⚖🏹🩺🔗📯🏗👡🪡🥅🪄🏎🎊🥂🗜')
# des organes, l'eau, le feu, les montres : pas des « objets » au sens strict, mais de très bons personnages
OUI = set('🧠🫀🫁🦷🦴❤💧🔥❄⚡🌊⌚⏰⏱⏲🕰⌛⏳')
for d in D:
    c = code(d['emoji'])
    if not (EMO / f'{c}.webp').exists() or c in L: continue
    a = A.get(d['emoji']) or A.get(d['emoji'].replace('\ufe0f', '')) or {}; nom = (a.get('tts') or [d['label']])[0]; mots = []
    for m in [d['label'], *a.get('default', []), *(d.get('tags') or [])]:
        if m.lower() != nom.lower() and m.lower() not in mots: mots.append(m.lower())
    s = SOUS.get(d.get('subgroup'), ''); g = d.get('group'); seul = d['emoji'].replace('\ufe0f', ''); parle = seul in OUI or ((g in (4, 5, 6, 7) or s.startswith('plant')) and seul not in NON and s not in ('time', 'arrow') and not s.startswith('person'))
    L[c] = {'e': d['emoji'], 'nom': nom, 'mots': mots, 'famille': 'plante' if s.startswith('plant') else FAM.get(g, 'signe'), 'sous': s, 'parle': parle}
(ICI / 'objets-fr.json').write_text(json.dumps(L, ensure_ascii=False, separators=(',', ':'))); T = {f.stem for f in EMO.glob('*.webp')}; print(len(L), 'nommés ;', sum(1 for v in L.values() if v['parle']), 'peuvent parler ; sans nom :', len(T - set(L)), sorted(T - set(L))[:8])
