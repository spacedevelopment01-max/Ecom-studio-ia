import React from 'react';
import {AbsoluteFill} from 'remotion';
import {IntroQuiz, Quiz, FinQuiz, Fond, INTER, useT, ressort} from '../formats';

// Temps calés sur phrases.txt (pauses de 3,5 s après « Où ? », « Lequel ? » et « Comment ? »).
// Même habillage que les parties 2 et 3 : questions un peu réduites, rond du compte à rebours au-dessus des sous-titres.
const Haut: React.FC<{palette: string; children: React.ReactNode}> = ({palette, children}) => (
	<AbsoluteFill>
		<Fond palette={palette} />
		<AbsoluteFill style={{transform: 'scale(0.85)', transformOrigin: '50% 300px'}}>{children}</AbsoluteFill>
	</AbsoluteFill>
);

// L'ouverture : l'enjeu se voit dès l'image 0 (bandeau sous « PARTIE 1/3 », sans animation d'entrée).
const Ouverture: React.FC = () => {
	const t = useT();
	return (
		<AbsoluteFill>
			<IntroQuiz total={3} reflexion={3} palette="nuit" />
			<AbsoluteFill style={{alignItems: 'center', paddingTop: 330, fontFamily: INTER, textAlign: 'center'}}>
				<div style={{background: '#ffd23f', color: '#0b1020', borderRadius: 28, padding: '22px 30px', fontWeight: 900, fontSize: 62, lineHeight: 1.1, width: 940, boxShadow: '0 12px 0 rgba(0,0,0,.35)', transform: `rotate(-2deg) scale(${1 + 0.02 * Math.sin(t * 5)})`}}>
					Agatha Christie a disparu !
				</div>
			</AbsoluteFill>
		</AbsoluteFill>
	);
};

// « Il y a cent ans, Agatha Christie, la reine du crime, a disparu. » : l'affiche « Disparue »
const Affiche: React.FC = () => {
	const t = useT(), k = ressort(t, 0, 200, 12), k2 = ressort(t, 1.9, 220, 11);
	return (
		<AbsoluteFill>
			<Fond palette="nuit" />
			<AbsoluteFill style={{alignItems: 'center', justifyContent: 'center', fontFamily: INTER, textAlign: 'center'}}>
				<div style={{marginTop: -280, width: 820, background: '#f4ecd8', borderRadius: 14, padding: '36px 40px', boxShadow: '0 30px 70px rgba(0,0,0,.55)', transform: `rotate(${(1 - k) * -20 + 2}deg) scale(${(0.3 + 0.7 * k) * (1 + 0.015 * t)})`}}>
					<div style={{fontFamily: 'Georgia, serif', fontWeight: 900, fontSize: 44, color: '#222', letterSpacing: 6, borderBottom: '5px double #222', paddingBottom: 10}}>DÉCEMBRE 1926</div>
					<div style={{fontSize: 170, lineHeight: 1.1, marginTop: 12}}>✒️</div>
					<div style={{fontFamily: 'Georgia, serif', fontWeight: 900, fontSize: 72, color: '#222', lineHeight: 1.1}}>Agatha Christie</div>
					<div style={{fontFamily: 'Georgia, serif', fontStyle: 'italic', fontSize: 46, color: '#555', marginTop: 8}}>la reine du crime</div>
					<div style={{fontFamily: 'Georgia, serif', fontWeight: 900, fontSize: 104, color: '#b91c1c', marginTop: 18, transform: `scale(${k2}) rotate(-6deg)`, border: '8px solid #b91c1c', borderRadius: 12, padding: '0 20px', display: 'inline-block'}}>DISPARUE</div>
				</div>
			</AbsoluteFill>
		</AbsoluteFill>
	);
};

// « … et elle l'est, dans un hôtel, sous un faux nom. » : la porte d'hôtel et le mystère
const Hotel: React.FC = () => {
	const t = useT(), k = ressort(t, 0, 220, 11), k2 = ressort(t, 1.6, 200, 12);
	return (
		<AbsoluteFill>
			<Fond palette="feu" />
			<AbsoluteFill style={{alignItems: 'center', justifyContent: 'center', fontFamily: INTER, textAlign: 'center', marginTop: -240}}>
				<div style={{fontWeight: 900, fontSize: 110, color: '#fff', transform: `scale(${k})`, textShadow: '0 10px 0 rgba(0,0,0,.3)'}}>Vivante !</div>
				<div style={{fontSize: 240, lineHeight: 1.1, transform: `scale(${k * (1 + 0.02 * t)})`}}>🏨</div>
				<div style={{fontWeight: 900, fontSize: 84, color: '#ffd23f', width: 960, lineHeight: 1.1, transform: `scale(${k2})`, textShadow: '0 10px 0 rgba(0,0,0,.35)'}}>sous un faux nom ???</div>
			</AbsoluteFill>
		</AbsoluteFill>
	);
};

