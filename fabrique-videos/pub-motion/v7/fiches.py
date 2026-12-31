"""Les dix ouvertures : le film qu'elles ouvrent, leur durée en images, les mots dits et les mots écrits (les mêmes)."""
MIL = ('Des milliers', 'd’euros par mois'); mil = ('des milliers', 'd’euros par mois')
# numéro -> film, images, voix, [(phrase, instant, phrases collées)], [(petites lignes, grandes lignes, début, fin, instants des grandes lignes, petite ligne dessous et son instant)]
FICHES = {
    2: ('palace', 123, 'w15', [('Ton voisin', .03, 0), ('Tu crois', 3.53, 0)], [(('TON VOISIN GAGNE PEUT-ÊTRE',), mil, -.5, 3.42, (.42, .92), ('AVEC DES VIDÉOS', 2.35)), (('TU CROIS',), ('qu’il te', 'le dirait ?'), 3.48, 99, (3.72, 3.95), None)]),
    4: ('palace', 123, 'w15', [('Toi', .03, 1), ('Eux', 2.42, 1)], [(('TOI, TU REGARDES CES VIDÉOS',), ('gratuitement',), -.5, 2.34, (1.15,), None), (('EUX, ELLES LEUR RAPPORTENT',), mil, 2.40, 99, (3.35, 3.90), None)]),
    8: ('palace', 113, 'w15', [("Elle a l'air", .03, 1), ('Pourtant', 1.86, 1)], [(('ELLE A L’AIR',), ('toute bête,', 'cette vidéo'), -.5, 1.80, (.25, 1.05), None), (('POURTANT, DES CHAÎNES', 'COMME ÇA GAGNENT'), mil, 1.86, 99, (3.10, 3.65), None)]),
    6: ('palace', 123, 'w15', [('Des gens', .03, 1)], [(('DES GENS GAGNENT',), mil, -.5, 2.74, (.60, 1.15), ('AVEC CES VIDÉOS', 1.90)), (('ET PERSONNE N’A JAMAIS VU',), ('leur visage',), 2.80, 99, (4.00,), None)]),
    3: ('demande', 110, 'w16', [('Des milliers', .02, 0), ('sans caméra', 1.54, 0), ('Tu y crois', 3.72, 1)], [((), MIL, -.3, 1.46, (-.3, .38), None), (('SANS CAMÉRA',), ('et sans montrer', 'sa tête'), 1.52, 3.66, (2.15, 2.85), None), ((), ('Tu y crois,', 'toi ?'), 3.70, 99, (3.70, 4.02), None)]),
    5: ('demande', 127, 'w16', [('Tu vois passer', .03, 0), ('Tu savais', 2.07, 0)], [(('TU VOIS PASSER CES VIDÉOS',), ('tous les soirs',), -.5, 2.0, (1.0,), None), (('TU SAVAIS QUE CERTAINES', 'CHAÎNES EN TIRENT'), (mil[0], mil[1] + ' ?'), 2.06, 99, (3.70, 4.40), None)]),
    7: ('demande', 93, 'w16', [('À ton avis', .03, 0), ('qui gagne', .87, 0)], [(('À TON AVIS, QUI GAGNE',), mil, -.5, 2.52, (1.0, 1.75), None), (('AVEC CES',), ('petites vidéos ?',), 2.58, 99, (2.85,), None)]),
    10: ('montre', 117, 'w17', [('Pendant que', .03, 0), ("d'autres gagnent", 1.88, 0)], [(('PENDANT QUE TU FAIS',), ('défiler', 'les vidéos,'), -.5, 1.80, (.55, 1.0), None), (('D’AUTRES GAGNENT',), mil, 1.86, 99, (2.35, 2.95), ('EN LES PUBLIANT', 3.70))]),
    1: ('montre', 90, 'w17', [('Est-ce que', .02, 0)], [(('EST-CE QUE TU SAIS COMMENT', 'CES VIDÉOS PEUVENT RAPPORTER'), (mil[0], mil[1] + ' ?'), -.5, 99, (1.75, 2.45), None)]),
    9: ('montre', 99, 'w17', [('Pourquoi', .02, 0), ("et d'autres", 2.55, 0)], [(('POURQUOI CERTAINES', 'CHAÎNES GAGNENT'), mil, -.5, 2.48, (1.10, 1.70), None), (('ET D’AUTRES,',), ('rien du tout ?',), 2.54, 99, (3.05,), None)]),
}
