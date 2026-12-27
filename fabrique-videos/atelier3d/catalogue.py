"""Le répertoire de Clap (kit/outils/objets.json) : tout ce que ses styles savent montrer en relief, avec les mots français qui
servent à le trouver. outils/objets.py cherche dedans ; un test (tests/clap-334-objets-chercher.test.ts) vérifie qu'il dit
exactement ce que le moteur sait dessiner, ni plus, ni moins.

  python3 fabrique-videos/atelier3d/catalogue.py        (écrit kit/outils/objets.json)

Les 1 800 objets en 3D viennent de objets-fr.json (objets_fr.py) ; le reste est écrit ici, à la main : « nom du moteur » : « ce que
c'est | les autres mots qui y mènent »."""
import json, pathlib, re

ICI = pathlib.Path(__file__).resolve().parent
KIT = ICI.parent / 'kit'

# les pièces du décor sculpté (moteur/src/pieces-pate*.tsx) : <PiecePate nom="…" />
PIECES = {
    'arbre': 'arbre | chêne, feuillu, tilleul, parc, forêt', 'sapin': 'sapin | conifère, pin, épicéa, forêt, noël',
    'palmier': 'palmier | cocotier, plage, tropiques, île', 'arbre_mort': 'arbre mort | arbre sans feuilles, hiver, branches nues, peur',
    'buisson': 'buisson | arbuste, haie, bosquet', 'herbe': "touffe d'herbe | gazon, pelouse, prairie", 'fleurs': 'fleurs | massif, jardin, marguerite, pré',
    'champignon': 'champignon | amanite, sous-bois', 'rocher': 'rocher | pierre, caillou, roche, bloc', 'cactus': 'cactus | désert, plante grasse',
    'souche': "souche d'arbre | tronc coupé, bûcheron", 'roseaux': 'roseaux | mare, étang, marais, joncs', 'corail': 'corail | récif, fond marin',
    'algue': 'algues | varech, fond marin, océan', 'nuage': 'nuage | ciel, météo', 'soleil': 'soleil | jour, été, beau temps',
    'lune': 'pleine lune | lune, nuit, astre', 'croissant': 'croissant de lune | lune, nuit', 'etoile': 'étoile | ciel, nuit',
    'maison': 'maison | pavillon, villa, chez soi', 'maison_ancienne': 'maison ancienne | colombages, chaumière, moyen âge, village',
    'immeuble': 'immeuble | bâtiment, tour, appartements, ville', 'boutique': 'boutique | magasin, commerce, vitrine, échoppe, boulangerie',
    'immeuble_ancien': 'immeuble ancien | haussmannien, paris, façade', 'eglise': 'église | clocher, chapelle, village', 'chateau': 'château | château fort, donjon, tours, moyen âge',
    'reverbere': 'réverbère | lampadaire de rue, éclairage, lanterne de rue', 'banc': 'banc public | banc, parc, square', 'panneau': 'panneau en bois | pancarte, écriteau, direction',
    'feu_tricolore': 'feu tricolore | feu rouge, feu vert, signalisation, carrefour', 'voiture': 'voiture | auto, automobile, véhicule', 'train': 'wagon à quai | train, rame, métro, tramway, voyage', 'barriere': 'barrière en bois | clôture, palissade, enclos',
    'muret': 'muret | mur de pierre, petit mur', 'puits': "puits | eau, seau, margelle", 'tente': 'tente | camping, bivouac, campement',
    'barque': 'barque | bateau, canot, chaloupe, rame', 'voilier': 'voilier | bateau, navire, voile, mer', 'fusee': 'fusée | espace, lancement, astronaute',
    'tonneau': 'tonneau | barrique, fût, baril, vin', 'caisse': 'caisse en bois | cageot, marchandise', 'coffre': 'coffre au trésor | malle, trésor, pirate',
    'echelle': 'échelle | escabeau, monter', 'canape': 'canapé | sofa, divan, salon', 'fauteuil': 'fauteuil | siège, salon', 'lit': 'lit | chambre, dormir, matelas',
    'table': 'table | salle à manger, repas', 'table_basse': 'table basse | salon', 'chaise': 'chaise | siège, assise', 'tabouret': 'tabouret | siège, bar',
    'armoire': 'armoire | penderie, garde-robe, meuble', 'commode': 'commode | tiroirs, meuble', 'bibliotheque': 'bibliothèque | livres, rayonnage, meuble',
    'etagere': 'étagère | rayon, planche, meuble', 'cadre': 'cadre | tableau, portrait, peinture, photo au mur', 'horloge': 'horloge murale | pendule, heure, temps',
    'fenetre': 'fenêtre | vitre, carreau', 'porte': 'porte | entrée, seuil', 'tapis': 'tapis | moquette, sol', 'lampadaire': 'lampadaire de salon | lampe sur pied, luminaire',
    'lampe': 'lampe de chevet | lampe de table, luminaire, abat-jour', 'suspension': 'suspension | lustre, plafonnier, luminaire', 'plante': 'plante en pot | plante verte, feuillage',
    'cheminee': 'cheminée | âtre, foyer, feu', 'television': 'télévision | télé, téléviseur, écran', 'miroir': 'miroir | glace, reflet', 'bougie': 'bougie | chandelle, bougeoir, flamme',
    'cuisine': 'meuble de cuisine | plan de travail, évier, cuisinière', 'hotte': 'hotte de cuisine | aspiration', 'placard': 'placard mural | rangement, meuble haut',
    'frigo': 'réfrigérateur | frigo, frigidaire, froid', 'casserole': 'casserole | marmite, cuisson, faitout', 'baignoire': 'baignoire | bain, salle de bain',
    'lavabo': 'lavabo | évier, robinet, salle de bain', 'bureau': 'bureau | table de travail, meuble', 'ordinateur': 'ordinateur | pc, écran, clavier, informatique',
    'ecran_titre': 'grand écran | présentation, projection, titre', 'tableau_noir': 'tableau noir | école, classe, craie', 'pupitre': "pupitre d'écolier | école, classe, élève",
    'fiole': 'fiole | potion, poison, laboratoire, erlenmeyer', 'ballon': 'ballon de chimie | laboratoire, verrerie, expérience', 'eprouvettes': 'éprouvettes | tubes à essai, laboratoire, analyse',
    'microscope': 'microscope | laboratoire, science, loupe', 'engrenage': 'engrenage | rouage, mécanisme, machine', 'etabli': 'établi | atelier, bricolage, menuisier',
    'outils': "panneau d'outils | marteau, scie, clé, atelier, bricolage", 'carton': 'carton | boîte, colis, déménagement', 'papiers': 'pile de papiers | dossier, documents, feuilles',
    'globe': 'globe terrestre | mappemonde, géographie, terre, monde', 'telephone_ancien': 'téléphone ancien | téléphone à cadran, combiné, vintage', 'coffre_fort': 'coffre-fort | banque, argent, sécurité',
    'colonne': 'colonne antique | temple, grèce, rome, pilier', 'statue': 'statue | sculpture, buste, musée, monument', 'trone': 'trône | roi, reine, royauté', 'banniere': 'bannière | étendard, drapeau, blason',
    'rideau': 'rideau de scène | théâtre, spectacle', 'projecteur': 'projecteur | spot, scène, spectacle, lumière', 'pupitre_juge': 'bureau du juge | tribunal, justice, procès, marteau',
    'vitrine': 'vitrine de musée | exposition, musée, verre', 'etal': 'étal de marché | stand, marchand, fruits, légumes', 'comptoir': 'comptoir | bar, accueil, magasin, caisse',
    'grille': 'grille en fer | prison, cellule, barreaux, portail', 'piano': 'piano | musique, clavier, instrument', 'fontaine': 'fontaine | eau, place, bassin', 'caisse_enregistreuse': 'caisse enregistreuse | magasin, argent, payer',
}
# les décors sculptés (decors-pate*.tsx) : <DecorPate nom="…" />
DECORS = {
    'campagne': 'campagne | collines, champ, prairie, nature, pré', 'foret': 'forêt | bois, sous-bois, arbres', 'montagne': 'montagne | sommet, alpes, neige, pic', 'desert': 'désert | dunes, sable, sahara',
    'savane': 'savane | afrique, brousse, safari', 'plage': 'plage | bord de mer, sable, vacances', 'mer': 'pleine mer | océan, large, vagues, eau', 'fond_marin': 'fond de la mer | sous l’eau, océan, plongée, récif',
    'espace': 'espace | étoiles, cosmos, planète, galaxie', 'banquise': 'banquise | glace, pôle, arctique, antarctique, iceberg', 'ferme': 'ferme | grange, champ, paysan, élevage', 'jardin': 'jardin | pelouse, potager, dehors',
    'village': 'village | place, clocher, maisons', 'rue': 'rue | trottoir, ville, route', 'ville': 'grande ville | immeubles, gratte-ciel, métropole', 'marche': 'marché | étals, place, commerce', 'gare': 'quai de gare | gare, quai, station, voie, train, métro',
    'chateau': 'cour du château | château fort, moyen âge, remparts', 'salon': 'salon | séjour, maison, canapé', 'cuisine': 'cuisine | maison, cuisiner', 'chambre': 'chambre | lit, dormir, nuit',
    'salle_de_bain': 'salle de bain | douche, bain, toilettes, lavabo', 'bureau': 'bureau | entreprise, travail, open space', 'classe': 'salle de classe | école, collège, lycée, cours', 'labo': 'laboratoire | science, chimie, recherche',
    'atelier': 'atelier | garage, bricolage, artisan', 'usine': 'usine | industrie, chaîne, production, machines', 'musee': 'musée | exposition, galerie', 'theatre': 'théâtre | scène, spectacle, opéra, rideau rouge',
    'tribunal': 'tribunal | justice, procès, cour, juge', 'palais': 'palais | salle du trône, roi, reine, royauté', 'taverne': 'taverne | auberge, bar, saloon, bistrot', 'chaumiere': 'chaumière | intérieur ancien, paysan, moyen âge, cheminée',
    'prison': 'prison | cellule, cachot, détenu', 'cave': 'cave | sous-sol, tonneaux, vin', 'grenier': 'grenier | combles, vieux objets, poussière', 'grotte': 'grotte | caverne, préhistoire', 'studio': 'studio de tournage | plateau, télévision, caméra', 'magasin': 'magasin | supermarché, boutique, rayons, épicerie',
}
# l'eau, qui se pose DEVANT celui qui est dedans (decors-pate.tsx)
EAUX = {'EauPate': 'eau | piscine, rivière, lac, étang, fleuve, bain, baignade, nager, nageur, plonger, vagues, inondation, crue, mer, océan'}
# les décors propres à chaque style, à la place des précédents
SALLES_OBJETS = {
    'cuisine': 'cuisine | maison', 'salle_de_bain': 'salle de bain | lavabo, miroir, toilette', 'chambre': 'chambre | lit, dormir', 'salon': 'salon | séjour, canapé', 'bureau': 'bureau | travail, ordinateur', 'placard': 'placard | étagère, rangement',
    'frigo': "intérieur du frigo | réfrigérateur, froid", 'classe': 'salle de classe | école', 'magasin': 'magasin | boutique, supermarché, rayons', 'jardin': 'jardin | dehors, pelouse', 'atelier': 'atelier | garage, bricolage', 'pluie': 'rue sous la pluie | dehors, orage, mauvais temps',
    'piscine': 'piscine | bord de la piscine, bassin, nager, vacances, été', 'baignoire': 'baignoire | bain, bain moussant, salle de bain', 'douche': 'douche | se laver, se doucher, eau qui coule', 'plage': 'plage | bord de mer, sable, vacances, été',
    'studio': 'studio coloré | fond uni, sans décor',
}
MURS_ASTUCE = {
    'cuisine': 'plan de travail de cuisine | maison, cuisiner', 'eau': "bord de l'évier, salle de bain | carrelage, laver, lessive", 'atelier': 'établi | garage, bricolage, outils', 'jardin': 'table de jardin | dehors, plantes', 'uni': 'table simple, mur uni | sans décor',
}
PAPIERS = {
    'papier': 'feuille blanche | papier', 'cahier': "cahier d'écolier | école, lignes, carreaux", 'ardoise': 'ardoise | tableau noir, craie', 'kraft': 'papier kraft | carton, brun', 'nuit': 'papier bleu nuit | sombre, soir', 'rose': 'papier rose | doux, amour', 'plan': "plan d'architecte | bleu, mesures, ingénieur",
}
CARNETS = {'creme': 'carnet crème | dessin, croquis', 'aquarelle': "papier d'aquarelle | peinture, grain", 'kraft': 'papier kraft | brun, carton', 'bleu': 'papier bleu | ciel', 'nuit': 'papier noir, crayon blanc | nuit, étoiles'}
# les vingt objets modelés de « Les objets qui parlent » : ils ont leurs pièces à eux (le pain qui saute, la porte qui s'ouvre…)
OBJETS = {
    'grille_pain': 'grille-pain | toaster, tartine, pain grillé', 'tasse': 'tasse | mug, café, thé', 'bouilloire': 'bouilloire | eau chaude, thé', 'cafetiere': 'cafetière | café, machine à café, filtre', 'frigo': 'réfrigérateur | frigo, frigidaire',
    'micro_ondes': 'micro-ondes | four à micro-ondes, réchauffer', 'machine_a_laver': 'machine à laver | lave-linge, lessive, linge', 'chaussette': 'chaussette | bas, pied, linge', 'brosse_a_dents': 'brosse à dents | dents, dentifrice, hygiène',
    'poubelle': 'poubelle | ordures, déchets, corbeille', 'robinet': 'robinet | eau, évier, mitigeur', 'seche_cheveux': 'sèche-cheveux | cheveux, coiffeur', 'ampoule': 'ampoule | lumière, électricité, idée', 'reveil': 'réveil | réveille-matin, sonnerie, heure',
    'parapluie': 'parapluie | pluie, averse', 'aspirateur': 'aspirateur | ménage, poussière', 'fer_a_repasser': 'fer à repasser | repassage, linge, vêtement', 'telecommande': 'télécommande | télé, zapper, zapette', 'oreiller': 'oreiller | coussin, traversin, dormir', 'radiateur': 'radiateur | chauffage, chaleur, chaud',
}
# les vrais objets photographiés de « L'astuce » : ils se remplissent, s'ouvrent, mûrissent, se versent
ASTUCES = {
    'Bocal': 'bocal | pot en verre, conserve, confiture', 'Oeuf': 'œuf | coquille, jaune, œuf dur', 'Coquilles': "coquilles d'œuf | œuf cassé", 'Avocat': 'avocat | guacamole', 'Banane': 'banane | fruit', 'PommeAstuce': 'pomme | fruit', 'Citron': 'citron | agrume, jus',
    'VerreAstuce': "verre d'eau | verre, boisson", 'Casserole': 'casserole | cuisson, ébullition', 'SacPapier': 'sac en papier | sachet, sac', 'Cuillere': 'cuillère | couvert', 'Saliere': 'salière | sel', 'Bouteille': 'bouteille | vinaigre, huile, liquide', 'Bol': 'bol | saladier, récipient', 'Poele': 'poêle | cuisson, friture',
    'Planche': 'planche à découper | couper, bois', 'Etagere': 'étagère | rangement, rayon',
}
# les neuf modèles du corps en coupe de « Le pourquoi du quotidien »
CORPS = {
    'PeauCoupe': 'peau en coupe | épiderme, derme, poil, pore, chair de poule, sueur', 'DoigtCoupe': 'doigt en coupe | ongle, bout du doigt, fripé', 'OeilCoupe': 'œil en coupe | rétine, pupille, larme, vue, iris', 'TeteCoupe': 'tête en coupe | cerveau, nez, gorge, sinus, crâne',
    'BusteCoupe': 'buste en coupe | poumons, cœur, estomac, diaphragme, ventre, hoquet', 'OreilleCoupe': 'oreille en coupe | tympan, oreille interne, son, équilibre', 'MuscleNerf': 'muscle et nerf | crampe, contraction, réflexe', 'Articulation': 'articulation | genou, os, craquer, coude, doigt', 'MainOuverte': 'main ouverte | paume, doigts, peau',
}
# les dessins prêts de « Le dessin qui prend vie »
CROQUIS = {
    'PapillonVolDv': 'papillon | monarque, ailes, insecte', 'ChenilleDv': 'chenille | larve, insecte', 'ChrysalideDv': 'chrysalide | cocon, métamorphose', 'SapinDv': 'sapin | conifère, arbre', 'MontagnesDv': 'montagnes | sommets, alpes', 'SoleilDv': 'soleil | jour', 'NuageDv': 'nuage | ciel', 'OiseauDv': 'oiseau | vol, mouette', 'MerDv': 'mer | vagues, océan',
    'ArbreDv': 'arbre | chêne, feuillu', 'FleurDv': 'fleur | pétales', 'MaisonDv': 'maison | village', 'BateauDv': 'bateau | voilier, navire', 'LuneDv': 'lune | nuit', 'EtoileDv': 'étoile | nuit, ciel', 'CarteAmeriqueDv': "carte de l'Amérique du Nord | amérique, canada, mexique, états-unis, carte", 'CalendrierDv': 'calendrier | jours, date, mois',
}
# les lieux de nuit de « La vraie histoire qui fait peur » et ce que montre « Et si… » : de vrais modèles 3D photographiés
PEUR = {
    'Phare': 'phare | gardien, tour, lumière, côte', 'LunePeur': 'pleine lune | lune, nuit', 'MerPeur': 'mer de nuit | océan, vagues', 'MaisonPeur': 'maison hantée | manoir, maison abandonnée, fenêtre', 'ArbresMorts': 'arbres morts | forêt, branches, bois', 'RoutePeur': 'route la nuit | chemin, lampadaire', 'Cimetiere': 'cimetière | tombe, tombes, stèle, grille',
    'HorlogePeur': 'horloge ancienne | pendule, heure, minuit', 'TablePeur': 'table dressée | repas abandonné, chaise renversée, bougie', 'PiecePeur': 'pièce sombre | chambre, intérieur, bougie', 'Empreintes': 'empreintes | traces de pas, neige', 'BateauPeur': 'bateau fantôme | navire, épave, bateau', 'Corbeaux': 'corbeaux | oiseaux noirs', 'VaguePeur': 'vague géante | tempête, déferlante, lame',
}
ETSI = {
    'Terre': 'Terre | planète, globe, monde, planète bleue', 'Lune': 'Lune | astre, satellite', 'SoleilEtsi': 'Soleil | étoile, astre', 'Recif': 'récif de corail | corail, poissons, fond marin',
}
ASTRES = {'terre': 'Terre | planète, globe, monde', 'lune': 'Lune | satellite, astre', 'mars': 'Mars | planète rouge, planète', 'jupiter': 'Jupiter | planète géante, planète', 'soleil': 'Soleil | étoile, astre'}
# les lieux photographiés (moteur/src/lieux.tsx) qui se posent seuls : <Lieu nom="…" />
LIEUX = {
    'phare': 'phare sur son rocher | côte, gardien', 'phare-seul': 'phare | tour, côte', 'maison': 'maison ancienne | manoir', 'arbre-1': 'arbre mort | branches nues, hiver', 'arbre-2': 'arbre mort | branches nues', 'arbre-3': 'arbre mort | branches nues', 'arbre-4': 'arbre mort | branches nues', 'arbre-5': 'arbre mort | branches nues',
    'tombe-1': 'tombe | stèle, cimetière', 'tombe-2': 'tombe | croix, cimetière', 'tombe-3': 'tombe | stèle, cimetière', 'tombe-4': 'tombe | stèle, cimetière', 'tombe-5': 'tombe | stèle, cimetière', 'tombe-6': 'tombe | stèle, cimetière', 'tombe-7': 'tombe | stèle, cimetière', 'grille': 'grille de cimetière | portail, fer forgé', 'pilier': 'pilier de pierre | portail, entrée',
    'lampadaire': 'lampadaire de rue | réverbère', 'horloge': 'horloge ancienne | pendule', 'table': 'table dressée | repas', 'piece': 'pièce sombre | intérieur', 'bateau': 'bateau ancien | navire, épave', 'voilier': 'voilier | bateau, voile', 'lisiere': 'lisière de forêt | arbres, bois', 'route': 'route | chemin, bitume', 'route-neige': 'route enneigée | hiver, neige',
    'sol-herbe': "sol d'herbe | pré, prairie", 'sol-foret': 'sol de forêt | feuilles mortes', 'sol-neige': 'sol enneigé | neige, hiver', 'sol-lune': 'sol de la Lune | cratères, régolithe', 'plage': 'plage | sable, bord de mer', 'gorgone': 'gorgone | corail, fond marin', 'algue-1': 'algue | varech, fond marin', 'algue-2': 'algue | varech, fond marin', 'collines': 'collines | campagne, relief', 'rive': 'rive | berge, bord de l’eau', 'recif': 'récif de corail | corail, fond marin', 'recif-loin': 'récif au loin | corail, fond marin',
}
# les signes dessinés d'un trait du « Graphique animé » (ICONES) et des bonshommes (PICTOS_BH)
ICONES = {
    'coche': 'coche | oui, validé, juste', 'croix': 'croix | non, faux, erreur', 'fleche': 'flèche | direction, suite', 'coeur': 'cœur | amour, santé', 'eclair': 'éclair | électricité, énergie, rapide', 'horloge': 'horloge | temps, heure', 'maison': 'maison | logement, chez soi', 'etoile': 'étoile | favori, note', 'loupe': 'loupe | chercher, recherche', 'ampoule': 'ampoule | idée, lumière', 'cible': 'cible | objectif, but',
    'globe': 'globe | monde, terre, internet', 'cadenas': 'cadenas | sécurité, verrou, mot de passe', 'euro': 'euro | argent, prix', 'graphe': 'graphique | courbe, statistiques', 'oeil': 'œil | voir, regard, vue', 'cloche': 'cloche | alerte, notification', 'fusee': 'fusée | espace, lancement', 'feuille': 'feuille | nature, écologie, plante', 'goutte': 'goutte | eau, liquide', 'soleil': 'soleil | jour, chaleur', 'lune': 'lune | nuit, sommeil', 'nuage': 'nuage | météo, ciel', 'personne': 'personne | humain, habitant, utilisateur', 'groupe': 'groupe | foule, population, équipe',
    'telephone': 'téléphone | smartphone, mobile, appel', 'message': 'message | bulle, discussion, sms', 'avion': 'avion | vol, voyage', 'livre': 'livre | lecture, savoir', 'calendrier': 'calendrier | date, jour, mois', 'panier': 'panier | courses, achat', 'camion': 'camion | livraison, transport', 'feu': 'feu | flamme, chaleur, incendie', 'alerte': 'alerte | attention, danger', 'question': "point d'interrogation | question, doute", 'musique': 'musique | note, son', 'cerveau': 'cerveau | pensée, mémoire', 'atome': 'atome | science, physique', 'cadeau': 'cadeau | surprise, anniversaire', 'carte': 'carte | plan, trajet', 'epingle': 'épingle de carte | lieu, adresse', 'tasse': 'tasse | café, thé', 'pomme': 'pomme | fruit, alimentation',
}
PICTOS = {
    'coeur': 'cœur | amour', 'cerveau': 'cerveau | pensée', 'ampoule': 'ampoule | idée', 'horloge': 'horloge | heure, temps', 'reveil': 'réveil | sonnerie', 'loupe': 'loupe | chercher', 'eclair': 'éclair | électricité', 'goutte': 'goutte | eau', 'etoile': 'étoile', 'soleil': 'soleil | jour', 'nuage': 'nuage | ciel', 'maison': 'maison', 'terre': 'Terre | monde, planète', 'telephone': 'téléphone | smartphone', 'livre': 'livre | lecture', 'euro': 'euro | argent', 'argent': 'argent | billets, monnaie',
    'interrogation': "point d'interrogation | question", 'exclamation': "point d'exclamation | attention", 'poumons': 'poumons | respiration', 'estomac': 'estomac | ventre, digestion', 'os': 'os | squelette', 'dent': 'dent', 'microbe': 'microbe | bactérie, virus', 'fusee': 'fusée | espace', 'arbre': 'arbre', 'cafe': 'café | tasse', 'lit': 'lit | dormir', 'cadenas': 'cadenas | sécurité', 'pizza': 'pizza', 'feu': 'feu | flamme', 'zzz': 'sommeil | dormir, ronfler', 'oeil': 'œil | voir', 'note': 'note de musique | musique', 'sablier': 'sablier | temps, attente', 'thermometre': 'thermomètre | fièvre, température', 'batterie': 'batterie | énergie, pile', 'pomme': 'pomme | fruit', 'verre': "verre d'eau | boire", 'bulles': 'bulles | gaz, savon', 'cible': 'cible | objectif',
}
# les scènes en couleurs du jeu des différences (« Trouve l'intrus »)
SCENES = {'plage': 'plage | sable, mer', 'prairie': 'prairie | campagne, champ', 'nuit': 'nuit | ciel étoilé, soir', 'cuisine': 'cuisine | maison', 'espace': 'espace | étoiles, planètes', 'fondmarin': 'fond marin | océan, sous l’eau'}

