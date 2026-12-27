// Exemple complet du style « Le dessin qui prend vie » (dessinvie) : le voyage du monarque, raconté dans un carnet d'artiste.
// Les gestes à reprendre : un titre écrit à la main dès l'image 0, avec le dessin le plus fort déjà presque peint ;
// `PaysageDv` = un décor entier peint à l'aquarelle, qui remplit la page ; `CroquisDv` = n'importe quel objet (e="…") ou pièce de la réserve,
// tracé, coloré, puis sorti de la page ; `VoyageDv` + `CheminDv` = un trajet ; `CalendrierDv` = le temps qui passe ; et une page qui tourne entre deux plans.
// Chaque page est PLEINE : un grand sujet qui prend les deux tiers de la largeur, jamais un petit dessin perdu au milieu du papier.
import React from 'react';
import {CadreDv, CalendrierDv, CarteAmeriqueDv, CheminDv, CroquisDv, EcritDv, FondPeintDv, PageDv, PapillonDv, PapillonVolDv, PaysageDv, SapinDv, TamponDv, VoyageDv, lieuAmeriqueDv} from '../formats/dessinvie';
import {useTA, entreA, hasard} from '../formats/trait';
import {PiecePate} from '../pieces-pate';

// ---------- 1. l'accroche : un seul papillon, immense, déjà presque peint ----------
const Accroche: React.FC = () => (
	<PageDv fond="creme" titre="Le voyage impossible" entree="aucune" sortie={3.85} sortieVers={[540, 830]}>
		<PapillonDv x={540} y={850} s={1.62} debut={-2.5} duree={2.1} />
	</PageDv>
);

// ---------- 2. la carte : du Canada au Mexique ----------
const S = 0.98, CX = 520, CY = 850, ou = (lat: number, lon: number): [number, number] => { const [a, b] = lieuAmeriqueDv(lat, lon); return [CX + a * S, CY + b * S]; };
const NORD = ou(46, -80), SUD = ou(20.5, -101), ROUTE = `M ${NORD[0]} ${NORD[1]} C ${NORD[0] - 20} ${NORD[1] + 130} ${SUD[0] + 150} ${SUD[1] - 190} ${SUD[0]} ${SUD[1]}`;
const MER: [number, number, number, number] = [74, 170, 930, 1200];
const Carte: React.FC = () => (
	<PageDv fond="aquarelle" zoom={[[0, 1], [6.4, 1.2]]} vers={[440, 1190]}>
		<FondPeintDv couleur="#8fc4d8" cadre={MER} debut={0} duree={1.1} />
		<CarteAmeriqueDv x={CX} y={CY} s={S} debut={0.05} duree={1.5} ep={6} />
		<CheminDv d={ROUTE} debut={4.4} duree={3} ep={9} pas={30} />
		<EcritDv x={400} y={600} texte="Canada" taille={76} debut={2.7} />
		<EcritDv x={430} y={840} texte="États-Unis" taille={64} debut={3.4} />
		<EcritDv x={SUD[0] - 84} y={SUD[1] + 16} texte="Mexique" taille={70} debut={8} align="end" souligne />
		{[0, 1, 2, 3, 4, 5, 6].map((i) => (
			<VoyageDv key={i} d={ROUTE} debut={4.2 + i * 0.24} duree={3.6}>
				<PapillonVolDv x={(hasard(i) - 0.5) * 120} y={(hasard(i + 20) - 0.5) * 100} s={0.17 + hasard(i + 5) * 0.07} rot={-150 + hasard(i + 3) * 40} phase={hasard(i + 8)} />
			</VoyageDv>
		))}
		<TamponDv x={248} y={1010} texte={'5 000\nkm'} debut={5.5} taille={100} couleur="#c4311a" />
	</PageDv>
);

// ---------- 3. là-haut, les sapins couverts de papillons ----------
/** un papillon qui arrive et tourne autour de son point */
const Vole: React.FC<{x: number; y: number; i: number; debut: number; s: number}> = ({x, y, i, debut, s}) => {
	const t = useTA(), k = entreA(t, debut, debut + 0.6); if (k <= 0) return null;
	return <PapillonVolDv x={x + Math.sin(t * 1.6 + i) * 34 + (1 - k) * (i % 2 ? 460 : -460)} y={y + Math.cos(t * 1.9 + i * 2) * 26 - (1 - k) * 260} s={s} rot={Math.sin(t * 1.6 + i) * 24} phase={hasard(i)} />;
};
const Sapins: React.FC = () => (
	<PageDv fond="creme" entree="page" titre={'des dizaines de milliers\nsur un seul arbre'} titreDebut={2.7} titreY={215} zoom={[[0, 1], [2.4, 1.08]]} vers={[540, 1200]}>
		<PaysageDv nom="montagne" cadre={[60, 470, 940, 900]} debut={0} duree={0.9} couleur={1.1} />
		<SapinDv x={540} y={1330} s={0.88} debut={0.8} duree={0.8} grappes={26} />
		{Array.from({length: 9}, (_, i) => <Vole key={i} x={540 + Math.cos(i * 0.7) * (250 + 40 * hasard(i))} y={790 + Math.sin(i * 1.2) * 220} i={i} debut={2.4 + i * 0.12} s={0.17 + hasard(i + 7) * 0.1} />)}
	</PageDv>
);

