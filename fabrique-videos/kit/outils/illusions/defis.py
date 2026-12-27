#!/usr/bin/env python3
"""Clap, style « illusion » (illusions d’optique) : les phrases du défi et les accroches.

En vrai, c'est Clap qui écrit l'accroche et les phrases (--accroche, --defi). Cette banque sert aux essais et quand Clap
n'en donne pas : une suite est tirée de la graine (observer, changer de sens, une ou deux astuces, revenir, conclure),
avec des phrases différentes à chaque vidéo.

Mots à trous : {il} / {Il} (il ou elle), {le} (le ou la, après un verbe : « force-le »), {sens} et {autre} (droite,
gauche), {verbe} (marche, nage, vole…), {horloge} / {horloge_autre} (« dans le sens des aiguilles d'une montre »…).
"""
import random

FEMININ = {'girafe', 'vache', 'vachereelle', 'souris', 'tortue', 'grenouille', 'poule', 'chauvesouris', 'abeille', 'coccinelle', 'baleine',
           'pieuvre', 'meduse', 'tortuemer', 'chevre', 'biche', 'raie', 'hirondelle', 'voiture', 'theiere', 'guitare', 'trompette', 'fusee', 'chaise',
           'tasse', 'ampoule', 'montre', 'cloche', 'couronne', 'ancre', 'dame', 'tourechecs', 'toureiffel', 'montgolfiere', 'soucoupe', 'sphere',
           'pyramide', 'helice', 'spirale', 'etoile', 'cle', 'lettre_a', 'lettre_s'}
POINTE = {'cone', 'pyramide', 'sapin', 'fusee', 'diamant', 'toureiffel'}

# ---------- les défis des objets qui tournent sur eux-mêmes (tourne, bascule, necker, sphere, silhouette) ----------
OBSERVER = [
    "{Il} tourne vers la {sens}…",
    "Regarde : {il} tourne vers la {sens}.",
    "Pour l'instant, {il} tourne vers la {sens}.",
    "Tu {le} vois tourner vers la {sens} ?",
    "Suis un seul point des yeux…",
    "Laisse ton regard au milieu…",
    "Regarde bien le côté qui passe devant.",
]
INVERSER = [
    "Maintenant, force-{le} à tourner vers la {autre}.",
    "Et s'{il} tournait vers la {autre} ?",
    "Essaie de {le} voir tourner vers la {autre}.",
    "Imagine que tu {le} vois d'en dessous…",
    "Change son sens, juste avec ta tête.",
    "Décide qu'{il} tourne vers la {autre}.",
    "Le côté de derrière passe devant…",
]
ASTUCES = [
    "Cligne des yeux.",
    "Fixe un seul point, sans bouger les yeux.",
    "Regarde juste à côté.",
    "Plisse un peu les yeux.",
    "Penche la tête sur le côté.",
    "Regarde le bord, pas le milieu.",
    "Ferme un œil, puis rouvre-le.",
    "Respire, et regarde le bas.",
    "Regarde le haut, puis le bas.",
]
ASTUCES_SUJET = {
    'pointe': ["Fixe la pointe.", "Garde les yeux sur la pointe."],
    'cube_filaire': ["Fixe le coin du bas.", "Choisis quel carré est devant."],
    'animal': ["Regarde sa tête.", "Regarde ses pattes, pas son dos."],
}
REVENIR = [
    "{Il} a changé de sens ?",
    "Et maintenant, reviens vers la {sens}.",
    "Encore une fois, vers la {autre} !",
    "Tu peux {le} faire changer quand tu veux.",
    "Ton cerveau choisit pour toi… sauf si tu décides.",
    "Plus tu essaies, plus c'est facile.",
]
FINIR = [
    "Tu as réussi ? Dis-le en commentaire.",
    "Combien de fois as-tu changé de sens ?",
    "Droite ou gauche ? Réponds en commentaire.",
    "Tu l'as vu changer ? Écris « oui » en commentaire.",
    "Envoie cette vidéo à quelqu'un qui ne voit qu'un sens.",
    "Réussi du premier coup ? Dis-le-moi.",
]
# ---------- les défis de l'anneau (un animal ou un véhicule qui tourne en rond) ----------
OBSERVER_ANNEAU = [
    "Vu d'en haut, {il} tourne {horloge}.",
    "Quand {il} passe devant, {il} va vers la {devant}.",
    "{Il} {verbe} en rond… mais dans quel sens ?",
    "Regarde-{le} comme si tu étais au-dessus.",
]
INVERSER_ANNEAU = [
    "Maintenant, regarde-{le} d'en dessous.",
    "Imagine que l'anneau est au-dessus de toi.",
    "Et s'{il} tournait {horloge_autre} ?",
    "Essaie : {il} passe derrière, pas devant.",
]
ASTUCES_ANNEAU = [
    "Fixe l'anneau des yeux.",
    "Cligne des yeux quand {il} passe sur le côté.",
    "Fixe le point le plus bas de l'anneau.",
    "Regarde l'anneau, puis regarde-{le}.",
    "Plisse les yeux quand {il} passe devant.",
]
ASTUCES_MARCHE = ["Regarde ses pieds toucher l'anneau.", "Regarde ses pattes avancer."]
FINIR_ANNEAU = [
    "Il t'a fallu combien de tours ? Dis-le en commentaire.",
    "Tu l'as vu changer de sens ? Écris « oui ».",
    "{Il} tourne dans quel sens, pour toi ? Dis-le en commentaire.",
] + FINIR[:2]

