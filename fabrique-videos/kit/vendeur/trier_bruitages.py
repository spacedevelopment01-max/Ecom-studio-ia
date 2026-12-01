#!/usr/bin/env python3
"""Trie la banque de bruitages d'après ce que chaque son EST vraiment (outil du vendeur, jamais lancé chez le client).

  python3 vendeur/trier_bruitages.py moteur/public/bruitages <ecoute.json> <rapport.json> [--appliquer]

<ecoute.json> vient de vendeur/ecouter_bruitages.py (étiquettes AudioSet et volume de chaque son). Pour chaque son :
- il garde sa catégorie si ce qu'on y entend correspond à elle ;
- il change de catégorie si on y entend clairement autre chose (le fichier est déplacé et renommé) ;
- il sort de la banque si on n'y reconnaît rien d'utile (voix, silence, bruit de fond, musique sans rapport).
Chaque son reçoit aussi son réglage de niveau (`gain`) : tous les bruitages ont alors le même volume ressenti (−20 dB en
moyenne sur leurs passages actifs ; −26 dB pour les ambiances longues), sans jamais dépasser −1 dB en crête.
Sans --appliquer : seulement le rapport (rien ne bouge).
"""
import json, math, pathlib, shutil, sys

B = pathlib.Path(sys.argv[1]); ECOUTE = json.loads(pathlib.Path(sys.argv[2]).read_text(encoding='utf-8'))
RAPPORT = pathlib.Path(sys.argv[3]); APPLIQUER = '--appliquer' in sys.argv
C = json.loads((B / 'catalogue.json').read_text(encoding='utf-8'))

