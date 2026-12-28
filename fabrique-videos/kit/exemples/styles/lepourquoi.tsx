// Exemple complet du style « lepourquoi » (« Le pourquoi du quotidien ») : tout ce que le format sait faire, plan par plan (27 s).
// Une vraie vidéo suit recettes/styles/lepourquoi.md : UNE chose que tout le monde a vécue, la réponse que presque personne ne
// connaît, expliquée étape par étape ; un titre fixe en haut, de la première à la dernière image ; chaque fait vérifié.
// Ce qui fait la qualité : on est là où la chose arrive (le bain), la chose se VOIT (une vraie main fripée), et le mécanisme est un modèle
// ouvert en deux qui bouge avec un chiffre de 0 à 1 (`serre`, `plisse`…) : c'est la voix qui dit quand. config.json : "sousTitres": "bas".
import React from 'react';
import {PlanQuotidien, DessinQuotidien, Etapes, Rubrique, GrosMot, Tete, Icone, Tuiles, Chaine, LoupeQuotidien, Coche, FinQuotidien, MainOuverte, DoigtCoupe, Message, Goutte, useT} from '../formats';
import type {DecorObjet} from '../formats';
import {ObjetDessin} from '../pate';
import {borne, doux, pose, hasard} from '../gestes';

const T = 'Pourquoi tes doigts se fripent dans l’eau ?', PEAU = '#e0a878';
// debut = le début du plan dans la vidéo : la bille sous le titre avance de la question à la réponse ; decor = la pièce où ça se passe
const P: React.FC<{debut: number; decor?: DecorObjet; cadrage?: [number, number][]; vers?: [number, number]; children: React.ReactNode}> = ({debut, ...plan}) => <PlanQuotidien titre={T} debut={debut} {...plan} />;
const entre = (t: number, a: number, d = 0.8) => doux((t - a) / d);   // va de 0 à 1 à partir de `a`, en `d` secondes

