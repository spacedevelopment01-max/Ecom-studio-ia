// Exemple complet du style « fondhypnotique » : l'histoire en haut, l'animation physique en bas.
// Fabrication (dossier de la vidéo = D) :
//   1. texte.txt, puis la voix : outils/voix.py D --oui et outils/prepare.py D
//      (pour un essai sans rien payer : python3 outils/physique/voix_muette.py D)
//   2. python3 outils/physique/fond.py D --graine auto --compte <compte>    -> medias/fond.json, medias/fond.bin
//   3. ce fichier en plans.tsx (les temps des plans viennent de phrases.txt), config.json avec "sousTitres": "aucun"
//   4. python3 outils/rendu.py D
// La place du haut : le titre va de 185 à 255 (322 sur deux lignes), les sous-titres de 760 à 850 : ce qui compte tient entre 340 et 740.
// Ici, le haut est dessiné (des illustrations SVG simples, sans personne) ; avec de vraies images, chaque plan devient
// <Haut><Media src="medias/….jpg" /></Haut>.
import React from 'react';
import minutage from './minutage.json';
import {FondHypnotique, Haut, SousTitresHaut, useT, entre, INTER} from '../formats';

const DUREE = 26.6;
const FOURRURE = '#e7a25a', CREME = '#fbe6c6', SOMBRE = '#2b2140';
const BRONZE = '#8b5a2b', BRONZE_CLAIR = '#b98247';