JEU = ['Music', 'Video game music', 'Synthesizer', 'Beep, bleep', 'Electronic music', 'Jingle (music)', 'Funny music', 'Happy music', 'Chirp tone', 'Sine wave', 'Ping', 'Ding', 'Chime', 'Glockenspiel', 'Marimba, xylophone', 'Musical instrument', 'Sound effect']
VEHICULES = ['Vehicle', 'Car', 'Engine', 'Motorcycle', 'Train', 'Aircraft', 'Helicopter', 'Truck', 'Bus', 'Vehicle horn, car horn, honking', 'Skidding', 'Tire squeal', 'Car passing by', 'Accelerating, revving, vroom', 'Engine starting', 'Idling', 'Siren', 'Police car (siren)', 'Ambulance (siren)', 'Fire engine, fire truck (siren)', 'Boat, Water vehicle', 'Bicycle', 'Race car, auto racing', 'Jet engine', 'Propeller, airscrew', 'Motor vehicle (road)', 'Light engine (high frequency)', 'Medium engine (mid frequency)', 'Heavy engine (low frequency)', 'Fixed-wing aircraft, airplane', 'Rail transport', 'Train horn', 'Train whistle', 'Air brake', 'Toot', 'Motorboat, speedboat', 'Ship']
ANIMAUX = ['Animal', 'Domestic animals, pets', 'Dog', 'Bark', 'Yip', 'Howl', 'Bow-wow', 'Growling', 'Whimper (dog)', 'Cat', 'Purr', 'Meow', 'Hiss', 'Caterwaul', 'Livestock, farm animals, working animals', 'Horse', 'Clip-clop', 'Neigh, whinny', 'Cattle, bovinae', 'Moo', 'Pig', 'Oink', 'Goat', 'Bleat', 'Sheep', 'Fowl', 'Chicken, rooster', 'Cluck', 'Crowing, cock-a-doodle-doo', 'Turkey', 'Gobble', 'Duck', 'Quack', 'Goose', 'Honk', 'Wild animals', 'Roaring cats (lions, tigers)', 'Roar', 'Bird', 'Bird vocalization, bird call, bird song', 'Chirp, tweet', 'Squawk', 'Pigeon, dove', 'Coo', 'Crow', 'Caw', 'Owl', 'Hoot', 'Bird flight, flapping wings', 'Canidae, dogs, wolves', 'Rodents, rats, mice', 'Mouse', 'Insect', 'Cricket', 'Mosquito', 'Fly, housefly', 'Buzz', 'Bee, wasp, etc.', 'Frog', 'Croak', 'Snake', 'Whale vocalization']
CATS = {
    'passage': ['Whoosh, swoosh, swish', 'Whip', 'Arrow', 'Flap', 'Bird flight, flapping wings'],
    'impact': ['Thump, thud', 'Thunk', 'Bang', 'Slap, smack', 'Whack, thwack', 'Smash, crash', 'Bass drum'],
    'chute': ['Thump, thud', 'Smash, crash', 'Clatter', 'Bouncing', 'Thunk'],
    'casse': ['Smash, crash', 'Breaking', 'Shatter', 'Splinter', 'Crushing', 'Crack'],
    'verre': ['Glass', 'Chink, clink', 'Shatter'],
    'metal': ['Clang', 'Hammer', 'Tools', 'Drill', 'Power tool', 'Dishes, pots, and pans', 'Cutlery, silverware', 'Keys jangling', 'Ratchet, pawl', 'Gears', 'Mechanisms', 'Clink'],
    'bois': ['Wood', 'Chop', 'Crack', 'Wood block', 'Knock', 'Splinter', 'Sawing', 'Hammer'],
    'pierre': ['Crunch', 'Crushing', 'Clatter', 'Rumble', 'Scrape'],
    'objet': ['Clatter', 'Rattle', 'Roll', 'Scrape', 'Scratch', 'Rub', 'Thump, thud', 'Tap', 'Zipper (clothing)', 'Scissors'],
    'pas': ['Walk, footsteps', 'Run', 'Shuffle', 'Clip-clop'],
    'porte': ['Door', 'Sliding door', 'Slam', 'Squeak', 'Creak', 'Cupboard open or close', 'Drawer open or close', 'Doorbell', 'Ding-dong', 'Knock'],
    'clavier': ['Typing', 'Computer keyboard', 'Typewriter', 'Clickety-clack'],
    'clic': ['Clicking', 'Tick', 'Tap', 'Finger snapping'],
    'interface': ['Clicking', 'Beep, bleep', 'Ping', 'Tick', 'Tap', 'Plop', 'Chirp tone', 'Sine wave', 'Ding'],
    'bip': ['Beep, bleep', 'Ping', 'Chirp tone', 'Sine wave', 'Alarm', 'Reversing beeps'],
    'glitch': ['Static', 'Distortion', 'Noise', 'White noise', 'Electronic tuner', 'Effects unit', 'Beep, bleep'],
    'horloge': ['Clock', 'Tick', 'Tick-tock', 'Alarm clock', 'Mechanisms'],
    'cloche': ['Bell', 'Church bell', 'Gong', 'Tubular bells', 'Bicycle bell', 'Change ringing (campanology)', 'Cowbell'],
    'clochette': ['Jingle bell', 'Chime', 'Wind chime', 'Jingle, tinkle', 'Glockenspiel', 'Ding', 'Tuning fork', 'Bell'],
    'argent': ['Coin (dropping)', 'Cash register', 'Jingle, tinkle', 'Chink, clink', 'Keys jangling'],
    'reussite': JEU,
    'erreur': JEU + ['Buzzer', 'Alarm'],
    'jeu': JEU,
    'retro': JEU,
    'futuriste': ['Synthesizer', 'Electronic music', 'Beep, bleep', 'Sine wave', 'Chirp tone', 'Zing', 'Theremin', 'Sonar', 'Whir', 'Sound effect', 'Pulse', 'Electronic tuner', 'Effects unit'],
    'comique': ['Boing', 'Funny music', 'Squeak', 'Honk', 'Toot', 'Bicycle bell', 'Whistle', 'Squeal', 'Cartoon'],
    'ressort': ['Boing', 'Bouncing', 'Basketball bounce'],
    'sifflet': ['Whistle', 'Whistling', 'Steam whistle', 'Train whistle'],
    'bulle': ['Plop', 'Burst, pop', 'Gurgling', 'Drip', 'Bubbling'],
    'visqueux': ['Squish', 'Splash, splatter', 'Slosh', 'Liquid', 'Stir'],
    'papier': ['Crumpling, crinkling', 'Tearing', 'Rustle', 'Writing', 'Shuffling cards', 'Scissors'],
    'tension': ['Scary music', 'Ambient music', 'Throbbing', 'Hum', 'Rumble', 'Soundtrack music', 'Drone', 'Tender music', 'Sad music'],
    'coeur': ['Heart sounds, heartbeat', 'Heart murmur'],
    'magie': ['Chime', 'Wind chime', 'Glockenspiel', 'Jingle, tinkle', 'Harp', 'Synthesizer', 'Sound effect', 'Zing', 'Tuning fork', 'Singing bowl'],
    'horreur': ['Scary music', 'Creak', 'Growling', 'Howl', 'Roar', 'Squeal', 'Rumble', 'Wail, moan'],
    'explosion': ['Explosion', 'Boom', 'Eruption', 'Burst, pop', 'Fireworks', 'Firecracker', 'Artillery fire', 'Rumble'],
    'feu-artifice': ['Fireworks', 'Firecracker'],
    'tir': ['Gunshot, gunfire', 'Machine gun', 'Fusillade', 'Cap gun', 'Artillery fire'],
    'combat': ['Slap, smack', 'Whack, thwack', 'Whoosh, swoosh, swish', 'Grunt', 'Battle cry', 'Clang', 'Punch'],
    'percussion': ['Drum', 'Snare drum', 'Bass drum', 'Drum roll', 'Cymbal', 'Hi-hat', 'Timpani', 'Tambourine', 'Percussion', 'Drum kit', 'Rimshot', 'Gong', 'Drum machine', 'Wood block'],
    'applaudissements': ['Applause', 'Clapping', 'Cheering', 'Crowd'],
    'vehicule': VEHICULES,
    'eau': ['Water', 'Splash, splatter', 'Drip', 'Pour', 'Trickle, dribble', 'Gush', 'Stream', 'Waterfall', 'Ocean', 'Waves, surf', 'Raindrop', 'Gurgling', 'Fill (with liquid)', 'Boiling', 'Water tap, faucet', 'Toilet flush', 'Bathtub (filling or washing)', 'Sink (filling or washing)', 'Liquid'],
    'orage': ['Thunder', 'Thunderstorm', 'Rain', 'Rain on surface'],
    'feu': ['Fire', 'Crackle', 'Sizzle', 'Frying (food)'],
    'vent': ['Wind', 'Wind noise (microphone)', 'Rustling leaves'],
    'nature': ['Bird', 'Bird vocalization, bird call, bird song', 'Chirp, tweet', 'Insect', 'Cricket', 'Frog', 'Croak', 'Rustling leaves', 'Stream', 'Outside, rural or natural'],
    'animaux': ANIMAUX,
}
AMBIANCES = {'vent', 'eau', 'orage', 'feu', 'nature', 'vehicule', 'applaudissements', 'horloge', 'tension', 'coeur'}
# ce qui ne sert jamais de bruitage : une voix (elle se mêlerait à la narration), du silence, du bruit de fond
INUTILE = {'Speech', 'Male speech, man speaking', 'Female speech, woman speaking', 'Child speech, kid speaking', 'Conversation',
           'Narration, monologue', 'Silence', 'Inside, small room', 'Inside, large room or hall', 'Inside, public space', 'Noise',
           'Environmental noise', 'Mains hum', 'Sidetone', 'Field recording', 'Television', 'Radio', 'Sneeze', 'Cough', 'Sniff',
           'Burping, eructation', 'Fart', 'Hiccup', 'Gasp', 'Breathing', 'Grunt', 'Groan', 'Throat clearing', 'Snoring'}
