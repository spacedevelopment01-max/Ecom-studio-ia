#!/usr/bin/env python3
"""Les 50 voix prêtes de Clap 3.09, créées par ElevenLabs (Voice Design, modèle eleven_ttv_v3) le 9 décembre 2026 sur
l'accord du propriétaire (3,58 € en tout), puis lues par CosyVoice sur l'ordinateur du client.

Choix du propriétaire : 25 femmes et 25 hommes, aucune voix âgée (« je ne veux pas de papi et mami »), des timbres très
différents (chaque voix est éloignée des autres par l'empreinte de voix : « les voix n'ont pas assez d'écart »), le rire
seulement chez les personnages qui rient de nature (« tout les perso ne rigole pas »), des commentateurs et des chefs pleins
d'énergie. Chaque voix a été réécoutée avant d'être gardée : bon genre, accent français, tous les mots.

Les 20 anciennes voix gardent leur identifiant et passent à la nouvelle voix la plus proche (même genre, même rôle) : leur
`version` passe à 4, et voix_libre.preparer_voix fait reprendre la nouvelle voix aux chaînes qui avaient l'ancienne. Les 30
autres sont nouvelles.

  python3 vendeur/voix_eleven.py <dossier des voix créées>

Le dossier des voix créées contient un sous-dossier par voix (`source` ci-dessous) avec choix.json et, pour celles refaites,
refait.json (le fichier mp3 gardé). Écrit voix-gratuites/<id>/ (reference.flac, reference.txt, extrait.mp3),
voix-gratuites/catalogue.json et voix-gratuites/genre/centres.json (centres homme et femme recalculés sur les 50 voix).
"""
import json, pathlib, re, shutil, subprocess, sys
RACINE = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(RACINE / 'outils'))