/** un chien akita assis, de profil, qui regarde vers la droite (bronze = la statue) */
const Chien: React.FC<{x: number; y: number; s?: number; t: number; bronze?: boolean; queue?: number; tete?: number}> = ({x, y, s = 1, t, bronze, queue = 0, tete = 0}) => {
	const f = bronze ? BRONZE : FOURRURE, c = bronze ? BRONZE_CLAIR : CREME, souffle = bronze ? 1 : 1 + 0.012 * Math.sin(t * 2.4);
	return (
		<g transform={`translate(${x} ${y}) scale(${s})`}>
			<ellipse cx={0} cy={4} rx={120} ry={14} fill="rgba(0,0,0,0.25)" />
			<g transform={`rotate(${queue * Math.sin(t * 9)} -70 -150)`}><circle cx={-82} cy={-160} r={30} fill="none" stroke={f} strokeWidth={22} /></g>
			<ellipse cx={-48} cy={-52} rx={62} ry={50} fill={f} />
			<g transform={`scale(1 ${souffle})`}><ellipse cx={-8} cy={-118} rx={70} ry={78} fill={f} /><ellipse cx={34} cy={-128} rx={40} ry={62} fill={c} /></g>
			<rect x={18} y={-110} width={24} height={110} rx={10} fill={f} /><rect x={48} y={-110} width={24} height={110} rx={10} fill={f} />
			<ellipse cx={-30} cy={-6} rx={44} ry={12} fill={f} />
			<g transform={`rotate(${tete} 40 -200)`}>
				<path d="M18 -270 L30 -332 L62 -282 Z" fill={f} /><path d="M50 -282 L78 -330 L90 -272 Z" fill={f} />
				<path d="M28 -290 L34 -318 L52 -288 Z" fill={c} opacity={0.8} />
				<circle cx={50} cy={-236} r={54} fill={f} />
				<ellipse cx={98} cy={-214} rx={38} ry={26} fill={c} />
				<circle cx={132} cy={-222} r={10} fill={SOMBRE} />
				<circle cx={72} cy={-250} r={7} fill={SOMBRE} />
				<path d="M40 -200 Q60 -190 80 -196" stroke={bronze ? BRONZE : '#c0392b'} strokeWidth={10} fill="none" strokeLinecap="round" />
			</g>
		</g>
	);
};
const Ciel: React.FC<{haut: string; bas: string; id: string}> = ({haut, bas, id}) => (
	<><defs><linearGradient id={id} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={haut} /><stop offset="1" stopColor={bas} /></linearGradient></defs><rect width={1080} height={960} fill={`url(#${id})`} /></>
);
const Ville: React.FC<{couleur: string; fenetres?: string; t: number}> = ({couleur, fenetres, t}) => (
	<g>
		{[[0, 380, 150], [140, 300, 120], [250, 420, 170], [410, 330, 110], [520, 260, 150], [690, 360, 130], [810, 300, 120], [930, 400, 160]].map(([x, h, w], i) => (
			<g key={i}><rect x={x} y={700 - h} width={w} height={h} fill={couleur} />
				{fenetres && Array.from({length: 8}, (_, k) => <rect key={k} x={x + 18 + (k % 3) * 34} y={700 - h + 30 + Math.floor(k / 3) * 60} width={16} height={22} fill={fenetres} opacity={0.35 + 0.5 * ((i * 7 + k * 3 + Math.floor(t * 0.5)) % 5 === 0 ? 1 : 0.2)} />)}
			</g>
		))}
	</g>
);
const Quai: React.FC<{couleur?: string}> = ({couleur = '#4a3f6b'}) => (
	<g><rect x={0} y={700} width={1080} height={260} fill={couleur} /><rect x={0} y={700} width={1080} height={14} fill="#ffd23f" opacity={0.85} />
		{[0, 1, 2, 3, 4].map((i) => <rect key={i} x={40 + i * 260} y={780} width={120} height={10} rx={5} fill="rgba(255,255,255,0.18)" />)}</g>
);
const Horloge: React.FC<{x: number; y: number; h: number}> = ({x, y, h}) => (
	<g transform={`translate(${x} ${y})`}><rect x={-6} y={0} width={12} height={240} fill={SOMBRE} /><circle r={62} fill="#fff8e8" stroke={SOMBRE} strokeWidth={10} />
		<line x1={0} y1={0} x2={30 * Math.sin((h / 12) * 2 * Math.PI)} y2={-30 * Math.cos((h / 12) * 2 * Math.PI)} stroke={SOMBRE} strokeWidth={9} strokeLinecap="round" />
		<line x1={0} y1={0} x2={44 * Math.sin(h * 2 * Math.PI)} y2={-44 * Math.cos(h * 2 * Math.PI)} stroke={SOMBRE} strokeWidth={6} strokeLinecap="round" /></g>
);
const Train: React.FC<{x: number; couleur?: string}> = ({x, couleur = '#e8553e'}) => (
	<g transform={`translate(${x} 470)`}><rect x={0} y={0} width={900} height={230} rx={34} fill={couleur} />
		{[0, 1, 2, 3, 4].map((i) => <rect key={i} x={40 + i * 170} y={40} width={120} height={90} rx={14} fill="#ffe7b8" />)}
		<rect x={0} y={170} width={900} height={14} fill="#fff" opacity={0.6} /></g>
);
const Panneau: React.FC<{x: number; y: number; texte: string}> = ({x, y, texte}) => (
	<g transform={`translate(${x} ${y})`}><rect x={-8} y={60} width={16} height={180} fill={SOMBRE} /><rect x={-170} y={0} width={340} height={80} rx={14} fill="#fff" stroke={SOMBRE} strokeWidth={8} />
		<text x={0} y={56} textAnchor="middle" fontFamily={INTER} fontWeight={900} fontSize={44} fill={SOMBRE}>{texte}</text></g>
);
const Lueur: React.FC<{x: number; y: number; r: number; c: string}> = ({x, y, r, c}) => (
	<><defs><radialGradient id={`l${x}${y}`}><stop offset="0" stopColor={c} stopOpacity={0.7} /><stop offset="1" stopColor={c} stopOpacity={0} /></radialGradient></defs><circle cx={x} cy={y} r={r} fill={`url(#l${x}${y})`} /></>
);
const Svg: React.FC<{children: React.ReactNode; zoom?: number}> = ({children, zoom = 1}) => (
	<svg viewBox="0 0 1080 960" width={1080} height={960} style={{transform: `scale(${zoom})`, transformOrigin: '50% 70%'}}>{children}</svg>
);