// ---------- 4. la nuit : aucun d'eux n'est jamais venu ici ----------
const Nuit: React.FC = () => (
	<PageDv fond="nuit" entree="page">
		<PaysageDv nom="foret" heure="nuit" cadre={[50, 190, 940, 1180]} debut={-0.4} duree={0.8} couleur={1} />
		<PapillonDv x={540} y={690} s={1.15} debut={0.5} duree={0.7} />
		<EcritDv x={540} y={1130} texte="jamais venu ici" taille={112} debut={2.25} souligne />
	</PageDv>
);

// ---------- 5. un mois de vie : les jours se barrent un à un ----------
const UnMois: React.FC = () => (
	<PageDv fond="bleu" entree="page">
		<CroquisDv x={236} y={760} debut={-0.2} duree={0.4} couleur={0.4}><PiecePate nom="fleurs" x={0} y={0} s={1.5} /></CroquisDv>
		<CalendrierDv x={560} y={1010} s={1.06} debut={-0.3} duree={0.7} coche={[1, 2.5]} />
		<PapillonDv x={600} y={480} s={0.98} rot={8} debut={0} duree={0.7} />
	</PageDv>
);

// ---------- 6. trois ou quatre générations pour remonter ----------
const ETAPES: [number, number, number][] = [[31, -98, 0.25], [38.5, -94, 0.95], [43.5, -85, 1.4], [48.5, -77, 1.85]];
const Relais: React.FC = () => (
	<PageDv fond="aquarelle" entree="page" titre="vers le nord" titreDebut={2.5} titreY={232} zoom={1.28} vers={[650, 960]}>
		<FondPeintDv couleur="#8fc4d8" cadre={MER} debut={-3} />
		<CarteAmeriqueDv x={CX} y={CY} s={S} debut={-4} duree={1} ep={6} />
		{ETAPES.map(([lat, lon, d], i) => {
			const [x, y] = ou(lat, lon), [px, py] = i ? ou(ETAPES[i - 1][0], ETAPES[i - 1][1]) : SUD, c = i % 2 ? 70 : -70;
			return (
				<g key={i}>
					<CheminDv d={`M ${px} ${py} Q ${(px + x) / 2 + c} ${(py + y) / 2} ${x} ${y}`} debut={d - 0.2} duree={0.4} ep={8} pas={26} />
					<PapillonDv x={x} y={y - 14} s={0.36} rot={i * 9} debut={d} duree={0.35} phase={i * 0.27} plume={i === 0} />
					<TamponDv x={x + (i === 1 ? 140 : -150)} y={y + [40, 70, 20, -30][i]} texte={String(i + 1)} debut={d + 0.25} taille={150} rot={-4} />
				</g>
			);
		})}
	</PageDv>
);

// ---------- 7. ni leurs parents, ni leurs grands-parents ----------
const Portrait: React.FC<{x: number; y: number; r: number; debut: number; nom: string; couleur: string}> = ({x, y, r, debut, nom, couleur}) => (
	<>
		<CadreDv x={x} y={y} rx={150 * r} ry={186 * r} debut={debut} duree={0.45} />
		<PapillonDv x={x} y={y + 14 * r} s={0.44 * r} debut={debut + 0.35} duree={0.45} couleur={couleur} battre={false} />
		<EcritDv x={x} y={y + 186 * r + 88} texte={nom} taille={64} debut={debut + 0.5} />
	</>
);
const Famille: React.FC = () => (
	<PageDv fond="kraft" entree="page" titre="aucun n'a vu cette forêt" titreDebut={1.95} titreY={250} zoom={[[0, 1.36], [1.4, 1]]} vers={[540, 540]}>
		<Portrait x={540} y={574} r={1.08} debut={-0.3} nom="celui de l'automne" couleur="#ef8a1f" />
		<Portrait x={286} y={1090} r={0.84} debut={2.7} nom="parents" couleur="#d9731a" />
		<Portrait x={784} y={1090} r={0.84} debut={3.7} nom="grands-parents" couleur="#c05f16" />
	</PageDv>
);

// ---------- 8. et pourtant, ils la retrouvent ----------
const ARRIVEE = 'M -120 520 C 220 300 420 640 640 480 C 780 380 820 560 690 690';
const Retour: React.FC = () => (
	<PageDv fond="creme" entree="page" zoom={[[0, 1], [2.4, 1.16]]} vers={[600, 860]}>
		<PaysageDv nom="foret" cadre={[70, 180, 930, 1190]} debut={-0.3} duree={0.9} couleur={1} />
		<SapinDv x={690} y={1330} s={0.98} debut={0.3} duree={0.8} grappes={20} />
		{[0, 1, 2, 3, 4].map((i) => <VoyageDv key={i} d={ARRIVEE} debut={0.9 + i * 0.3} duree={3}><PapillonVolDv x={(i % 2 ? 1 : -1) * (170 + 60 * hasard(i))} y={(hasard(i + 9) - 0.5) * 420} s={0.2 + hasard(i) * 0.1} rot={20} phase={hasard(i + 4)} /></VoyageDv>)}
		<VoyageDv d={ARRIVEE} debut={0.4} duree={3.1}><PapillonVolDv s={0.78} rot={14} /></VoyageDv>
	</PageDv>
);

export const PLANS: [number, number, React.FC][] = [[0, 4.55, Accroche], [4.55, 13.4, Carte], [13.4, 18.15, Sapins], [18.15, 21.7, Nuit], [21.7, 24.75, UnMois], [24.75, 28.05, Relais], [28.05, 33.65, Famille], [33.65, 39, Retour]];