# les catégories qui ne se donnent qu'à un son vraiment reconnu (pas de « déplacement » au petit bonheur vers elles)
SENSIBLES = {'tir', 'combat', 'horreur', 'explosion'}
ABSTRAITES = {'reussite', 'erreur', 'jeu', 'retro', 'futuriste', 'glitch', 'interface', 'bip', 'magie', 'tension', 'comique'}
FR = {'Whoosh, swoosh, swish': 'passage rapide (whoosh)', 'Thump, thud': 'choc sourd', 'Bang': 'coup sec', 'Slap, smack': 'claque',
      'Smash, crash': 'fracas', 'Breaking': 'quelque chose qui se brise', 'Shatter': 'verre qui éclate', 'Glass': 'verre', 'Chink, clink': 'tintement',
      'Clang': 'choc métallique', 'Wood': 'bois', 'Knock': 'on frappe', 'Walk, footsteps': 'pas', 'Run': 'course', 'Door': 'porte', 'Slam': 'porte qui claque',
      'Squeak': 'grincement aigu', 'Creak': 'grincement', 'Typing': 'frappe au clavier', 'Clicking': 'clic', 'Tick': 'tic', 'Tick-tock': 'tic-tac',
      'Bell': 'cloche', 'Chime': 'carillon', 'Jingle bell': 'grelot', 'Ding': 'ding', 'Coin (dropping)': 'pièces qui tombent', 'Cash register': 'caisse enregistreuse',
      'Boing': 'boing', 'Whistle': 'sifflet', 'Plop': 'plop', 'Burst, pop': 'pop', 'Beep, bleep': 'bip', 'Explosion': 'explosion', 'Boom': 'boum',
      'Gunshot, gunfire': 'coup de feu', 'Fireworks': 'feux d’artifice', 'Thunder': 'tonnerre', 'Rain': 'pluie', 'Fire': 'feu', 'Crackle': 'crépitement',
      'Wind': 'vent', 'Water': 'eau', 'Splash, splatter': 'éclaboussure', 'Drip': 'goutte', 'Applause': 'applaudissements', 'Clapping': 'applaudissements',
      'Heart sounds, heartbeat': 'battement de cœur', 'Bird': 'oiseau', 'Dog': 'chien', 'Cat': 'chat', 'Horse': 'cheval', 'Car': 'voiture', 'Engine': 'moteur',
      'Synthesizer': 'son électronique', 'Video game music': 'petit air de jeu vidéo', 'Music': 'petit air', 'Crumpling, crinkling': 'papier froissé',
      'Tearing': 'déchirure', 'Squish': 'son mou et mouillé', 'Drum': 'tambour', 'Cymbal': 'cymbale', 'Gong': 'gong', 'Scary music': 'nappe inquiétante'}