// « Les policiers fouillent le fond de l'eau : ils ne trouvent rien. » : l'étang fouillé, puis le tampon « RIEN »
// (posé par-dessus la question 2 dès « Les policiers », pour que l'image bouge pendant le récit).
const Fouille: React.FC<{debut: number; tampon: number}> = ({debut, tampon}) => {
	const t = useT();
	if (t < debut) return null;
	const k = ressort(t, debut, 200, 13), k2 = t < tampon ? 0 : ressort(t, tampon, 260, 10), x = t - debut;
	const lx = 470 + 220 * Math.sin(x * 2.2), ly = 400 + 50 * Math.sin(x * 3.1);
	return (
		<AbsoluteFill style={{alignItems: 'center', fontFamily: INTER, textAlign: 'center'}}>
			<div style={{position: 'absolute', top: 520, width: 940, height: 680, borderRadius: 36, overflow: 'hidden', background: 'linear-gradient(#0d3b52, #06202e)', boxShadow: '0 30px 70px rgba(0,0,0,.55)', opacity: Math.min(1, k * 1.4), transform: `translateY(${(1 - k) * 80}px) scale(${0.9 + 0.1 * k})`}}>
				<svg width={940} height={680} viewBox="0 0 940 680" style={{position: 'absolute', top: 0, left: 0}}>
					{[60, 170, 300, 640, 770, 880].map((cx, i) => (
						<g key={i}>
							<rect x={cx - 8} y={190} width={16} height={60} fill="#3b2a1a" />
							<circle cx={cx} cy={170 - (i % 2) * 20} r={60} fill={i % 2 ? '#1f5e3a' : '#174a2e'} />
						</g>
					))}
					<ellipse cx={470} cy={440} rx={440} ry={210} fill="#1c6f8f" />
					<ellipse cx={470} cy={450} rx={390} ry={170} fill="#145a75" />
					{[0, 1, 2].map((i) => {
						const p = (x * 0.6 + i / 3) % 1;
						return <ellipse key={i} cx={lx} cy={ly + 30} rx={40 + 150 * p} ry={14 + 45 * p} fill="none" stroke="rgba(255,255,255,.6)" strokeWidth={4} opacity={1 - p} />;
					})}
					<rect x={lx + 45} y={ly + 45} width={24} height={110} rx={10} fill="#8b5a2b" transform={`rotate(-40 ${lx + 57} ${ly + 100})`} />
					<circle cx={lx} cy={ly} r={70} fill="rgba(200,240,255,.25)" stroke="#f4ecd8" strokeWidth={14} />
				</svg>
				<div style={{position: 'absolute', top: 24, width: '100%', color: '#fff', fontWeight: 900, fontSize: 56, textShadow: '0 5px 0 rgba(0,0,0,.4)'}}>Le Silent Pool</div>
				<div style={{position: 'absolute', top: 280, width: '100%', opacity: Math.min(1, k2 * 1.5)}}>
					<div style={{display: 'inline-block', fontWeight: 900, fontSize: 150, color: '#e11d48', border: '12px solid #e11d48', borderRadius: 18, padding: '0 34px', background: 'rgba(255,255,255,.9)', transform: `rotate(-10deg) scale(${2.2 - 1.2 * k2})`}}>RIEN</div>
				</div>
			</div>
		</AbsoluteFill>
	);
};

export const PLANS: [number, number, React.FC][] = [
	[0, 2.15, Ouverture],
	[2.15, 4.9, Affiche],
	[4.9, 15.45, () => <Haut palette="nuit"><Quiz numero={1} total={3} palette="nuit" question="Le 4 décembre 1926 au matin, sa voiture est retrouvée vide. Où ?" choix={["Au bord d'une carrière de craie", "Devant un commissariat", "Sur le quai d'une gare"]} bonne={0} reflexion={3} compteA={4.28} explication="Sa voiture était au bord d'une carrière de craie, les phares encore allumés 🚗" /></Haut>],
	[15.45, 28.15, () => <AbsoluteFill><Haut palette="ocean"><Quiz numero={2} total={3} palette="ocean" question="La police fouille un étang au nom inquiétant. Lequel ?" choix={['Le lac des larmes', "L'étang silencieux", 'La mare du diable']} bonne={1} reflexion={3} compteA={3.41} explication="Les policiers ont fouillé le fond du Silent Pool, « l'étang silencieux » : ils n'y ont rien trouvé 🌊" /></Haut><Fouille debut={9.95} tampon={12.19} /></AbsoluteFill>],
	[28.15, 39.05, () => <Haut palette="feu"><Quiz numero={3} total={3} palette="feu" question="Le créateur de Sherlock Holmes veut la retrouver. Comment ?" choix={['Il engage un détective privé', 'Il écrit au roi', 'Il confie un gant à un médium']} bonne={2} reflexion={3} compteA={3.87} explication="Arthur Conan Doyle a confié un gant d'Agatha Christie à un médium, qui disait parler aux esprits 🧤🔮" /></Haut>],
	[39.05, 40.15, () => <FinQuiz texte="Combien tu en as eu ?" sous="Dis-le en commentaire 👇" palette="violet" />],
	[40.15, 41.55, () => <FinQuiz texte={'Elle est vivante ! 🔮'} sous="dit le médium… et il a raison" palette="nuit" />],
	[41.55, 45.25, Hotel],
	[45.25, 47.65, () => <FinQuiz texte="Partie 2" sous="Abonne-toi 🔔" palette="violet" />],
];