GENRES = {'piece': PIECES, 'decor': DECORS, 'eau': EAUX, 'salle': SALLES_OBJETS, 'mur': MURS_ASTUCE, 'papier': PAPIERS, 'carnet': CARNETS, 'objet': OBJETS, 'astuce': ASTUCES, 'corps': CORPS, 'croquis': CROQUIS, 'peur': PEUR, 'etsi': ETSI, 'astre': ASTRES, 'lieu': LIEUX, 'icone': ICONES, 'picto': PICTOS, 'scene': SCENES}

def couper(d):
    """« ce que c'est | mot, mot » → [ce que c'est, [mot, mot]]"""
    t, _, m = d.partition('|')
    return [t.strip(), [x.strip() for x in m.split(',') if x.strip()]]

# des mots de tous les jours que la liste officielle des émojis ne connaît pas (elle dit « cartable », pas « sac à dos d'école »), ou qu'elle
# donne d'abord à autre chose (« bière » : la racine de gingembre avant la chope). Écrits « +mot » dans le fichier : ils passent devant.
# « ~mot » : la chose la plus proche, quand la vraie n'existe pas ; l'outil la propose sans dire que c'est elle
EN_PLUS = {
    '🏮': 'lanterne, lampion, lampe', '🚦': 'feu rouge, feu tricolore, signalisation', '🚥': 'feu rouge, feu tricolore', '🧯': 'extincteur, incendie', '🗿': 'statue, île de pâques, moaï', '🛸': 'soucoupe volante, ovni, extraterrestre', '🧻': 'papier toilette, rouleau, pq', '🚽': 'toilettes, wc, cuvette', '🧽': 'éponge, vaisselle, ménage',
    '🔦': 'lampe torche, lampe de poche', '🕯️': 'bougie, chandelle', '🗝️': 'vieille clé, clé ancienne, secret', '⚰️': 'cercueil, enterrement, mort', '🧳': 'valise, bagage, voyage', '🪑': 'chaise, siège', '🛋️': 'canapé, sofa', '🪟': 'fenêtre, vitre', '🚪': 'porte, entrée', '🛁': 'baignoire, bain', '🚿': 'douche, pommeau', '🪠': 'ventouse, déboucher',
    '🧴': 'crème, lotion, shampoing, gel douche', '🧼': 'savon, laver', '🪥': 'brosse à dents', '🧦': 'chaussettes', '👓': 'lunettes', '📺': 'télévision, télé', '☎️': 'téléphone fixe, téléphone ancien', '📱': 'téléphone, smartphone, portable', '💻': 'ordinateur portable, ordinateur, pc', '🖨️': 'imprimante', '🔋': 'pile, batterie', '💡': 'ampoule, idée', '🥄': 'cuillère', '🍴': 'couverts, fourchette, couteau',
    '🔪': 'couteau de cuisine, couteau', '🏺': 'amphore, vase, poterie, antiquité', '🧂': 'sel, salière', '🫖': 'théière, thé', '🍳': 'poêle, œuf au plat', '🥘': 'casserole, plat, paella', '🧊': 'glaçon, glace, froid', '🌡️': 'thermomètre, température, fièvre', '⚓': 'ancre, bateau, port', '🚢': 'paquebot, bateau, navire, titanic', '⛵': 'voilier, bateau', '🏰': 'château, château fort', '🏯': 'château japonais',
    '🗼': 'tour, tour de tokyo', '🗽': 'statue de la liberté, new york', '⛪': 'église, chapelle', '🏛️': 'temple, monument, bâtiment antique, banque', '🏠': 'maison', '🏚️': 'maison abandonnée, maison en ruine', '🏭': 'usine, industrie', '🏥': 'hôpital', '🏫': 'école, collège, lycée', '🚀': 'fusée, espace', '🛰️': 'satellite', '🔭': 'télescope, lunette astronomique', '🔬': 'microscope', '🧪': 'éprouvette, tube à essai, chimie',
    '💣': 'bombe, explosif', '🧨': 'pétard, dynamite', '🗡️': 'épée, dague, poignard', '⚔️': 'épées, combat, bataille, duel', '🛡️': 'bouclier, chevalier', '👑': 'couronne, roi, reine', '💎': 'diamant, joyau, pierre précieuse', '🪙': "pièce de monnaie, pièce d'or, argent", '💶': 'billets, euros, argent', '📜': 'parchemin, vieux document, traité', '✉️': 'enveloppe, lettre, courrier', '📦': 'carton, colis, boîte',
    '🎈': 'ballon de baudruche, ballon', '⚽': 'ballon de foot, football, ballon', '🎁': 'cadeau, paquet', '🧸': 'ours en peluche, nounours, doudou, peluche', '🎭': 'masques de théâtre, théâtre', '🦖': 'tyrannosaure, t-rex, dinosaure', '🦕': 'dinosaure, diplodocus', '👻': 'fantôme, revenant', '💀': 'crâne, tête de mort, squelette', '☠️': 'tête de mort, pirate, poison', '🧟': 'zombie, mort-vivant', '🧛': 'vampire, dracula',
    '🤖': 'robot, intelligence artificielle', '👽': 'extraterrestre, alien', '🧠': 'cerveau', '🫀': 'cœur (organe), cœur humain', '🫁': 'poumons, respiration', '🦷': 'dent', '🦴': 'os', '👁️': 'œil, regard', '👂': 'oreille', '👃': 'nez', '👅': 'langue', '🦠': 'microbe, bactérie, virus', '💊': 'pilule, médicament, gélule, cachet', '💉': 'seringue, vaccin, piqûre', '🩹': 'pansement, sparadrap', '🌋': 'volcan, éruption', '🏝️': 'île déserte, île', '🏔️': 'montagne, sommet', '🌪️': 'tornade, ouragan',
    '⛈️': 'orage, tempête', '🌊': 'vague, mer, tsunami', '🔥': 'feu, flamme, incendie', '🌳': 'arbre, chêne', '🌲': 'sapin, conifère', '🌴': 'palmier', '🍄': 'champignon', '🍞': 'pain, pain de mie, tranche de pain', '🥖': 'baguette, pain', '🧀': 'fromage', '🍫': 'chocolat', '🍬': 'bonbon', '🍿': 'pop-corn, cinéma', '🧋': 'thé aux perles, bubble tea', '🚗': 'voiture, auto', '🚕': 'taxi', '🚌': 'bus, autocar', '🚲': 'vélo, bicyclette', '🏍️': 'moto', '✈️': 'avion', '🚁': 'hélicoptère', '🚂': 'train à vapeur, locomotive', '🚜': 'tracteur', '⏰': 'réveil, réveille-matin', '⌛': 'sablier, temps', '⏱️': 'chronomètre, chrono', '🧭': 'boussole', '🗺️': 'carte du monde, carte au trésor', '🔒': 'cadenas, fermé', '⚖️': 'balance, justice', '🧲': 'aimant', '🔨': 'marteau', '🪓': 'hache', '⛏️': 'pioche', '🪚': 'scie', '🔧': 'clé à molette, clé anglaise', '🔩': 'boulon, vis, écrou', '🪣': 'seau', '🧹': 'balai', '🧺': 'panier à linge, corbeille, panier', '🗑️': 'poubelle, corbeille', '🎒': "sac à dos, cartable, sac d'école", '🩰': 'chaussons de danse, danse classique', '🐤': 'poussin, canard en plastique, canard de bain', '🦆': 'canard, colvert',
    '🍺': 'bière, chope', '🥛': 'lait, verre de lait', '🍰': 'gâteau, part de gâteau', '🎂': "gâteau d'anniversaire, gâteau", '🍊': 'orange, mandarine', '🪢': 'corde, nœud, ~lasso', '♟️': 'échecs, pion', '🌧️': 'pluie, averse', '💧': "goutte d'eau, eau, goutte", '🩸': 'sang, goutte de sang', '❤️': 'cœur, amour', '❄️': 'neige, flocon, froid', '🎩': 'chapeau, haut-de-forme, magicien',
    '👞': 'chaussure, soulier', '👟': 'basket, chaussure de sport, chaussure', '🧑‍🌾': 'paysan, agriculteur, fermier', '✋': 'main, stop', '🪐': 'planète, saturne', '🍷': 'vin, verre de vin', '🍾': 'bouteille, champagne', '🎣': 'canne à pêche, pêche, pêcheur', '🛖': 'cabane, hutte, case', '🫙': 'bocal, pot de confiture, confiture', '🧑‍🔬': 'scientifique, savant, chercheur, laborantin',
    '🥷': 'cambrioleur, voleur, ninja', '🤿': 'plongeur, masque et tuba', '🤠': 'cow-boy', '🪖': 'casque militaire, casque de soldat', '💂': 'garde royal, soldat, sentinelle', '💰': "sac d'argent, argent, butin", '🧱': 'briques, mur de briques', '🥃': 'verre, whisky', '➡️': 'flèche', '🍃': 'feuilles, feuille, vent', '📮': 'boîte aux lettres, facteur', '🇺🇸': 'drapeau américain, états-unis, amérique',
    '🇬🇧': 'drapeau britannique, grande-bretagne', '🤴': 'roi, prince', '👸': 'reine, princesse', '🐻': 'ours', '🍔': 'burger, hamburger', '🍖': 'viande, ~jambon', '🐦': 'oiseau, ~pigeon, ~moineau, ~autruche', '🕊️': 'colombe, ~pigeon', '☄️': 'comète, météorite, astéroïde, météore', '🚇': 'métro, ~tunnel', '🥐': 'croissant, ~boulanger', '🧑‍🍳': 'cuisinier, ~boulanger, ~pâtissier',
    '⛺': 'tente, camping, ~tipi, ~igloo', '🧟‍♂️': 'zombie, ~momie', '🪨': 'rocher, pierre, caillou, ~lingot', '🛶': 'canoë, pirogue, ~radeau', '🚙': 'voiture, 4x4', '🎡': 'grande roue, fête foraine, ~moulin', '🧵': 'fil, bobine de fil', '🏄': 'surfeur', '📬': 'boîte aux lettres, courrier', '🛏️': 'lit', '🍽️': 'assiette, couverts, repas', '🧮': 'boulier, calcul', '🔌': 'prise électrique, prise, câble',
}

