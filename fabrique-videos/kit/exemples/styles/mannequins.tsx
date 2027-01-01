// Exemple complet du style « mannequins » : « La dernière fois » (22 s), une histoire de père et d'enfant en onze plans.
// Ce que la voix dit, plan par plan :
//   « Un soir, ton père t'a pris la main / pour traverser la rue. / C'était la dernière fois. / Et aucun de vous deux ne le savait. /
//   Après, il y a eu les copains, le téléphone, / la porte fermée. Lui n'a rien dit. / Il laissait juste une lumière allumée dans l'entrée. /
//   Aujourd'hui, c'est lui qui appelle. / Et c'est toi qui es pressé. / Alors il dit : « Non, non. Rien d'important. » / Il voulait juste entendre ta voix. »
// Ce qui le rend fort, à garder pour tes histoires :
//   - chaque phrase a son lieu et son geste ; on change de lieu quand le temps passe, on y revient quand l'histoire se referme (le salon) ;
//   - le même homme porte le même nom (`son père`) d'un bout à l'autre : même visage, même taille ;
//   - l'image fait ce que la voix ne dit pas : le sourire tombe (`puis`) juste après « rien d'important » ;
//   - un seul plan écrit dans l'image (`mot`), sur la phrase qui retourne l'histoire ;
//   - le cadre change à chaque plan (large, serré, moyen), jamais deux fois le même d'affilée, et la caméra bouge toujours un peu ;
//   - deux petites phrases dans le même lieu restent un seul plan, et c'est `puis` qui fait avancer l'histoire (il sort son téléphone à table).
// Les temps viennent de phrases.txt et de minutage.json : chaque plan commence sur le premier mot de sa phrase. config.json : "sousTitres": "aucun"
// (le style écrit les siens), musique composée « nostalgie ».
import React from 'react';
import {PlanMannequins} from '../formats/mannequins';

export const PLANS: [number, number, React.FC][] = [
	[0, 1.74, () => <PlanMannequins lieu="rue" cadre="large" camera="avance" ambiance="aube" ensemble="main dans la main" qui={[{qui: 'enfant', place: 'devant-gauche', humeur: 'sourire', regarde: 'au loin', puis: [{t: 0.9, regarde: 'son père'}]}, {qui: 'son père', place: 'devant-droite', humeur: 'tendre', regarde: 'enfant'}]} />],
	[1.74, 3.02, () => <PlanMannequins lieu="rue" cadre="serré" sur="enfant" camera="recule" ambiance="aube" ensemble="main dans la main" qui={[{qui: 'enfant', place: 'devant-gauche', humeur: 'sourire', regarde: 'son père'}, {qui: 'son père', place: 'devant-droite', humeur: 'tendre', regarde: 'enfant'}]} />],
	[3.02, 4.24, () => <PlanMannequins lieu="vide" cadre="moyen" camera="recule" mot="LA DERNIÈRE\nFOIS" motDes={0.45} ensemble="se cherchent la main" qui={[{qui: 'enfant', place: 'gauche', humeur: 'neutre', regarde: 'son père'}, {qui: 'son père', place: 'droite', humeur: 'tendre', regarde: 'enfant'}]} />],
	[4.24, 6.16, () => <PlanMannequins lieu="couloir" cadre="large" camera="avance" qui={[{qui: 'enfant', place: 'loin', humeur: 'neutre', regarde: 'au loin'}, {qui: 'son père', place: 'gauche', humeur: 'tendre', regarde: 'enfant', puis: [{t: 1.1, humeur: 'triste'}]}]} />],
	[6.16, 8.83, () => <PlanMannequins lieu="cafe" cadre="moyen" camera="glisse à droite" qui={[{qui: 'lui', place: 'gauche', geste: 'parle', humeur: 'sourire', regarde: 'un ami', puis: [{t: 1.75, geste: 'téléphone', humeur: 'neutre'}]}, {qui: 'un ami', place: 'droite', geste: 'tasse', humeur: 'sourire', regarde: 'lui'}]} />],
	[8.83, 10.78, () => <PlanMannequins lieu="entree" cadre="large" camera="avance" qui={[{qui: 'son père', place: 'porte-dos', humeur: 'triste', regarde: 'au loin', puis: [{t: 1.05, regarde: 'le sol'}]}]} />],
	[10.78, 13.37, () => <PlanMannequins lieu="entree" cadre="moyen" camera="recule" qui={[{qui: 'son père', place: 'droite', geste: 'mains jointes', humeur: 'inquiet', regarde: 'au loin', puis: [{t: 1.5, humeur: 'las', regarde: 'le sol'}]}]} />],
	[13.37, 15.1, () => <PlanMannequins lieu="salon" cadre="large" camera="avance" qui={[{qui: 'son père', place: 'canape-milieu', geste: 'au téléphone', humeur: 'sourire', regarde: 'au loin'}]} />],
	[15.1, 16.4, () => <PlanMannequins lieu="bureau" cadre="moyen" camera="avance" qui={[{qui: 'lui', place: 'bureau', geste: 'au téléphone', humeur: 'las', regarde: 'le sol'}]} />],
	[16.4, 19.35, () => <PlanMannequins lieu="salon" cadre="serré" camera="avance" qui={[{qui: 'son père', place: 'canape-milieu', geste: 'au téléphone', humeur: 'sourire', regarde: 'au loin', puis: [{t: 1.9, humeur: 'triste', regarde: 'le sol'}]}]} />],
	[19.35, 22.4, () => <PlanMannequins lieu="salon" cadre="moyen" camera="recule" qui={[{qui: 'son père', place: 'canape-milieu', geste: 'photo', humeur: 'triste', regarde: 'le sol', puis: [{t: 1.3, humeur: 'tendre'}]}]} />],
];