ACCROCHES = [
    "Tu peux changer le sens avec ta tête.",
    "Dans quel sens ça tourne ?",
    "Ton cerveau choisit le sens. Et toi ?",
    "Essaie de changer le sens. Juste avec tes yeux.",
    "Ça tourne dans les deux sens. Vraiment.",
    "Droite ou gauche ? Les deux.",
    "Ce n'est pas la vidéo qui change. C'est toi.",
    "Fais-le tourner dans l'autre sens.",
    "Rien ne change à l'écran. Tout change dans ta tête.",
    "Petit défi pour ton cerveau.",
    "Tu vois quel sens ?",
    "Ton cerveau peut-il gagner ?",
]
ACCROCHES_ANNEAU = [
    "{Il} tourne dans quel sens ?",
    "Vu d'en haut ou d'en bas ?",
    "{Il} fait le tour dans quel sens ?",
    "Un seul tour, deux sens possibles.",
]


def banque():
    """Toutes les phrases, pour les compter et les relire."""
    return OBSERVER + INVERSER + ASTUCES + sum(ASTUCES_SUJET.values(), []) + REVENIR + FINIR + OBSERVER_ANNEAU + INVERSER_ANNEAU + ASTUCES_ANNEAU + ASTUCES_MARCHE + FINIR_ANNEAU[:3]


def remplir(phrase, sujet, sens, verbe='tourne'):
    f = sujet in FEMININ
    s = 'droite' if sens > 0 else 'gauche'; a = 'gauche' if sens > 0 else 'droite'
    h = "dans le sens des aiguilles d'une montre"; hi = "dans l'autre sens"
    d = {'il': 'elle' if f else 'il', 'Il': 'Elle' if f else 'Il', 'le': 'la' if f else 'le', 'sens': s, 'autre': a, 'verbe': verbe,
         'devant': a, 'horloge': "comme les aiguilles d'une montre" if sens > 0 else "à l'inverse des aiguilles d'une montre", 'horloge_autre': hi}
    out = phrase.format(**d)
    return out.replace("s'elle", "si elle").replace("S'elle", "Si elle")


def suite(graine, sujet, famille, sens, verbe='tourne', nombre=6, marche=False):
    """Une suite de phrases de défi tirée de la graine : jamais deux fois la même phrase dans une vidéo."""
    r = random.Random(graine * 7919 + 17)
    if famille == 'anneau':
        obs, inv, ast, fin = OBSERVER_ANNEAU, INVERSER_ANNEAU, ASTUCES_ANNEAU + (ASTUCES_MARCHE if marche else []), FINIR_ANNEAU; rev = REVENIR[3:]
    else:
        obs, inv, ast, fin, rev = OBSERVER, INVERSER, list(ASTUCES), FINIR, REVENIR
        if sujet in POINTE: ast = ast + ASTUCES_SUJET['pointe'] * 2
        if sujet == 'cube_filaire': ast = ast + ASTUCES_SUJET['cube_filaire'] * 2
    # le premier pas dit le sens (le plus souvent) : c'est le point de départ du défi
    plan = [obs[0] if r.random() < 0.45 else r.choice(obs), r.choice(inv)]
    plan += r.sample([a for a in ast], 2 if nombre >= 6 else 1)
    plan.append(r.choice(rev))
    if nombre >= 7: plan.insert(4, r.choice([x for x in inv if x not in plan]))
    plan.append(r.choice(fin))
    vus = []; out = []
    for p in plan:
        if p in vus: continue
        vus.append(p); out.append(remplir(p, sujet, sens, verbe))
    return out


def accroche(graine, famille):
    r = random.Random(graine * 104729 + 3)
    return r.choice(ACCROCHES_ANNEAU + ACCROCHES[:4] if famille == 'anneau' else ACCROCHES)


if __name__ == '__main__':
    B = banque(); print(len(B), 'phrases de défi,', len(ACCROCHES) + len(ACCROCHES_ANNEAU), 'accroches')
    for g in range(3): print(suite(g, 'cone', 'tourne', 1)); print(suite(g, 'girafe', 'anneau', -1, 'marche'))
