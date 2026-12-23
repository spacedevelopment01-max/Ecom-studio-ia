"""Les mots qui font penser à chaque situation de la banque de sons, rangés par lieu (outils/bruitages.py --proposer et --situations).

3.33 : à chaque montage, Claude relisait les 230 situations une par une (21 000 signes) et en oubliait quand même : une montre à
gousset en gros plan sans son tic-tac. Clap lit maintenant ce qu'on voit dans chaque image et propose lui-même les bruits.
Une ligne par situation : « id: mots | autres mots ». « + » = les deux dans la même image, dans n'importe quel ordre ; « * » =
n'importe quelle fin (« tomb* » : tombe, tombent, tombé) ; sans étoile, le pluriel est compris. Sans mots : jamais proposée toute
seule (sons de jeu, déjà dans les formats, ou nuances d'une autre situation)."""
FAMILLES = {
    'la maison': '''
porte-claque: porte+claqu*
porte-grince: porte+grinc* | porte+entrouv* | porte+ouvr*
porte-frappe: porte+frapp* | porte+toqu* | toc toc
porte-bois-ferme: porte+ferm* | porte+referm*
porte-metal-couloir: porte+cellule | porte+blinde* | porte+prison | porte+coffre fort
porte-casier: casier | vestiaire
sonnette: sonnette | porte+sonn*
cle-serrure: serrure | cle+tourn* | verrou* | cadenas
tiroir: tiroir
parquet-grince: plancher+grinc* | plancher+craqu* | parquet
interrupteur: interrupteur | lumiere+allum* | lumiere+etein* | lampe+allum* | lampe+etein*
verre-brise: verre+bris* | verre+cass* | miroir+bris* | miroir+cass*
vitre-brise: vitre+bris* | vitre+cass* | vitre+expl* | fenetre+bris* | fenetre+cass* | carreau+cass*
vitre-traverse: vitre+travers* | vitrine+travers*
verre-colere: verre+lanc* | vaisselle+lanc*
verre-pietine: verre+march* | verre+pietin*
assiette-casse: assiette+cass* | assiette+bris* | vase+cass* | vase+bris* | vaisselle+cass*
fauteuil-bascule: fauteuil a bascule | chaise a bascule
robinet: robinet
baignoire: baignoire+rempli* | baignoire+eau
chasse-eau: chasse d eau | toilettes | latrine
tic-tac: horloge | pendule | montre a gousset | montre de poche | montre ronde | une montre | la montre | sa montre | cadran | metronome
reveil: reveil | reveille matin
''',
    'la cuisine et la table': '''
trinquer: trinqu* | verres+levent
verser-eau: vers*+eau | vers*+verre | vers*+jus | vers*+vin | vers*+the
verre-plastique: gobelet+vers*
goutte-verre: goutte+verre
bouchon: bouchon+saut* | bouchon+bouteille | champagne
bouilloire: bouilloire
friture: friture | friteuse | poele+cui* | huile bouillante | poele+gresill*
couverts: couverts | fourchette
couverts-assiette: assiette+mang* | assiette+couteau
couverts-tombent: couverts+tomb* | fourchette+tomb* | cuillere+tomb*
assiettes-choc: pile d assiettes | vaisselle
micro-ondes: micro ondes
micro-ondes-marche: micro ondes+tourn* | micro ondes+demarr*
couteau: couteau+planche | hache menu | hachoir
lame-tranche: tranch* | couteau+pain | couteau+viande | couteau+fruit
salade-coupe: salade+coup*
legume-dur: carotte+coup* | legume+coup*
verre-tape: verre+tint* | verre+discours
canette: canette+ouvr*
canette-tombe: canette+tomb* | canette vide
''',
    "le bureau et l'atelier": '''
vieux-telephone: vieux telephone | telephone a cadran | telephone+fil | combine | standard telephonique
telephone-vibre: telephone+vibr*
notification: notification | telephone+sonn* | smartphone+sonn*
photo: appareil photo | photographe | polaroid | flash+photo | prend* en photo
clavier: clavier
machine-ecrire: machine a ecrire | dactylo*
souris: clic de souris | souris d ordinateur
papier-froisse: papier+froiss* | lettre+froiss* | boule de papier | parchemin
stylo: stylo+ecri* | plume+ecri* | contrat+sign* | signature
rature: ratur*
dessin: crayon+dessin* | craie+dessin* | croquis+dessin* | esquisse
ciseaux: ciseaux
fermeture-eclair: fermeture eclair | braguette
crayon-tombe: crayon+tomb* | stylo+tomb*
cartes: jeu de cartes | cartes a jouer | poker | tarot
marteau: marteau+clou | marteau+tap* | clou+enfonc* | marteau
scie: scie | scier
perceuse: perceuse | visseuse
meuleuse: meuleuse | ponceuse
perforateur: marteau piqueur | perforateur
forge: forge | forgeron | enclume
machine: machine+tourn* | machine+pass* | machine+marche | usine | engrenage | rouage | automate
bois-choc: bois+cogn* | bois+tap* | coffre en bois+ferm*
bois-casse: bois+cass* | bois+bris* | planche+cass* | chaise+cass* | meuble+cass*
chaine: chaine+balanc* | chaines | enchain* | menotte* | boulet+chaine | chaine+cliquet* | chaine+montre
tondeuse-cheveux: tondeuse+cheveu* | rasoir electrique
radio: poste de radio | vieille radio | radio+gresill* | talkie walkie
electricite: electrocut* | decharge electrique | arc electrique | court circuit | etincelle* | bobine de tesla
laboratoire: laboratoire | eprouvette | fiole | potion | alambic
sac-plastique: sac plastique | sachet
allumette: allumette
briquet: briquet
''',
    "l'argent": '''
pieces: piece+tomb* | piece+pleu* | piece+debord* | pieces d or | monnaie | tirelire
piece-tombe: une piece+tomb* | une piece+lanc*
piece-roule: piece+roul* | pile ou face
caisse: caisse enregistreuse | caissier*
billets: billet+compt* | liasse
sac-pieces: sac+piece | bourse+piece | coffre+piece | tresor
''',
    'les gens et le corps': '''
pas-bois: pas+couloir | pas+plancher | escalier+mont* | escalier+descen*
pas-gravier: gravier | march*+chemin
pas-neige: neige+march* | neige+pas
pas-feuilles: foret+march* | feuilles mortes
pas-course: courent | en courant | s enfui* | poursui* | poursuite
pas-talons: talons
chute-sol: tomb*+par terre | tomb*+au sol | tomb*+du lit | trebuch* | evanoui* | s envole+lit
coup-poing: coup de poing | boxeur* | bagarre
claque: gifle* | une claque
applaudissements: applaudi* | ovation | public+debout
applaudir-peu:
applaudir-dehors:
applaudir-seul: seul+applaudi*
claquer-doigts: claqu*+doigts
coeur: coeur+bat* | battement*+coeur | pouls
moniteur-coeur: electrocardiogramme | moniteur cardiaque | reanimation | bloc operatoire
foule: foule | manifestation | marche bonde | emeute
stade: stade | supporters | tribunes
eau-enfant: enfant+baign* | enfant+piscine | pataug*
visqueux: boue | visqueu* | gluant* | slime | bave
diarrhee:
''',
    'les chocs': '''
impact-sourd: porte lourde | couvercle+ferm* | tombe lourd*
impact-fort: meteorite+frapp* | asteroide+frapp* | s ecrase au sol | percut*
chute-objet: livre+tomb* | statue+tomb* | etagere+tomb* | objet+tomb* | carton+tomb*
pierre-choc: pioche* | pierre+tomb* | pierre+cogn* | rocher+tomb* | eboulement | silex
accident-voiture: accident+voiture | voiture+percut* | collision+voiture | carambolage
explosion-loin: explosion | explos* | expl*+bombe | bombe+tomb* | detonation
feu-artifice: feu d artifice | feux d artifice
petard: petard
canon: canon
tir: coup de feu | pistolet | revolver | fusil+tir*
tir-sniper: sniper | tireur d elite
epee: epee+croise* | epee+combat* | epee+duel | escrime | chevalier+combat* | gladiateur*
epee-degaine: epee+degain* | epee+sort*
couteau-degaine: couteau+sort* | poignard
coup-lame: sabre+coup* | sabre+tranch* | katana
tremblement: tremblement de terre | seisme | sol+trembl* | terre+trembl*
''',
    'la nature et le temps': '''
vent: vent | courant d air
vent-fort: tempete | ouragan | tornade | blizzard | cyclone
pluie: pluie | il pleut | averse | parapluie
pluie-toit: pluie+toit
pluie-vitre: pluie+vitre | pluie+fenetre
tonnerre: foudre | tonnerre | eclair+ciel
tonnerre-loin: orage+loin
orage: orage
vagues: vague* | plage | bord de mer | tsunami | littoral
riviere: riviere | fleuve | ruisseau | torrent
cascade: cascade | chute d eau
foret: foret | sous bois
nuit: grillon | nuit+campagne | nuit+tente
jungle: jungle | foret tropicale | amazonie
branche: branche+cass* | branche+craqu*
arbre-tombe: arbre+tomb* | arbre+abatt* | bucheron*
glace-craque: glace+craqu* | banquise | iceberg | glacier | lac gele
volcan: volcan | eruption | lave | magma
feu: feu de camp | cheminee+feu | flamme* | incendie | torche | bucher | brul*
plouf: plonge* | eau+tomb* | eau+saut* | mer+tomb*
goutte: goutte+tomb* | stalactite | fuite d eau
bulles: sous l eau | sous marin* | plongeur* | aquarium | scaphandr*
poisson-eau: poisson+saut* | poisson+fretill*
''',
    'les animaux': '''
oiseaux: oiseau* | moineau* | rossignol | merle | mesange
corbeau: corbeau* | corneille
hibou: hibou* | chouette effraie | chouette hulotte
mouette: mouette | goeland
coq: coq
poule: poule | poulailler
chien: chien | chiot
chien-grogne: chien+grogn* | molosse
chat: chat | chaton
chat-ronronne: chat+ronronn* | chat+dort | chat+caress*
cheval: cheval | poney
cheval-galop: cheval+galop* | cavalier | cow boy
chevaux-galop: chevaux+galop* | cavalerie | diligence | caleche
vache: vache | taureau* | bison
veau: veau
mouton: mouton | brebis | agneau* | chevre
cochon: cochon | porc | sanglier
canard: canard
grenouille: grenouille | crapaud
loup: loup
lion: lion | tigre | fauve
elephant: elephant | mammouth
singe: singe | gorille | chimpanze | orang outan
serpent: serpent | vipere | cobra | python | crotale
abeille: abeille | ruche | bourdon | guepe | frelon
mouche: mouche
moustique: moustique
baleine: baleine | cachalot
dinosaure: dinosaure | tyrannosaure | t rex | velociraptor | dragon
''',
    'les transports': '''
voiture-moteur: voiture+demarr* | moteur+demarr*
voiture-passe: voiture+pass* | voiture+route | voiture+fonc*
voiture-dedans: volant | tableau de bord | conduit+voiture
klaxon: klaxon*
klaxons-bouchon: embouteillage | bouchon+voiture
freinage: frein* | pile net
pneus-crissent: pneu+criss* | derap*
camion: camion
camion-ralenti: camion+arret* | camion+ralenti
camion-manoeuvre: camion+manoeuvr* | camion+recul*
moto-route: moto
mobylette: scooter | mobylette | cyclomoteur
moto-trial:
moto-cross: moto cross | motocross
velo: velo+sonn*
train-passe: train+pass* | tgv | metro
train-roues: train+roue* | wagon
train-vapeur: locomotive | train a vapeur | vieux train
cloche-gare: gare+cloche | chef de gare
avion: avion
avion-petit: avion a helice | biplan
avion-chasse: avion de chasse | avion+chasse
helicoptere: helicoptere
helicoptere-loin:
helicoptere-decolle: helicoptere+decoll*
helicoptere-dedans:
decollage: fusee | navette spatiale | decoll*+espace
bateau-corne: paquebot | bateau | navire | port+bateau | phare+mer
sirene-police: police | gyrophare
sirene-pompiers: pompier* | camion de pompiers
sirenes-secours: ambulance | samu | secours+arriv*
''',
    'les cloches et les tambours': '''
cloche-eglise: eglise | cathedrale | clocher | monastere | cloche
cloche-ecole: ecole+cloche | recreation | sonnerie+ecole | salle de classe
clochette: clochette | grelot
gong: gong
roulement-tambour: tambour* | roulement de tambour
cymbale: cymbale
harpe: harpe
carillon: carillon
''',
    "la magie, la peur et l'espace": '''
magie: baguette magique | magicien* | paillette* | sorcier*
teleportation: teleport* | apparait dans un eclair
ambiance-peur: maison hantee | fantome | manoir | cave sombre | cimetiere | crypte
tension:
choc-peur:
grincement-peur: grille rouillee | trappe+ouvr* | cercueil
laser: laser
robot: robot | androide
''',
    'les gags et les passages': '''
ressort: ressort | trampoline | rebondi*
chute-comique:
glissade: peau de banane | gliss*+sol | gliss*+glace | gliss*+savon | toboggan
jouet-couine: jouet+couin* | canard en plastique
bulle-message:
pop:
passage:
passage-lourd:
''',
    "les jeux, déjà dans les formats (n'en ajoute pas)": '''
bonne-reponse:
mauvaise-reponse:
victoire:
bip:
erreur:
''',
}