def etiquettes(e, seuil=0.1):
    L = e['etiquettes']
    return [(l, p) for k, (l, p) in enumerate(L) if p >= seuil or (k == 0 and p >= 0.06)]


def decider(x, e):
    cat = x['categorie']; L = etiquettes(e)
    if not L: return 'retire', None, 'rien de reconnu'
    if L[0][0] in INUTILE and L[0][1] >= 0.3: return 'retire', None, f'on y entend surtout : {L[0][0]}'
    if any(l in INUTILE and l not in ('Inside, small room', 'Inside, large room or hall', 'Noise') and p >= 0.15 for l, p in L[:2]):
        return 'retire', None, 'on y entend une voix ou un bruit du corps : ' + ', '.join(l for l, _ in L[:2])
    noms = {l for l, _ in L}
    if cat in CATS and noms & set(CATS[cat]): return 'garde', cat, ', '.join(l for l, _ in L[:3])
    score = {}
    for k, ok in CATS.items():
        s = sum(p for l, p in L if l in ok)
        # on ne change un son de catégorie que s'il est clairement reconnu (sinon il sort de la banque)
        # jamais vers une catégorie abstraite (son électronique, interface, magie…) : un son qu'on n'arrive à décrire que
        # comme « de la musique » ou « un synthé » n'a rien à faire dans une autre catégorie que la sienne
        if s >= (0.4 if k in SENSIBLES else 0.25) and k not in ABSTRAITES: score[k] = s
    if score:
        k = max(score, key=score.get)
        return 'deplace', k, ', '.join(l for l, _ in L[:3])
    return 'retire', None, 'sans rapport avec « ' + cat + ' » : ' + ', '.join(l for l, _ in L[:3])


def gain(e, ambiance):
    cible = -26 if ambiance else -20
    m, c = e.get('moyen'), e.get('crete')
    if m is None: return 1.0
    g = 10 ** ((cible - m) / 20)
    if c is not None: g = min(g, 10 ** ((-1 - c) / 20))
    return round(max(0.05, min(4.0, g)), 3)


R = {'garde': 0, 'deplace': 0, 'retire': 0}; rapport = []; nouveau = []; compte = {}
for x in C:
    e = ECOUTE.get(x['id'])
    if not e: nouveau.append(x); continue
    d, cat, pourquoi = decider(x, e); R[d] += 1
    rapport.append({'id': x['id'], 'avant': x['categorie'], 'decision': d, 'apres': cat, 'entendu': pourquoi})
    if d == 'retire':
        if APPLIQUER: (B.parent / x['fichier']).unlink(missing_ok=True)
        continue
    y = dict(x)
    top = next((l for l, _ in etiquettes(e) if l in FR), None)
    y['entendu'] = FR.get(top) if top else pourquoi.split(',')[0]
    if d == 'deplace':
        compte[cat] = compte.get(cat, 0) + 1
        nid = f'{cat}-t{compte[cat]:03d}'; nf = f'bruitages/{cat}/{nid}.mp3'
        if APPLIQUER:
            (B / cat).mkdir(exist_ok=True); shutil.move(str(B.parent / x['fichier']), str(B.parent / nf))
        y.update({'id': nid, 'fichier': nf, 'categorie': cat, 'ancien': x['fichier']})
    y['gain'] = gain(e, y['categorie'] in AMBIANCES)
    nouveau.append(y)

# la description de chaque catégorie reste celle d'avant (elle dit à quoi elle sert)
desc = {}
for x in C: desc.setdefault(x['categorie'], x.get('description', ''))
for y in nouveau: y['description'] = desc.get(y['categorie'], y.get('description', ''))
RAPPORT.write_text(json.dumps({'bilan': R, 'par_categorie': {k: sum(1 for y in nouveau if y['categorie'] == k) for k in sorted({y['categorie'] for y in nouveau})}, 'sons': rapport}, ensure_ascii=False, indent=1), encoding='utf-8')
print(json.dumps(R), len(nouveau), 'sons gardés')
if APPLIQUER:
    (B / 'catalogue.json').write_text(json.dumps(nouveau, ensure_ascii=False, indent=1), encoding='utf-8')
    for dossier in B.iterdir():
        if dossier.is_dir() and not any(dossier.iterdir()): dossier.rmdir()
    print('Banque mise à jour.')