VERSION = 4
# (id dans Clap, source, nom, genre, description, pour, atelier : âge, timbre, texture, ton, énergie, débit, tics)
VOIX = [
    # ——— les 25 femmes ———
    ('q-petillante', 'animatrice-petillante', "L'animatrice pétillante", 'femme', "Femme, la vingtaine : rapide, souriante, pleine d'entrain.",
     'Tendances, découvertes, top 5, bonne humeur', ('jeune', 'aigu', 'claire', 'joyeux', 'vive', 'rapide', ['exclamations'])),
    ('q-mysterieuse', 'mysterieuse', 'La mystérieuse', 'femme', 'Femme, la trentaine : voix basse et feutrée, pleine de suspense.',
     'Énigmes, légendes, mystères', ('adulte', 'grave', 'douce', 'mysterieux', 'calme', 'lent', ['chuchote'])),
    ('q-conteuse', 'conteuse-douce', 'La conteuse douce', 'femme', 'Femme, la trentaine : alto chaude et ronde, tendre et posée.',
     'Contes, histoires du soir, légendes', ('adulte', 'grave', 'chaude', 'conteur', 'calme', 'lent', [])),
    ('q-journaliste', 'journaliste-f', 'La journaliste', 'femme', 'Femme, la quarantaine : nette, précise, crédible.',
     'Actualité, faits marquants, informations', ('adulte', 'medium', 'claire', 'documentaire', 'normale', 'rapide', [])),
    ('q-documentaire', 'narratrice-documentaire', 'La narratrice documentaire', 'femme', 'Femme, la quarantaine : contralto profonde, lente et solennelle.',
     'Nature, sciences, documentaires', ('adulte', 'grave', 'chaude', 'documentaire', 'calme', 'lent', [])),
    ('q-copine', 'copine-qui-raconte', 'La copine qui raconte', 'femme', 'Femme, la vingtaine : aiguë, pétillante, elle raconte comme à une amie.',
     'Vie quotidienne, anecdotes, confidences', ('jeune', 'aigu', 'claire', 'complice', 'vive', 'rapide', ['exclamations'])),
    ('q-luxe', 'voix-luxe', 'La voix luxe', 'femme', 'Femme, la trentaine : grave, fumée, très lente.',
     'Publicités haut de gamme, mode, beauté', ('adulte', 'grave', 'soufflee', 'apaisant', 'calme', 'lent', ['pauses'])),
    ('q-coach', 'coach-f', 'La coach', 'femme', 'Femme, la trentaine : dynamique, puissante, encourageante.',
     'Sport, motivation, défis', ('jeune', 'medium', 'claire', 'survolte', 'survoltee', 'rapide', ['exclamations'])),
    ('q-zen', 'chuchoteuse', 'La chuchoteuse', 'femme', 'Femme, la vingtaine : murmurée, douce, apaisante.',
     'Détente, relaxation, vidéos satisfaisantes', ('jeune', 'medium', 'soufflee', 'apaisant', 'calme', 'lent', ['chuchote'])),
    ('q-enqueteuse', 'enquetrice', "L'enquêtrice", 'femme', 'Femme, la quarantaine : sèche, froide, tendue.',
     'Faits divers, affaires criminelles, polars', ('adulte', 'medium', 'claire', 'mysterieux', 'calme', 'normal', ['pauses'])),
    ('q-prof-bienveillante', 'prof-bienveillante', 'La prof bienveillante', 'femme', 'Femme, la trentaine : ronde, patiente, chantante.',
     'Explications simples, astuces, école', ('adulte', 'medium', 'douce', 'documentaire', 'normale', 'normal', [])),
    ('q-drole', 'rieuse', 'La rieuse', 'femme', 'Femme, la vingtaine : aiguë, souriante, elle rit facilement.',
     'Humour, anecdotes absurdes, animaux', ('jeune', 'aigu', 'claire', 'joyeux', 'vive', 'rapide', ['rires'])),
    ('q-presentatrice', 'presentatrice-tele', 'La présentatrice télé', 'femme', 'Femme, la trentaine : riche, assurée, voix de télévision.',
     'Émissions, portraits, classements', ('adulte', 'medium', 'claire', 'joyeux', 'vive', 'normal', [])),
    ('q-reveuse', 'reveuse', 'La rêveuse', 'femme', 'Femme, la vingtaine : légère, aérienne, poétique.',
     'Voyages, paysages, poésie', ('jeune', 'medium', 'douce', 'emerveille', 'calme', 'lent', [])),
    ('q-rauque', 'voix-rauque', 'La voix rauque', 'femme', 'Femme, la quarantaine : éraillée, forte, avec du caractère.',
     'Témoignages, récits forts, franc-parler', ('adulte', 'grave', 'rauque', 'ironique', 'normale', 'normal', ['soupirs'])),
    ('q-cheffe', 'cheffe-gourmande', 'La cheffe gourmande', 'femme', 'Femme, la quarantaine : pétillante, rapide, passionnée de cuisine.',
     'Cuisine, recettes, gourmandise', ('adulte', 'aigu', 'claire', 'joyeux', 'survoltee', 'rapide', ['exclamations'])),
    ('q-scientifique', 'scientifique', 'La scientifique', 'femme', 'Femme, la trentaine : fine, rapide, précise.',
     'Sciences, espace, inventions', ('adulte', 'aigu', 'nasillarde', 'savant', 'vive', 'rapide', [])),
    ('q-commentatrice', 'commentatrice-sportive', 'La commentatrice sportive', 'femme', "Femme, la trentaine : survoltée, elle crie d'excitation.",
     'Sport, courses, compétitions', ('jeune', 'aigu', 'claire', 'survolte', 'survoltee', 'rapide', ['exclamations', 'aigus'])),
    ('q-joueuse', 'joueuse', 'La joueuse', 'femme', 'Femme, la vingtaine : grave, éraillée, piquante.',
     'Jeux vidéo, défis, tendances', ('jeune', 'grave', 'rauque', 'ironique', 'vive', 'rapide', [])),
    ('q-cinema', 'voix-cinema-f', 'La voix de cinéma', 'femme', 'Femme, la quarantaine : très grave, puissante, dramatique.',
     'Bandes-annonces, grands destins, récits épiques', ('adulte', 'grave', 'chaude', 'epique', 'normale', 'lent', ['pauses'])),
    ('q-mamie', 'confidente', 'La confidente', 'femme', 'Femme, la trentaine : fragile, soufflée, sincère.',
     'Témoignages, souvenirs, tendresse', ('adulte', 'medium', 'soufflee', 'complice', 'calme', 'lent', [])),
    ('q-directrice', 'directrice', 'La directrice', 'femme', 'Femme, la cinquantaine : ferme, posée, autoritaire.',
     'Argent, entreprise, conseils sérieux', ('mur', 'medium', 'claire', 'documentaire', 'normale', 'normal', [])),
    ('q-voyageuse', 'voyageuse', 'La voyageuse', 'femme', 'Femme, la vingtaine : enthousiaste, chaleureuse, aventurière.',
     'Voyages, pays, découvertes', ('jeune', 'medium', 'claire', 'emerveille', 'vive', 'normal', ['exclamations'])),
    ('q-minuit', 'conteuse-horreur', "La conteuse d'horreur", 'femme', 'Femme, la trentaine : à demi chuchotée, froide, glaçante.',
     'Horreur, frissons, légendes', ('adulte', 'aigu', 'soufflee', 'inquietant', 'calme', 'lent', ['chuchote', 'pauses'])),
    ('q-enfants', 'voix-des-enfants', 'La voix des enfants', 'femme', 'Femme, la trentaine : aiguë, douce, chantante.',
     "Histoires d'enfants, dessins animés, comptines", ('adulte', 'aigu', 'douce', 'emerveille', 'vive', 'normal', ['exclamations'])),
    # ——— les 25 hommes ———
    ('q-grave', 'voix-grave', 'La voix grave', 'homme', 'Homme, la quarantaine : baryton velouté, intime.',
     'Récits, motivation, publicités', ('adulte', 'grave', 'chaude', 'complice', 'calme', 'lent', [])),
    ('q-raleur', 'copain-blagueur', 'Le copain blagueur', 'homme', 'Homme, la trentaine : complice, taquin, il rit facilement.',
     'Humour, anecdotes, défis', ('jeune', 'medium', 'claire', 'dejante', 'vive', 'rapide', ['rires'])),
    ('q-narrateur', 'narrateur-documentaire', 'Le narrateur documentaire', 'homme', 'Homme, la quarantaine : posé, profond, captivant.',
     'Nature, histoire, documentaires', ('adulte', 'grave', 'chaude', 'documentaire', 'calme', 'lent', [])),
    ('q-quiz', 'presentateur-pechu', 'Le présentateur pêchu', 'homme', "Homme, la vingtaine : énergique, rythmé, plein d'enthousiasme.",
     'Quiz, astuces, tendances', ('jeune', 'medium', 'claire', 'joyeux', 'survoltee', 'rapide', ['exclamations'])),
    ('q-flash', 'journaliste-h', 'Le journaliste', 'homme', 'Homme, la quarantaine : net, neutre, crédible.',
     'Actualité, argent du quotidien, faits marquants', ('adulte', 'medium', 'claire', 'documentaire', 'normale', 'normal', [])),
    ('q-enqueteur', 'enqueteur', "L'enquêteur", 'homme', 'Homme, la quarantaine : grave, tendu, captivant.',
     'Affaires criminelles, faits divers, polars', ('adulte', 'grave', 'rauque', 'mysterieux', 'calme', 'lent', ['pauses'])),
    ('q-conteur', 'conteur-du-soir', 'Le conteur du soir', 'homme', 'Homme, la quarantaine : chaleureux, lent, rassurant.',
     'Contes, histoires vraies, récits', ('adulte', 'grave', 'douce', 'conteur', 'calme', 'lent', [])),
    ('q-pirate', 'pirate', 'Le pirate', 'homme', 'Homme, la quarantaine : rauque, tonitruant, il rit fort.',
     'Aventures, trésors, histoires de marins', ('adulte', 'grave', 'rauque', 'dejante', 'survoltee', 'irregulier', ['rires', 'exclamations'])),
    ('q-savant', 'savant-passionne', 'Le savant passionné', 'homme', "Homme, la trentaine : vif, curieux, plein d'émerveillement.",
     'Expériences, sciences, inventions', ('adulte', 'medium', 'claire', 'savant', 'vive', 'rapide', ['exclamations'])),
    ('q-coach-h', 'coach-h', 'Le coach', 'homme', 'Homme, la trentaine : puissant, intense, motivant.',
     'Sport, motivation, dépassement', ('adulte', 'grave', 'claire', 'survolte', 'survoltee', 'rapide', ['exclamations'])),
    ('q-commentateur', 'commentateur-sportif', 'Le commentateur sportif', 'homme', "Homme, la trentaine : survolté, il explose d'excitation.",
     'Sport, matchs, compétitions', ('adulte', 'medium', 'claire', 'survolte', 'survoltee', 'rapide', ['exclamations', 'aigus'])),
    ('q-epique', 'voix-epique', 'La voix épique', 'homme', 'Homme, la quarantaine : très grave, puissante, solennelle.',
     'Batailles, records, bandes-annonces', ('adulte', 'grave', 'chaude', 'epique', 'normale', 'lent', ['pauses'])),
    ('q-chuchoteur', 'chuchoteur', 'Le chuchoteur', 'homme', 'Homme, la trentaine : murmuré, grave, apaisant.',
     'Détente, sommeil, vidéos satisfaisantes', ('jeune', 'grave', 'soufflee', 'apaisant', 'calme', 'lent', ['chuchote'])),
    ('q-ado', 'joueur', 'Le joueur', 'homme', 'Homme, la vingtaine : vif, expressif, rapide.',
     'Jeux vidéo, défis, tendances', ('jeune', 'medium', 'claire', 'joyeux', 'vive', 'rapide', ['exclamations'])),
    ('q-chef', 'chef-cuisinier', 'Le chef cuisinier', 'homme', 'Homme, la quarantaine : généreux, tonitruant, passionné de cuisine.',
     'Cuisine, recettes, produits du terroir', ('adulte', 'grave', 'chaude', 'joyeux', 'survoltee', 'rapide', ['exclamations'])),
    ('q-prof', 'prof-sympa', 'Le prof sympa', 'homme', 'Homme, la trentaine : clair, patient, amical.',
     'Expliqué simplement, astuces, école', ('adulte', 'medium', 'chaude', 'documentaire', 'normale', 'normal', [])),
    ('q-ombre', 'conteur-horreur', "Le conteur d'horreur", 'homme', 'Homme, la quarantaine : sombre, lent, inquiétant.',
     'Horreur, frissons, maisons hantées', ('adulte', 'grave', 'rauque', 'inquietant', 'calme', 'lent', ['chuchote', 'pauses'])),
    ('q-aventurier', 'voyageur', 'Le voyageur', 'homme', 'Homme, la trentaine : enthousiaste, chaleureux, curieux.',
     'Voyages, villes, explorations', ('jeune', 'medium', 'claire', 'emerveille', 'vive', 'normal', ['exclamations'])),
    ('q-gentleman', 'gentleman', 'Le gentleman', 'homme', 'Homme, la quarantaine : élégant, lent, raffiné.',
     'Publicités haut de gamme, montres, parfums', ('adulte', 'grave', 'douce', 'complice', 'calme', 'lent', ['pauses'])),
    ('q-patron', 'patron', 'Le patron', 'homme', 'Homme, la cinquantaine : ferme, direct, assuré.',
     'Entreprise, argent, réussite', ('mur', 'grave', 'claire', 'documentaire', 'normale', 'normal', [])),
    ('q-decontracte', 'jeune-decontracte', 'Le jeune décontracté', 'homme', 'Homme, la vingtaine : naturel, détendu, sympathique.',
     'Bons plans, restaurants, vidéos courtes', ('jeune', 'medium', 'claire', 'complice', 'normale', 'normal', [])),
    ('q-philosophe', 'philosophe', 'Le philosophe', 'homme', 'Homme, la cinquantaine : calme, profond, sage.',
     'Réflexions, citations, développement personnel', ('mur', 'grave', 'douce', 'apaisant', 'calme', 'lent', ['pauses'])),
    ('q-bricoleur', 'bricoleur', 'Le bricoleur', 'homme', 'Homme, la quarantaine : simple, bon vivant, joyeux.',
     'Bricolage, tutoriels, astuces de la maison', ('adulte', 'medium', 'chaude', 'joyeux', 'normale', 'normal', [])),
    ('q-pince', 'timide-drole', 'Le timide drôle', 'homme', 'Homme, la vingtaine : hésitant, attachant, il rit nerveusement.',
     'Humour, inventions absurdes, autodérision', ('jeune', 'medium', 'claire', 'ironique', 'normale', 'irregulier', ['rires'])),
    ('q-heros', 'heros', 'Le héros', 'homme', 'Homme, la trentaine : noble, fort, inspirant.',
     'Récits épiques, légendes, grands destins', ('adulte', 'grave', 'claire', 'epique', 'vive', 'normal', ['exclamations'])),
]
ATELIER = ('age', 'timbre', 'texture', 'ton', 'energie', 'debit', 'tics')


