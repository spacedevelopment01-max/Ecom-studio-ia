# Dessiner une vidéo

- Format 1080 × 1920, 30 images par seconde. Les sous-titres occupent la bande y ≈ 1395–1500 : **les personnages et objets
  importants restent au-dessus (y < 1350) ou nettement en dessous**. Les grands titres : `T(t, debut, 'TEXTE', taille, couleur, y)`
  avec y = 400 puis 560 ; taille ≤ 100 pour plus de 18 lettres (sinon le titre déborde).
- Premier plan : `sansEntree`, titre visible dès l'image 0 (`T(t, -1, …)`).
- Chaque `Plan` a une caméra qui bouge (zoom lent, glissement) ; secousse sur les chocs ; un élément nouveau toutes les 2 à 4 s.
- Personnages : `Humain` (poses, humeurs, chapeaux dans `dessins.tsx`) ; animaux et objets dans `exemples/`.
- Sujets gênants : on suggère (une couverture en tente, deux petites boules rigolotes, une onomatopée), on ne montre jamais.
- Ton sobre pour les drames : pas de violence montrée (un gibet vide plutôt qu'une pendaison).
- Vérifier sur `controle.jpg` avant de rendre en grand, et corriger tout ce qui est caché, coupé ou vide.