// l'eau du bain et sa mousse, devant tout le monde (un dessin à toi : des formes rondes, une couleur par forme ; le sculpteur leur donne leur volume)
const Bain: React.FC<{y: number; jouet?: boolean}> = ({y, jouet}) => {
	const t = useT(), roule = (i: number) => 9 * Math.sin(t * 1.5 + i * 0.9);
	return (
		<g>
			<g data-bloc="26"><path d={`M -80 ${y + 40} H 1160 V 2000 H -80 Z`} fill="#2f8fd0" /></g>
			{[0, 1, 2, 3].map((i) => <path key={i} d={`M ${[90, 620, 260, 760][i]} ${y + 250 + i * 88} q 45 -16 90 0 t 90 0`} transform={`translate(${(24 * Math.sin(t * 0.9 + i * 2)).toFixed(1)} 0)`} fill="none" stroke="#7fd0f5" strokeWidth={13} strokeLinecap="round" />)}
			{Array.from({length: 19}).map((_, i) => <circle key={i} cx={-30 + i * 63 + 20 * hasard(i)} cy={y + 32 + 30 * hasard(i + 4)} r={32 + 36 * hasard(i + 9)} transform={`translate(0 ${roule(i).toFixed(1)})`} fill="#fbfdff" />)}
			{jouet && <g transform={`translate(${(930 + 26 * Math.sin(t * 0.7)).toFixed(1)} ${(y + 96 + roule(3)).toFixed(1)}) rotate(${(7 * Math.sin(t * 1.4)).toFixed(1)})`}><ObjetDessin e="🐤" x={0} y={0} taille={170} /></g>}
		</g>
	);
};
// la main levée hors du bain : elle se fripe sous nos yeux
const DansLeBain: React.FC<{debut?: number; children?: React.ReactNode}> = ({debut = 0, children}) => {
	const t = useT();
	return (
		<DessinQuotidien>
			<MainOuverte x={770} y={900 + 8 * Math.sin(t * 1.7)} r={6 + 2.5 * Math.sin(t * 1.3)} s={1.04} pied={false} peau={PEAU} plis={0.35 + 0.65 * entre(t, debut, 1.2)} />
			{[0, 1, 2].map((i) => { const u = (t * 0.55 + i / 3) % 1; return <Goutte key={i} x={[640, 742, 905][i]} y={760 + 420 * u * u} r={17} k={borne(u * 6) * borne((1 - u) * 6)} />; })}
			{children}<Bain y={1175} jouet={debut >= 0} />
		</DessinQuotidien>
	);
};
// ce qu'on croit : une éponge qui gonfle à chaque goutte
const Eponge: React.FC = () => {
	const t = useT(), plein = borne(t / 2.6);
	return (
		<DessinQuotidien>
			{[0, 1, 2, 3].map((i) => { const u = (t * 0.85 + i / 4) % 1; return <Goutte key={i} x={[420, 560, 500, 640][i]} y={430 + 470 * u * u} r={30} k={borne(u * 8) * borne((1 - u) * 9)} />; })}
			<ellipse cx={552} cy={1326} rx={(250 + 60 * plein).toFixed(0)} ry={20} fill="#1a0a06" opacity={0.4} data-argile="plat" style={{filter: 'blur(9px)'}} />
			<g transform={`translate(540 1326) scale(${(1 + 0.2 * plein + 0.02 * Math.sin(t * 9)).toFixed(3)} ${(1 + 0.14 * plein - 0.02 * Math.sin(t * 9)).toFixed(3)})`}><ObjetDessin e="🧽" x={-6} y={-256} taille={470} /></g>
		</DessinQuotidien>
	);
};
// la vraie raison, sur le modèle : l'eau touche la peau, le message monte au cerveau, il redescend, les vaisseaux se serrent, la peau se plisse
const NERF = 'M 800 1150 C 760 1240 560 1240 440 1150 C 380 1090 372 980 366 860';
const Mecanisme: React.FC = () => {
	const t = useT();
	return (
		<DessinQuotidien>
			{[0, 1, 2].map((i) => { const u = (t * 0.7 + i / 3) % 1; return <Goutte key={i} x={150 + 60 * i} y={440 + 380 * u * u} r={26} k={(1 - entre(t, 1.3, 0.4)) * borne(u * 6) * borne((1 - u) * 6)} />; })}
			<DoigtCoupe x={400} y={840} s={0.98} serre={entre(t, 2.6)} plisse={entre(t, 3.9)} signal={borne((t - 1.9) / 0.8)} descend />
			<path d={NERF} fill="none" stroke="#ffcf3a" strokeWidth={17} strokeLinecap="round" data-argile="cordon" />
			<Message d={NERF} k={t < 1.9 ? 1 - borne((t - 1.35) / 0.5) : borne((t - 1.9) / 0.6)} r={24} />
		</DessinQuotidien>
	);
};
// la preuve, côte à côte : le même doigt, le nerf coupé
const DeuxDoigts: React.FC = () => {
	const t = useT();
	return (
		<DessinQuotidien>
			<DoigtCoupe x={300} y={830} s={0.94} serre={entre(t, 0.3)} plisse={entre(t, 0.5, 1.1)} signal={(t * 0.8) % 1} descend />
			<DoigtCoupe x={800} y={830} s={0.94} coupe signal={(t * 0.8) % 1} descend />
		</DessinQuotidien>
	);
};
// les deux casiers : un pneu qui chasse l'eau, un doigt fripé qui tient un galet mouillé (dessinés dans un carré de -100 à 100)
const Pneu: React.FC = () => {
	const t = useT();
	return (
		<g strokeLinecap="round">
			<g transform={`translate(8 -8) rotate(${(t * 210).toFixed(1)})`}><circle r={82} fill="#23242e" />{Array.from({length: 16}).map((_, i) => <path key={i} d="M -13 -78 L 0 -66 L 13 -78" transform={`rotate(${i * 22.5})`} fill="none" stroke="#0e0f15" strokeWidth={7} data-argile="creux" />)}<circle r={50} fill="#cfd5e2" /><circle r={38} fill="#767d92" data-argile="creux" />{[0, 1, 2, 3, 4].map((i) => <path key={i} d="M 0 0 L 0 -40" stroke="#eef1f8" strokeWidth={14} transform={`rotate(${i * 72})`} />)}<circle r={13} fill="#30323e" /></g>
			<path d="M -100 84 H 100" stroke="#5cc4f5" strokeWidth={18} data-argile="verre" />
			{[0, 1, 2, 3, 4, 5].map((i) => { const u = (t * 2.1 + i / 6) % 1; return <Goutte key={i} x={-44 - 66 * u} y={66 - (74 + 24 * hasard(i)) * u + 74 * u * u} r={10} rot={-60 + 90 * u} k={borne((1 - u) * 3)} />; })}
		</g>
	);
};
const DoigtMouille: React.FC = () => {
	const t = useT(), appuie = 5 * Math.sin(t * 3.2);
	return (
		<g strokeLinecap="round">
			<g data-bloc="10"><ellipse cx={0} cy={62} rx={98} ry={36} fill="#8790aa" /></g><ellipse cx={0} cy={48} rx={62} ry={12} fill="#5cc4f5" data-argile="verre" />
			<g transform={`translate(0 ${(appuie - 6).toFixed(1)})`}><path d="M 0 -96 V 6" stroke={PEAU} strokeWidth={80} data-bloc="16" /><g fill="none" stroke="#a9683f" strokeWidth={6} data-argile="creux">{[-46, -26, -6, 14, 32].map((y, i) => <path key={y} d={`M ${-30 + 3 * (i % 2)} ${y} q 10 -8 20 0 t 20 0 t 20 0`} />)}</g></g>
			{[0, 1, 2, 3, 4, 5].map((i) => { const u = (t * 1.5 + i / 6) % 1, c = i % 2 ? 1 : -1; return <Goutte key={i} x={c * (44 + 58 * u)} y={42 - 60 * u + 74 * u * u} r={9} k={borne((1 - u) * 3)} />; })}
		</g>
	);
};