def main():
    from collections import OrderedDict
    fr = json.loads((ICI / 'objets-fr.json').read_text(encoding='utf-8'))
    liste = re.search(r'`([^`]+)`|"([^"]{2000,})"|\'([^\']{2000,})\'', (KIT / 'moteur/src/emo-liste.ts').read_text(encoding='utf-8'))
    codes = next(x for x in liste.groups() if x).split() if liste else []
    visages = set(re.findall(r"'([0-9a-f]{4,5}(?:-[0-9a-f]{4,5})*)'\s*:", (KIT / 'moteur/src/visages-objets.ts').read_text(encoding='utf-8')))
    emo, pris = [], {c.replace('\ufe0f', ''): m for c, m in EN_PLUS.items()}
    vus = set()
    for code, v in fr.items():
        if codes and code not in codes: continue
        plus = [x.strip() for x in pris.get(v['e'].replace('\ufe0f', ''), '').split(',') if x.strip()]; vus.add(v['e'].replace('\ufe0f', ''))
        mots = list(OrderedDict.fromkeys([*(x if x[0] == '~' else '+' + x for x in plus), *(m for m in v['mots'] if m not in plus)]))
        emo.append([v['e'], v['nom'], mots, v['famille'], 1 if v.get('parle') else 0])
    perdus = [c for c in pris if c not in vus]
    if perdus: raise SystemExit(f'mots en plus pour des émojis sans objet en 3D : {" ".join(perdus)}')
    L = ['{"note": "Fabriqué par fabrique-videos/atelier3d/catalogue.py : ne pas modifier à la main.",', '"genres": {']
    noms = list(GENRES)
    for i, g in enumerate(noms):
        E = list(GENRES[g].items())
        L.append(f'"{g}": {{')
        L += [json.dumps(n) + ': ' + json.dumps(couper(d), ensure_ascii=False) + (',' if k < len(E) - 1 else '') for k, (n, d) in enumerate(E)]
        L.append('}' + (',' if i < len(noms) - 1 else ''))
    # les morceaux de lieux (la lanterne du phare, chaque image de la vague…) : ils existent, mais ne se cherchent pas avec un mot
    lieux = re.findall(r"^\s*'?([\w-]+)'?: \{", (KIT / 'moteur/src/lieux-liste.ts').read_text(encoding='utf-8'), re.M)
    L += ['},', '"autres": ' + json.dumps({'lieu': [x for x in lieux if x not in GENRES['lieu']]}, ensure_ascii=False) + ',', '"emojis": [']
    L += [json.dumps(x, ensure_ascii=False) + (',' if k < len(emo) - 1 else '') for k, x in enumerate(emo)]
    L.append(']}')
    s = '\n'.join(L) + '\n'
    json.loads(s)
    (KIT / 'outils' / 'objets.json').write_text(s, encoding='utf-8')
    print(len(emo), 'objets en 3D,', sum(len(v) for v in GENRES.values()), 'autres choses ;', len(codes), 'fichiers,', len(visages), 'visages ;', len(s) // 1024, 'Ko')

if __name__ == '__main__': main()