// 1. « Chaque soir, ce chien attendait le même train. »
const P1: React.FC = () => { const t = useT(); return (
	<Haut><Svg zoom={1.04 + t * 0.012}><Ciel id="c1" haut="#6c5fd6" bas="#f2a7a0" /><Lueur x={820} y={520} r={360} c="#ffd27a" /><Ville couleur="#9a7fc4" t={t} /><Quai />
		<Horloge x={250} y={420} h={6 + t * 0.02} /><Chien x={560} y={694} s={0.85} t={t} tete={-4} /></Svg></Haut>
); };
// 2. « Il s'appelait Hachiko… la gare de Shibuya, à Tokyo. »
const P2: React.FC = () => { const t = useT(); return (
	<Haut><Svg zoom={1.02 + t * 0.008}><Ciel id="c2" haut="#5a4fc4" bas="#f4b38f" /><Ville couleur="#8f76bb" fenetres="#ffe6a8" t={t} /><Quai />
		<Train x={1100 - 1250 * entre(t, 0.8, 4.0)} /><Panneau x={300} y={420} texte="SHIBUYA" />
		<Chien x={640} y={694} s={0.85} t={t} queue={entre(t, 2.6, 3.4) * 14} />
		<g opacity={entre(t, 0.2, 0.7)}><rect x={420} y={296} width={440} height={86} rx={43} fill="#ffd23f" /><text x={640} y={354} textAnchor="middle" fontFamily={INTER} fontWeight={900} fontSize={50} fill={SOMBRE}>Hachiko</text></g>
	</Svg></Haut>
); };
// 3. « Un jour de mai 1925, le maître n'est pas rentré : il était mort au travail. »
const P3: React.FC = () => { const t = useT(); return (
	<Haut><Svg zoom={1.06 - t * 0.008}><Ciel id="c3" haut="#141332" bas="#3d2f66" />
		{Array.from({length: 40}, (_, i) => <circle key={i} cx={(i * 263) % 1080} cy={(i * 97) % 420} r={2 + (i % 3)} fill="#fff" opacity={0.3 + 0.3 * Math.sin(t * 2 + i)} />)}
		<Ville couleur="#2c2752" fenetres="#ffd27a" t={t} /><Quai couleur="#2f2850" /><Lueur x={200} y={560} r={180} c="#ffd27a" /><rect x={196} y={380} width={10} height={320} fill="#1b1733" />
		<Train x={60 - 1300 * entre(t, 0.4, 3.6)} couleur="#7a3b52" /><Chien x={640} y={694} s={0.85} t={t} tete={6} />
		<g transform={`translate(850 ${430 + (1 - entre(t, 0.1, 0.6)) * -40})`} opacity={entre(t, 0.1, 0.6)}><rect x={-110} y={-90} width={220} height={240} rx={16} fill="#fff8ea" /><rect x={-110} y={-90} width={220} height={60} rx={16} fill="#d84b4b" />
			<text x={0} y={-48} textAnchor="middle" fontFamily={INTER} fontWeight={900} fontSize={38} fill="#fff">MAI</text><text x={0} y={70} textAnchor="middle" fontFamily={INTER} fontWeight={900} fontSize={84} fill={SOMBRE}>1925</text></g>
	</Svg></Haut>
); };
// 4. « Le lendemain… Et le jour d'après. Il est revenu pendant presque dix ans. »
const P4: React.FC = () => { const t = useT(); const an = Math.min(1935, 1925 + Math.floor(entre(t, 2.4, 6.6) * 10)), hiver = an % 2 === 1;
	return (
		<Haut><Svg zoom={1.03 + t * 0.006}><Ciel id="c4" haut={hiver ? '#7c8fc9' : '#6c5fd6'} bas={hiver ? '#dfe6f5' : '#f6b38c'} /><Ville couleur={hiver ? '#8d97c0' : '#9a7fc4'} t={t} /><Quai couleur={hiver ? '#59628a' : '#4a3f6b'} />
			{Array.from({length: 46}, (_, i) => { const y = ((i * 131 + t * (hiver ? 60 : 90)) % 1000) - 40, x = (i * 211 + Math.sin(t + i) * 30) % 1080;
				return hiver ? <circle key={i} cx={x} cy={y} r={5 + (i % 3) * 2} fill="#fff" opacity={0.85} /> : <ellipse key={i} cx={x} cy={y} rx={12} ry={6} fill={i % 2 ? '#f08a3c' : '#d9502f'} transform={`rotate(${t * 80 + i * 40} ${x} ${y})`} />; })}
			<Horloge x={250} y={420} h={6 + t * 0.6} /><Chien x={600} y={694} s={0.85} t={t} tete={-3} />
			<g transform="translate(860 410)"><rect x={-120} y={-80} width={240} height={150} rx={20} fill="rgba(255,255,255,0.92)" /><text x={0} y={30} textAnchor="middle" fontFamily={INTER} fontWeight={900} fontSize={92} fill={SOMBRE}>{an}</text></g>
		</Svg></Haut>
	);
};
// 5. « En 1932, un journal a raconté son histoire : tout le Japon l'a connu. »
const P5: React.FC = () => { const t = useT(), k = entre(t, 0, 0.6); return (
	<Haut><Svg zoom={1.0 + t * 0.015}><Ciel id="c5j" haut="#3b3170" bas="#8a6fc4" />
		{Array.from({length: 7}, (_, i) => <rect key={i} x={-60 + i * 170} y={-40 + ((i * 97 + t * 30) % 900)} width={150} height={110} rx={6} fill="#efe6d2" opacity={0.18} transform={`rotate(${i * 13 - 30})`} />)}
		<g transform={`translate(540 ${548 + (1 - k) * 80}) rotate(${-4 + 2 * k}) scale(${0.6 + 0.08 * k})`} opacity={k}>
			<rect x={-330} y={-330} width={660} height={640} rx={10} fill="#f6efdf" /><rect x={-300} y={-300} width={600} height={70} fill={SOMBRE} />
			<text x={0} y={-250} textAnchor="middle" fontFamily={INTER} fontWeight={900} fontSize={52} fill="#f6efdf">1932</text>
			<rect x={-300} y={-205} width={300} height={260} fill="#e4d8bd" /><g transform="translate(-150 40) scale(0.62)"><Chien x={0} y={0} t={t} /></g>
			{Array.from({length: 9}, (_, i) => <rect key={i} x={25} y={-195 + i * 30} width={i % 3 === 2 ? 180 : 270} height={12} rx={6} fill="#b9ad94" />)}
			{Array.from({length: 7}, (_, i) => <rect key={'b' + i} x={-300} y={85 + i * 30} width={i % 4 === 3 ? 380 : 600} height={12} rx={6} fill="#b9ad94" />)}
		</g>
	</Svg></Haut>
); };
// 6. « Aujourd'hui, sa statue attend toujours devant la gare. »
const P6: React.FC = () => { const t = useT(); return (
	<Haut><Svg zoom={1.08 - t * 0.012}><Ciel id="c5" haut="#7fb3f0" bas="#fde2b8" /><Lueur x={860} y={260} r={260} c="#fff2b0" /><Ville couleur="#b7a3d8" t={t} />
		<rect x={0} y={700} width={1080} height={260} fill="#a99bc9" />
		<rect x={330} y={600} width={420} height={260} rx={12} fill="#7d6f9e" /><rect x={300} y={580} width={480} height={40} rx={10} fill="#6a5d8a" />
		<rect x={410} y={644} width={260} height={84} rx={8} fill="#d4b26a" /><text x={540} y={702} textAnchor="middle" fontFamily={INTER} fontWeight={900} fontSize={44} fill="#3a2a10">HACHIKO</text>
		<Chien x={520} y={585} s={0.82} t={t} bronze />
		{[0, 1, 2, 3, 4, 5].map((i) => <circle key={i} cx={300 + i * 96} cy={880} r={18} fill={['#ff6b8b', '#ffd23f', '#ff9f1c'][i % 3]} />)}
	</Svg></Haut>
); };

export const PLANS: [number, number, React.FC][] = [
	[0, DUREE, () => <FondHypnotique />],
	[0, 2.6, P1],
	[2.6, 6.6, P2],
	[6.6, 11.3, P3],
	[11.3, 18.6, P4],
	[18.6, 22.9, P5],
	[22.9, DUREE, P6],
	[0, DUREE, () => <SousTitresHaut mots={minutage.mots} titre="Le chien qui attendait à la gare" />],
];
