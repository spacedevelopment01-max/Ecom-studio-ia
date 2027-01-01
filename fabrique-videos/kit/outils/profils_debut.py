#!/usr/bin/env python3
"""Le profil de début de chaque style (3.21, audit des deux premières secondes) : ce que montre la première image, ce qui doit
suivre, et le travail demandé au spectateur. Lu par le juge du début (le relecteur), par le contrôleur et par l'auteur.

  python3 outils/profils_debut.py                  la liste de tous les styles et leur profil
  python3 outils/profils_debut.py --style quiz     le profil d'un style (un style inconnu reçoit un profil de repli, jamais rien)

Champs :
- debut : le début concret à privilégier ; suite : ce qui doit suivre (avant 5 s) ;
- travail : ce que fait le spectateur : « voir » un geste, « comprendre » une cause, « suivre » une histoire, « resoudre » un
  problème, « choisir » ;
- ouverture : « histoire » (en pleine action, sans redire le titre), « explication » (le vrai nom du sujet avant 2 s), « jeu »
  (déjà jouable : la question ou la règle à l'écran), « animation » (sans voix : le mouvement fait tout) ou « mixte » (le style
  raconte ou explique selon la vidéo : un présentateur peut raconter, expliquer ou lancer un défi) ;
- immobile : une image volontairement stable au début n'est pas un défaut (illusion, intrus, jeu où l'on cherche) ;
- premier_changement : avant combien de secondes quelque chose doit changer à l'image (None : pas de règle pour ce style).
Aucun format n'est obligé d'avoir à la fois voix, titre, sous-titres et mouvement.
"""
try: import aide   # « --help » : le mode d’emploi, tout de suite
except ImportError: pass   # sans lui, il ne manque que le mode d’emploi
import json, sys

def P(debut, suite, travail, ouverture, immobile=False, premier_changement=1.0):
    return {'debut': debut, 'suite': suite, 'travail': travail, 'ouverture': ouverture, 'immobile': immobile, 'premier_changement': premier_changement}

