// Exemple du style « descente » : la grande descente, une course d'obstacles où l'on mise avant le départ.
// Avant le montage : python3 outils/physique/descente.py <dossier> --graine auto --compte <compte> [les réglages de la recette]
// (il écrit medias/descente.json et .bin, la musique, minutage.json, config.json). Puis ce plans.tsx, tel quel.
import {Descente} from '../formats';

export const PLANS: [number, number, React.FC][] = [
	// une seule scène : la course, du compte à rebours au vainqueur. La durée est celle qu'affiche l'outil.
	[0, 25.56, () => <Descente />],
	// Pour réécrire l'accroche : <Descente accroche="Une seule couleur va gagner. Laquelle ?" forts={['Laquelle']} />
];