def main():
    if len(sys.argv) < 2: print(__doc__); sys.exit(1)
    src = pathlib.Path(sys.argv[1])
    sys.path.insert(0, str(src))
    import liste as liste_eleven   # la liste des voix créées (phrases d'essai et descriptions envoyées à ElevenLabs), dans le dossier source
    import voix_libre as VL, systeme, numpy as np
    phrases = {v[0]: v for v in liste_eleven.V}
    timbres = {}
    cat, emp = [], {'femme': [], 'homme': []}
    for cid, s, nom, genre, desc, pour, at in VOIX:
        d = src / s
        choix = json.loads(((d / 'refait.json') if (d / 'refait.json').exists() else (d / 'choix.json')).read_text(encoding='utf-8'))
        mp3 = d / choix['choix']['fichier']
        v = list(phrases[s])
        if 'timbre' in choix: v[4] = choix['timbre']
        O = RACINE / 'voix-gratuites' / cid
        if O.exists(): shutil.rmtree(O)
        O.mkdir(parents=True)
        subprocess.run([systeme.ffmpeg(), '-v', 'error', '-y', '-i', str(mp3), '-ac', '1', '-ar', '24000', str(O / 'reference.flac')], check=True)
        shutil.copyfile(mp3, O / 'extrait.mp3')
        # le texte exact dit dans la référence ; le rire ElevenLabs ([laughs]) s'écrit comme CosyVoice le connaît
        (O / 'reference.txt').write_text(v[6].replace('[laughs]', '[laughter]'), encoding='utf-8')
        cat.append({'id': cid, 'nom': nom, 'description': desc, 'pour': pour, 'genre': genre, 'langue': 'fr',
                    'creation': f"{'Voix de femme' if genre == 'femme' else 'Voix d’homme'} française : {desc[desc.index(':') + 1:].strip()}",
                    'creation_eleven': liste_eleven.description(v), 'version': VERSION, 'source': 'elevenlabs',
                    'atelier': {**dict(zip(ATELIER[:-1], at[:-1])), 'tics': at[-1], 'accent': 'standard'}})
        e = empreinte(VL, O / 'reference.flac')
        if e is not None: emp[genre].append(e)
    (RACINE / 'voix-gratuites' / 'catalogue.json').write_text(json.dumps(cat, ensure_ascii=False, indent=1) + '\n', encoding='utf-8')
    C = {g: (lambda m: (m / np.linalg.norm(m)).round(6).tolist())(np.mean(emp[g], axis=0)) for g in ('femme', 'homme')}
    C['source'] = (f"Centres des empreintes des {len(VOIX)} voix du catalogue de Clap 3.09 ({len(emp['femme'])} femmes, "
                   f"{len(emp['homme'])} hommes), modèle WeSpeaker ResNet34 (CC BY 4.0).")
    (RACINE / 'voix-gratuites' / 'genre' / 'centres.json').write_text(json.dumps({'femme': C['femme'], 'homme': C['homme'], 'source': C['source']}), encoding='utf-8')
    print(f'{len(cat)} voix écrites')


_modele = None


def empreinte(VL, f):
    global _modele
    import numpy as np, onnxruntime as ort, librosa
    y, _ = librosa.load(str(f), sr=16000)
    if _modele is None: _modele = ort.InferenceSession(str(VL.GENRE / 'resnet34.onnx'), providers=['CPUExecutionProvider'])
    m = _modele
    x = VL._fbank(y)
    if x is None: return None
    e = m.run(None, {m.get_inputs()[0].name: x[None]})[0][0]
    return e / np.linalg.norm(e)


if __name__ == '__main__':
    main()