PROFILS = {
    'dessin': P('Le personnage commet déjà une erreur visible, ou la scène est déjà en train d’arriver', 'La conséquence, puis sa réaction', 'suivre', 'histoire'),
    # « mixte » : le style raconte ou explique selon la vidéo (le vrai nom avant 2 s ne se demande alors pas d'office)
    'reel': P('Le détail réel le plus fort, en gros plan, déjà en mouvement', 'Ce que ce détail prouve, avec la vraie image suivante', 'comprendre', 'mixte'),
    'quiz': P('Le défi « N/N ? » et la première question déjà lisible, avec ses options', 'Temps de réflexion, réponse et explication', 'resoudre', 'jeu', True, None),
    'histoire_ecran': P('Un indice authentifié, inscrit dans son contexte, la phrase en gros', 'Situer qui, où et quand dès que nécessaire', 'suivre', 'histoire'),
    'sms': P('Le message qui change la situation, déjà à l’écran', 'Réaction et contexte ; la fiction se voit comme telle', 'suivre', 'histoire', False, 1.5),
    'vraifaux': P('Un seul énoncé vérifiable et son objet', 'Le verdict, soutenu par un indice', 'resoudre', 'jeu', True, None),
    'top': P('Un premier choix étonnant et le critère du classement', 'Les autres rangs, sans fausse hiérarchie', 'comprendre', 'explication'),
    'chiffres': P('Deux objets à la même échelle, déjà côte à côte', 'Le chiffre, son unité, sa période et sa source', 'comprendre', 'explication'),
    'carte': P('Le détail géographique entouré, dans son voisinage', 'Dézoomer sans perdre le repère', 'comprendre', 'explication'),
    'avantapres': P('Une action à cheval sur une zone traitée et une zone intacte', 'La même lumière, la même surface et le même angle à la fin', 'voir', 'explication'),
    'expression': P('L’expression écrite, et l’image littérale qu’elle évoque', 'Son origine vraie, étape par étape', 'comprendre', 'explication'),
    'pov': P('Le spectateur est déjà dans la situation, au moment qui pique', 'Ce qui lui arrive juste après, vu de ses yeux', 'suivre', 'histoire'),
    'bonhommes': P('Le bonhomme déjà dans la situation absurde', 'L’explication, avec une chute qui fait sourire', 'comprendre', 'explication'),
    'astuce': P('Le problème du quotidien en gros plan, déjà en train de rater', 'Le geste de l’astuce, pas à pas, et le résultat', 'voir', 'explication'),
    'etsi': P('La première conséquence visible ; l’hypothèse se voit comme une hypothèse', 'Les conditions et les limites', 'comprendre', 'explication'),
    'peur': P('Une anomalie lisible dans un décor calme', 'La faire évoluer, sans sursaut sonore gratuit', 'suivre', 'histoire', False, 1.5),
    'emojis': P('La suite d’émojis et sa catégorie, le défi « N/N ? » en haut', 'La solution et sa logique', 'resoudre', 'jeu', True, None),
    'preferes': P('Les deux choix et le prix de chacun, déjà à l’écran', 'Rendre le dilemme concret avant de demander un choix', 'choisir', 'jeu', True, None),
    'duel': P('Les deux concurrents et une même épreuve', 'Le résultat, selon un critère annoncé', 'choisir', 'jeu'),
    'echappe': P('L’objet déjà en mouvement près de l’obstacle', 'L’issue, sans couper l’action décisive', 'voir', 'animation', False, 0.5),
    'course': P('Le départ visible, deux trajectoires identifiables', 'Laisser le calcul décider : jamais un vainqueur choisi', 'voir', 'animation', False, 0.5),
    'descente': P('Les coureurs sur la grille, le compte à rebours, la mise à faire', 'Laisser le calcul décider : jamais un vainqueur choisi', 'choisir', 'animation', False, 1.5),
    'fondhypnotique': P('Un mouvement stable, en retrait de l’histoire écrite en haut', 'Le fond s’efface dès qu’il gêne la voix', 'suivre', 'histoire', True, None),
    'illusion': P('Une image fixe, un seul point à fixer indiqué', 'Démontrer l’illusion sans flash ni coupe au mauvais moment', 'voir', 'animation', True, None),
    'presentateur': P('Le geste vers l’objet pendant le premier mot utile', 'Quitter le visage quand la preuve devient centrale', 'comprendre', 'mixte'),
    'intrus': P('La grille stable, le défi « N/N ? », une anomalie testée', 'Laisser chercher, puis justifier le seul intrus', 'resoudre', 'jeu', True, None),
    'objets': P('L’objet en usage, qui réagit à ce qu’on lui fait', 'Un point de vue cohérent avec ce à quoi il sert', 'comprendre', 'explication'),
    'dessinvie': P('Un trait déjà reconnaissable, qui commence à bouger', 'Le même trait qui se transforme à vue', 'suivre', 'histoire'),
    'miniserie': P('Le problème de cet épisode est déjà en cours', 'Assez de contexte pour un nouvel arrivant, et une résolution locale', 'suivre', 'histoire'),
    'chaquepays': P('La première comparaison, sur un globe lisible, le titre fixe en haut', 'Garder l’échelle, l’unité et la période', 'comprendre', 'explication'),
    'cheztoi': P('Un repère familier et une échelle, la chose déjà posée dessus', 'Distinguer la simulation de la situation réelle', 'comprendre', 'explication'),
    'dossier': P('Une pièce vérifiée qui pose une question', 'Séparer ce qu’on a vu, ce qu’on suppose et ce qu’on ignore', 'suivre', 'histoire'),
    'combat': P('Le premier combattant fonce déjà vers nous, la question en gros', 'Son poing arrêté d’un seul doigt, avant 2 s', 'choisir', 'animation', False, 0.5),
    'decoupe': P('Le contact imminent, la matière déjà visible', 'Un geste continu, un son qui tombe pile', 'voir', 'animation', False, 0.5),
    'lepourquoi': P('Le phénomène réel en gros plan, la question écrite en haut', 'Sa cause, puis le retour au détail du départ', 'comprendre', 'explication'),
    'mannequins': P('Les deux personnages déjà dans la situation, et ce qui cloche se voit sans la voix', 'Le petit moment où tout a commencé, dans un autre lieu', 'suivre', 'histoire', False, 1.5),
    'decryptage': P('La pièce du dossier déjà là (le lieu vu du ciel, le grand numéro, le texte officiel) et l’enjeu écrit en grand', 'La pièce qui prouve que c’est vrai : le texte exact, la date, le chiffre', 'comprendre', 'explication'),
    'motion': P('Les mots-clés et la forme du sujet déjà à l’écran, en mouvement', 'Le chiffre ou l’étape qui change le regard, montré par une image', 'comprendre', 'explication'),
    'pixels': P('Une silhouette déjà interprétable', 'Les détails révélés peu à peu, le temps de comparer', 'resoudre', 'animation', False, 1.0),
    # les nouveautés achetées à part
    'corps3d': P('Le mouvement vu de l’extérieur, puis une coupe lisible du mécanisme', 'Garder le même axe, et dire ce qui est simplifié', 'comprendre', 'explication'),
    '3d': P('Le mouvement vu de l’extérieur, puis une coupe lisible du mécanisme', 'Garder le même axe, et dire ce qui est simplifié', 'comprendre', 'explication'),
    'boutique': P('La preuve filmée sur le vrai produit, dès le premier geste', 'Les limites, le résultat qu’on peut refaire, puis l’offre', 'voir', 'explication'),
}

REPLIS = {
    'voir': P('Le geste ou le mouvement déjà commencé', 'Son résultat, sans couper le moment décisif', 'voir', 'animation'),
    'comprendre': P('Le phénomène ou l’objet en gros plan, son vrai nom dit ou écrit', 'Sa cause, étape par étape', 'comprendre', 'explication'),
    'suivre': P('La scène déjà en train d’arriver', 'Qui, où, quand, dès que c’est utile', 'suivre', 'histoire'),
    'resoudre': P('Le problème ou la question déjà à l’écran', 'Le temps de chercher, puis la réponse justifiée', 'resoudre', 'jeu', True, None),
    'choisir': P('Les deux choix et ce que coûte chacun', 'Rendre le choix concret avant de le demander', 'choisir', 'jeu', True, None),
}

def profil(style, travail=None):
    """le profil du style ; un style inconnu reçoit le repli de son travail (« comprendre » par défaut), marqué « repli »"""
    if style in PROFILS: return {**PROFILS[style], 'style': style}
    return {**REPLIS.get(travail or 'comprendre', REPLIS['comprendre']), 'style': style, 'repli': True}

def styles_ouverture(ouverture):
    return tuple(s for s, p in PROFILS.items() if p['ouverture'] == ouverture)

def main():
    a = sys.argv[1:]
    if '--style' in a: print(json.dumps(profil(a[a.index('--style') + 1]), ensure_ascii=False, indent=1)); return
    for s, p in PROFILS.items(): print(f"{s:15} {p['ouverture']:12} {p['travail']:11} début : {p['debut']} → {p['suite']}")

if __name__ == '__main__': main()