export const PLANS: [number, number, React.FC][] = [
	// l'accroche : on est dans le bain dès l'image 0, la main fripée en grand ; la loupe va voir le bout du doigt
	[0, 3, () => (
		<P debut={0} decor="salle_de_bain" cadrage={[[0, 1], [1.2, 1.07]]} vers={[700, 700]}>
			<Tete x={286} y={880} s={0.98} humeur={[[0, 'surpris'], [1.7, 'inquiet']]} regard={0.9} habit="nu" />
			<DansLeBain />
			<Rubrique texte="Tout le monde l’a vu" t0={-0.6} />
			<LoupeQuotidien x={752} y={704} r={176} t0={1.35} fond="#bfe0e2"><path d="M 10 -40 V 340" stroke={PEAU} strokeWidth={250} strokeLinecap="round" /><g fill="none" stroke="#a9683f" strokeWidth={13} strokeLinecap="round" data-argile="creux">{[-92, -48, -4, 40, 84, 128].map((y, i) => <path key={y} d={`M ${-86 + 10 * (i % 2)} ${y} q 16 -20 32 0 t 32 0 t 32 0 t 32 0 t 32 0`} />)}</g></LoupeQuotidien>
		</P>
	)],
	// ce qu'on croit… et la croix
	[3, 6.5, () => (
		<P debut={3} decor="salle_de_bain">
			<Eponge />
			<Rubrique texte="Ce qu’on croit" ton="alerte" />
			<GrosMot texte="La peau boit l’eau ?" y={540} taille={112} t0={0.4} />
			<Coche ok={false} x={800} y={870} taille={290} t0={1.9} />
		</P>
	)],
	// la vraie raison, étape par étape : le cœur de la vidéo, un vrai doigt ouvert en deux
	[6.5, 12, () => (
		<P debut={6.5} decor="classe" cadrage={[[0, 1], [2.6, 1.07], [5, 1]]} vers={[460, 700]}>
			<Mecanisme />
			<Icone e="🧠" x={806} y={990} taille={310} t0={0.9} effet="pulse" />
			<Etapes etapes={[[0.2, 'L’eau touche ta peau'], [1.4, 'Le nerf prévient ton cerveau'], [2.6, 'Les vaisseaux se serrent'], [3.9, 'La peau se plisse']]} />
			<Rubrique texte="La vraie raison" ton="vif" />
		</P>
	)],
	// le détail fou : la preuve, côte à côte
	[12, 16, () => (
		<P debut={12} decor="classe">
			<DeuxDoigts />
			<Rubrique texte="Nerf intact" ton="ok" y={1196} t0={0.3} taille={48} x={290} />
			<Rubrique texte="Nerf coupé" ton="clair" y={1196} t0={1.3} taille={48} x={790} />
			<Rubrique texte="Le détail fou" ton="alerte" />
		</P>
	)],
	// pourquoi ça existe : l'idée des chercheurs, avec ses mots justes
	[16, 20.5, () => (
		<P debut={16} decor="pluie">
			<Tuiles items={[[0, <Pneu />, 'Comme un pneu de pluie'], [1.5, <DoigtMouille />, 'Mieux tenir le mouillé']]} />
			<Rubrique texte="À quoi ça sert ?" ton="vif" />
			<Rubrique texte="La piste la plus sérieuse" ton="clair" y={560} t0={2.8} taille={52} />
		</P>
	)],
	// tout le mécanisme en une image, dans l'ordre
	[20.5, 24, () => (
		<P debut={20.5}>
			<Chaine etapes={[[0, '🧠', 'Ton cerveau décide'], [1, '🩸', 'Les vaisseaux se serrent'], [1.8, '🖐️', 'La peau se plisse']]} />
			<Rubrique texte="Donc" ton="ok" />
		</P>
	)],
	// la fin : on revient dans le bain du début, la question passe au spectateur
	[24, 27, () => (
		<P debut={24} decor="salle_de_bain" vers={[540, 800]}>
			<FinQuotidien question="Tu le savais ?" tete={{x: 300, y: 830, s: 0.98, humeur: [[0, 'surpris'], [1.3, 'ravi']], habit: 'nu'}} devant={<DansLeBain debut={-2} />} />
		</P>
	)],
];
