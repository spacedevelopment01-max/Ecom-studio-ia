// « Il triche ? » : le chat qui tombe sur le dos. LE NIVEAU D'ANIMATION ATTENDU (3.34) : chaque mouvement a un poids, une cause et une suite (l'élan,
// le dépassement, la retombée, ce qui traîne derrière), chaque lieu est un vrai décor en volume, meublé, à plusieurs profondeurs, et rien ne reste figé. 25,9 s, 7 plans
// calés sur la voix. Le dessin se modèle tout seul : on écrit des formes simples, pleines, sans contour noir, et <Plan> les montre en pâte à modeler.
// Faits : Marey, 1894, 12 images par seconde ; des savants disaient que le chat prenait appui sur la main ; pattes avant serrées contre le
// cou, pattes arrière tendues, puis l'inverse (Comptes rendus de l'Académie des sciences, La Nature).
import React from 'react';
import {Couche, Plan} from '../scene';
import {Arrive, Choc, TitreHaut, Vitesse, borne, doux, file, hasard, pose, rebond} from '../gestes';
import {Bloc, PiecePate, SallePate, tonDedans} from '../decors-pate';

const PI = Math.PI, C = {clair: '#ffcf7d', poil: '#f7a03c', fonce: '#c4681c', raie: '#b95a1d', ventre: '#ffecd0', rose: '#ff8fa3', encre: '#1c1230'}, n = (x: number) => x.toFixed(1);
/** de `a` à `b` entre les secondes `t0` et `t1` */
const va = (t: number, t0: number, t1: number, a: number, b: number) => a + (b - a) * doux((t - t0) / (t1 - t0));

/* ---------- le chat : deux moitiés qui roulent chacune de leur côté ---------- */
const TUBE = 'M-6 -70L120 -82A82 82 0 0 1 120 82L-6 70Z';
/** une moitié : un tube rayé. `roule` : 0 = pattes en bas, PI = pattes en l'air ; `tend` : 0 = pattes rentrées, 1 = tendues */
const Moitie: React.FC<{roule: number; tend: number; t: number; avant?: boolean}> = ({roule, tend, t, avant}) => {
	const tour = (milieu: number, large: number) => Array.from({length: 15}, (_, i) => milieu + large * (i / 7 - 1)).filter((a) => Math.sin(a) > -0.03);   // la partie d'une bande tournée vers nous
	const V = tour(roule, 0.8).map((a) => 81 * Math.cos(a)), dos = tour(roule + PI, 1.2);
	const pattes = [-0.5, 0.5].map((d, i) => {
		const a = roule + d, s = Math.sin(a), c = Math.cos(a), l = 50 + 108 * tend, x = 124 + 17 * (i ? 1 : -1), px = x + (avant ? 30 : 4) * tend + Math.sin(t * 12 + i * 2.4 + (avant ? 0 : 1.2)) * 13 * tend, py = c * (46 + l);
		return {s, e: (
			<g key={i}>
				<path d={`M${n(x)} ${n(46 * c)}Q${n(x + 44 - 34 * tend)} ${n(c * (46 + l * 0.55))} ${n(px)} ${n(py)}`} stroke={s < 0 ? C.fonce : C.poil} strokeWidth={46} strokeLinecap="round" fill="none" />
				<ellipse cx={px} cy={py} rx={31} ry={28} fill={s < 0 ? '#e6c79c' : C.ventre} />
				{s > 0.5 && <g fill={C.rose}><ellipse cx={px} cy={py + 6} rx={12} ry={9} />{[-13, 0, 13].map((k) => <circle key={k} cx={px + k} cy={py - 9 + Math.abs(k) * 0.3} r={5.5} />)}</g>}
			</g>
		)};
	});
	return (
		<g>
			{pattes.filter((p) => p.s < 0).map((p) => p.e)}
			<path d={TUBE} fill="url(#chat-poil)" />
			<g clipPath="url(#chat-tube)">
				{V.length > 1 && <rect x={14} y={Math.min(...V)} width={170} height={Math.max(...V) - Math.min(...V)} rx={40} fill={C.ventre} opacity={0.95} />}
				{[24, 68, 112].map((x) => dos.length > 1 && <path key={x} d={'M' + dos.map((a) => `${n(x + 16 * Math.sin(a))} ${n(84 * Math.cos(a))}`).join('L')} stroke={C.raie} strokeWidth={19} strokeLinecap="round" strokeLinejoin="round" fill="none" />)}
				<path d="M-10 40Q100 62 220 30V100H-10Z" fill="#7a2f12" opacity={0.2} />
			</g>
			{pattes.filter((p) => p.s >= 0).map((p) => p.e)}
		</g>
	);
};
type Regard = 'peur' | 'malin';
const Tete: React.FC<{x: number; y: number; r: number; regard: Regard; t: number}> = ({x, y, r, regard, t}) => {
	const peur = regard === 'peur', h = Math.sin(t * 1.7 + 0.4) > 0.988 ? 0.12 : 1;
	return (
		<g transform={`translate(${n(x)} ${n(y)}) rotate(${n(r)})`}>
			{[-1, 1].map((k) => <g key={k}><path d={`M${k * 16} -58Q${k * 48} -122 ${k * 74} -126Q${k * 96} -80 ${k * 86} -16Z`} fill={C.poil} /><path d={`M${k * 42} -64Q${k * 58} -100 ${k * 70} -102Q${k * 80} -74 ${k * 76} -42Z`} fill={C.rose} opacity={0.8} /></g>)}
			<ellipse rx={98} ry={82} fill="url(#chat-poil)" />
			{[-24, 0, 24].map((k) => <path key={k} d={`M${k} -76L${k * 0.7} ${k ? -52 : -44}`} stroke={C.raie} strokeWidth={12} strokeLinecap="round" />)}
			<path d="M-52 36Q-48 8 0 10Q48 8 52 36Q42 74 0 74Q-42 74 -52 36Z" fill={C.ventre} />
			{[-1, 1].map((k) => (
				<g key={k} transform={`translate(${k * 42} -10) scale(1 ${h})`}>
					<ellipse rx={27} ry={peur ? 31 : 24} fill="#fff" /><ellipse cx={k * -3} cy={peur ? 1 : 3} rx={peur ? 18 : 13} ry={peur ? 23 : 19} fill={C.encre} /><circle cx={-8} cy={-9} r={7} fill="#fff" />
					{!peur && <path d="M-32 -7Q0 -19 32 -7L32 -38L-32 -38Z" fill={C.poil} />}
				</g>
			))}
			<path d="M-10 20L10 20L0 31Z" fill={C.rose} stroke={C.rose} strokeWidth={5} strokeLinejoin="round" />
			{peur ? <ellipse cx={0} cy={50} rx={13} ry={11 + 3 * Math.sin(t * 9)} fill="#7a2338" /> : <path d="M0 33Q-4 50 -24 46M0 33Q4 50 28 42" stroke="#8a4a2a" strokeWidth={6} fill="none" strokeLinecap="round" />}
			{[-1, 1].map((k) => [0, 1].map((i) => <path key={`${k}${i}`} d={`M${k * 60} ${34 + i * 14}Q${k * 100} ${28 + i * 20} ${k * 138} ${n(22 + i * 30 + 6 * Math.sin(t * 7 + i + k))}`} stroke="#fff" strokeWidth={4} fill="none" strokeLinecap="round" opacity={0.85} />))}
		</g>
	);
};
type ChatP = {x: number; y: number; s?: number; t: number; av?: number; ar?: number; tav?: number; tar?: number; pli?: number; penche?: number; tete?: number; queue?: number; regard?: Regard};
/** `av`, `ar` : le tour de l'avant et de l'arrière ; `pli` : il se plie en deux ; `tete` en degrés ; `queue` : 0 = elle traîne derrière, 1 = en l'air */
const Chat: React.FC<ChatP> = ({x, y, s = 1, t, av = PI, ar = PI, tav = 1, tar = 1, pli = 0, penche = 0, tete = 180, queue = 0, regard = 'peur'}) => {
	const p = (pli * PI) / 180; let qx = 176, qy = -34 * Math.cos(ar), an = 0.25 * Math.cos(ar); const Q = [`M${qx} ${n(qy)}`];
	for (let i = 0; i < 13; i++) { an += 0.17 * queue + 0.17 * Math.sin(t * 5.2 - i * 0.55) * (1 - 0.45 * queue); qx += 21 * Math.cos(an); qy -= 21 * Math.sin(an); Q.push(`${n(qx)} ${n(qy)}`); }
	return (
		<g transform={`translate(${n(x)} ${n(y)}) rotate(${n(penche)}) scale(${s})`}>
			<defs><linearGradient id="chat-poil" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={C.clair} /><stop offset="0.45" stopColor={C.poil} /><stop offset="1" stopColor="#e07f24" /></linearGradient><clipPath id="chat-tube"><path d={TUBE} /></clipPath></defs>
			<g transform={`rotate(${n(-pli)}) scale(-1 1)`}><path d={Q.join('L')} stroke={C.poil} strokeWidth={34} strokeLinecap="round" strokeLinejoin="round" fill="none" /><path d={'M' + Q.slice(-3).join('L').replace('M', '')} stroke={C.raie} strokeWidth={34} strokeLinecap="round" strokeLinejoin="round" fill="none" /></g>
			<circle r={69} fill={C.poil} />
			<g transform={`rotate(${n(-pli)}) scale(-1 1)`}><Moitie roule={ar} tend={tar} t={t} /></g>
			<g transform={`rotate(${n(pli)})`}><Moitie avant roule={av} tend={tav} t={t} /></g>
			<Tete x={226 * Math.cos(p)} y={226 * Math.sin(p) - 26 * Math.cos((tete * PI) / 180)} r={tete} regard={regard} t={t} />
		</g>
	);
};

/* ---------- les décors ---------- */
const Fond: React.FC<{id: string; c: string[]}> = ({id, c}) => <><linearGradient id={id} x1="0" y1="0" x2="0" y2="1">{c.map((x, i) => <stop key={i} offset={i / (c.length - 1)} stopColor={x} />)}</linearGradient><rect x={-900} y={-900} width={2900} height={3800} fill={`url(#${id})`} /></>;
/** une fenêtre d'immeuble : ses volets, sa vitre allumée ou non, et parfois un pot de fleurs sur le rebord */
const Fenetre: React.FC<{lit: boolean; pot: boolean; c: string}> = ({lit, pot, c}) => (
	<g>
		{[-88, 248].map((x) => <g key={x}><rect x={x} y={-4} width={80} height={308} rx={10} fill={c} />{[0, 1, 2, 3, 4].map((i) => <rect key={i} x={x + 13} y={16 + i * 57} width={54} height={40} rx={9} fill="#ffffff" opacity={0.16} data-argile="fin" />)}</g>)}
		<rect width={240} height={300} rx={12} fill="#fff3df" />{[0, 1, 2, 3].map((i) => <rect key={i} x={20 + (i % 2) * 106} y={20 + Math.floor(i / 2) * 136} width={94} height={124} rx={6} fill={lit ? '#ffc95e' : '#4a5296'} data-ton={lit ? 'rien' : undefined} data-argile="fin" />)}
		<rect x={-24} y={294} width={288} height={34} rx={12} fill="#f0dfc4" />
		{pot && <g transform="translate(120 294)">{[-34, 0, 34].map((x, i) => <g key={x}><path d={`M${x * 0.4} -56Q${x} -90 ${x * 1.3} ${-112 - 20 * (i % 2)}`} stroke="#4f9a5a" strokeWidth={10} strokeLinecap="round" fill="none" /><circle cx={x * 1.3} cy={-118 - 20 * (i % 2)} r={22} fill={['#ff6f7f', '#ffd23f', '#ff9a5a'][i]} /></g>)}<path d="M-56 -66H56L42 0H-42Z" fill="#c8663d" /><rect x={-62} y={-78} width={124} height={26} rx={10} fill="#dd7d4f" /></g>}
	</g>
);
/** les façades qui filent vers le haut : c'est le décor qui bouge, le chat reste sous nos yeux */
const Facades: React.FC<{t: number}> = ({t}) => (
	<>
		<Couche d={0.25}><PiecePate nom="lune" x={790} y={560 - t * 26} s={1.1} t={t} />{[0, 1, 2].map((i) => <PiecePate key={i} nom="nuage" x={250 + i * 330 + t * 14} y={520 + i * 260 - t * 60} s={0.8 + 0.16 * i} c="#f3b6b0" c2="#c986a6" />)}</Couche>
		<Couche d={0.45}><g transform={`translate(0 ${n(-t * 90)})`}><Bloc ton="#c8b0ea #8a5ab0 0.42">{[0, 1, 2, 3, 4, 5].map((i) => <PiecePate key={i} nom={i % 2 ? 'immeuble_ancien' : 'immeuble'} x={-260 + i * 330} y={2560} s={1.5 + 0.34 * hasard(i + 3)} etat="nuit" c={['#c9788a', '#b98ad0', '#d9a07a'][i % 3]} />)}</Bloc></g></Couche>
		<Couche d={0.9}><g data-ton="#c4a2dc">
			{[-500, 836].map((x, k) => (
				<g key={x}><Bloc><rect x={x} y={-900} width={740} height={3800} fill={k ? '#c76f62' : '#b9807a'} /></Bloc>
					{Array.from({length: 8}).map((_, i) => { const y = ((((i * 470 - t * 1150 + k * 210) % 3760) + 3760) % 3760) - 1000; return (
						<g key={i} transform={`translate(${k ? x + 118 : x + 400} ${Math.round(y)})`}><Bloc><Fenetre lit={hasard(i * 3 + k) > 0.35} pot={i % 2 === k} c={k ? '#3f8a86' : '#7a5fb0'} />{[0, 1, 2].map((b) => <rect key={b} x={(k ? -104 : 250) + 34 * (b % 2)} y={352 + b * 30} width={74} height={24} rx={7} fill={k ? '#dd8a76' : '#d0988e'} />)}</Bloc></g>); })}
				</g>
			))}
		</g></Couche>
	</>
);
/** deux mains de savant (la manche, la manchette, le bouton doré), qui tiennent les pattes puis s'ouvrent */
const Main: React.FC<{x: number; y: number; ouvre: number}> = ({x, y, ouvre}) => (
	<g transform={`translate(${n(x)} ${n(y - 150 * ouvre)})`}>
		<rect x={-84} y={-900} width={168} height={790} rx={30} fill="#33406e" /><rect x={-78} y={-142} width={156} height={66} rx={16} fill="#f6f0e2" /><circle cx={48} cy={-109} r={12} fill="#e0a93f" />
		<path d="M-62 -84H62Q80 -30 58 22H-58Q-80 -30 -62 -84Z" fill="#f2bd98" />
		{[-46, -15, 16, 47].map((k, i) => <rect key={k} x={n(k - 17 + k * 0.35 * ouvre)} y={-8} width={34} height={n(70 - 22 * ouvre)} rx={17} fill={i % 2 ? '#e8ab84' : '#f2bd98'} transform={`rotate(${n(-k * 0.5 * ouvre)} ${k} 0)`} />)}
	</g>
);
/** un savant vu de dos, au premier rang : son haut-de-forme, ses oreilles, son col, et le doigt qui accuse */
const Savant: React.FC<{x: number; t: number; i: number; doigt?: number}> = ({x, t, i, doigt = 0}) => { const c = ['#3f6a9a', '#a5464f'][i], f = ['#2c4c72', '#7a2f38'][i]; return (
	<g transform={`translate(${x} ${n(1330 + 9 * Math.sin(t * 2.6 + i * 2))}) rotate(${n(2.2 * Math.sin(t * 1.9 + i))})`}>
		{doigt > 0 && <g transform={`rotate(${n(-46 * (1 - doigt))} 150 260)`}><path d="M150 330L192 96" stroke={c} strokeWidth={74} strokeLinecap="round" /><path d="M189 112L194 84" stroke="#f6f0e2" strokeWidth={78} /><circle cx={198} cy={40} r={38} fill="#f2bd98" /><path d="M200 34L208 -62" stroke="#f2bd98" strokeWidth={28} strokeLinecap="round" /></g>}
		<path d="M-222 760Q-222 214 -128 158Q0 112 128 158Q222 214 222 760Z" fill={c} /><path d="M0 214V760" stroke={f} strokeWidth={12} strokeLinecap="round" /><path d="M-88 172Q0 232 88 172L70 118H-70Z" fill="#f6f0e2" />
		{[-1, 1].map((k) => <ellipse key={k} cx={k * 92} cy={40} rx={20} ry={30} fill="#f2bd98" />)}<ellipse cx={0} cy={36} rx={92} ry={104} fill={['#7a4a2c', '#c9b8a8'][i]} />
		<path d="M-88 -30L-98 -214Q0 -240 98 -214L88 -30Z" fill="#2f2a44" /><rect x={-91} y={-86} width={182} height={44} rx={6} fill={['#e0a93f', '#5d9ac8'][i]} /><rect x={-150} y={-50} width={300} height={36} rx={18} fill="#2f2a44" />
	</g>
); };
/** la caméra de 1894 : du cuir vert, du laiton, une manivelle qui tourne */
const Camera: React.FC<{x: number; y: number; t: number}> = ({x, y, t}) => (
	<g transform={`translate(${x} ${y})`}>
		{[-120, 0, 120].map((k) => <path key={k} d={`M0 120L${k} 520`} stroke="#2b333b" strokeWidth={24} strokeLinecap="round" />)}
		<rect x={-170} y={-130} width={300} height={260} rx={18} fill="#1f4a45" /><rect x={-170} y={-130} width={300} height={70} rx={18} fill="#2f6f66" /><rect x={-146} y={-104} width={252} height={208} rx={10} fill="none" stroke="#d6a24a" strokeWidth={7} />
		<rect x={126} y={-62} width={70} height={124} rx={12} fill="#c98f35" /><rect x={190} y={-76} width={34} height={152} rx={12} fill="#e9bd62" />
		<g transform={`translate(-30 0) rotate(${n(t * 520)})`}><rect x={-12} y={-12} width={118} height={24} rx={12} fill="#e9bd62" /><circle cx={100} r={24} fill="#2b1a10" /></g><circle cx={-30} r={26} fill="#c98f35" />
	</g>
);
/** les phases du demi-tour, dans l'ordre où la caméra les a prises */
const PHASES: Partial<ChatP>[] = [{}, {pli: -24}, {av: 2.1, ar: 3.3, tav: 0.2, pli: -26, tete: 110}, {av: 0.5, ar: 3.3, tav: 0.1, pli: -18, tete: 25}, {av: 0, ar: 1.7, tar: 0.25, pli: 6, tete: 0}, {av: 0, ar: 0, tete: 0}];
/** la flèche qui montre ce qui roule : elle passe derrière le corps, puis devant (`k` de 0 à 1), autour du milieu de la moitié (`x`, `y`), penchée comme elle */
const Tour: React.FC<{x: number; y: number; r: number; k: number; devant?: boolean}> = ({x, y, r, k, devant}) => {
	const pt = (u: number) => { const a = PI * (u - 0.5); return [-64 * Math.cos(a), 204 * Math.sin(a), Math.atan2(204 * Math.cos(a), 64 * Math.sin(a)) * 180 / PI]; }, [fx, fy, fa] = pt(borne(k)), o = borne(k * 8) * borne((1.25 - k) * 5);
	return (
		<g transform={`translate(${n(x)} ${n(y)}) rotate(${n(r)})`} opacity={n(o)} fill="none" stroke="#7df0ff" strokeWidth={15} strokeLinecap="round">
			{!devant && <path d="M0 204A64 204 0 0 0 0 -204" strokeDasharray="2 34" opacity={0.7} />}
			{devant && <><path d={'M' + Array.from({length: 17}, (_, i) => pt((borne(k) * i) / 16)).map((q) => `${n(q[0])} ${n(q[1])}`).join('L')} strokeLinejoin="round" /><path d="M-34 -34L6 0L-34 34" transform={`translate(${n(fx)} ${n(fy)}) rotate(${n(fa)})`} strokeWidth={18} strokeLinejoin="round" /></>}
		</g>
	);
};
/** la chute : de plus en plus vite, puis l'écrasement qui rebondit */
const SOL = 22.31, CASSE = 24.75, choc = (t: number) => (t < SOL ? 0 : Math.exp(-(t - SOL) * 7.5) * Math.cos((t - SOL) * 21));

export const PLANS: [number, number, React.FC][] = [
	// « Ce chat tombe sur le dos. Et il va retomber sur ses pattes. »
	[0, 2.6, () => (<>
		<Plan debut={0} fin={2.6} sansEntree nuit cam={(t) => ({z: 1.08 + 0.03 * t + 0.14 * pose((t - 1.2) / 0.5), x: -84 * pose((t - 1.2) / 0.5), y: -90, r: -4 + 2.8 * t})}>{(t) => (<>
			<Fond id="soir" c={['#1b1450', '#5a2f8f', '#e0627a', '#ffb36b']} /><Facades t={t} />
			<Vitesse t={t} x={540} y={860} largeur={860} longueur={420} nombre={11} couleur="#ffe9cf" />
			<Chat x={530 + 16 * Math.sin(t * 2.1)} y={880 + 20 * Math.sin(t * 2.9)} s={1.16} t={t} penche={-5 + 7 * Math.sin(t * 2.4)} pli={-7 + 6 * Math.sin(t * 3.4)} tete={176 + 9 * Math.sin(t * 3.1 - 0.6)} />
		</>)}</Plan>
		<TitreHaut texte="Il *triche* ou pas ?" y={215} taille={112} />
	</>)],
	// « Sauf qu'en l'air, il n'a rien pour pousser : pas de mur, pas de sol, rien. »
	[2.6, 6.5, () => (<>
		<Plan debut={2.6} fin={6.5} nuit cam={(t) => ({z: 1.2 - 0.34 * pose((t - 5.85) / 0.6), x: 0, y: -40})}>{(t) => { const mur = file((t - 5.15) / 0.5), sol = file((t - 5.8) / 0.5), seul = pose((t - 5.85) / 0.6); return (<>
			<Fond id="vide" c={['#131a4a', '#2a3a86', '#4a5cae']} />
			<Couche d={0.4}><Bloc>{Array.from({length: 26}).map((_, i) => <circle key={i} cx={n(-300 + 1680 * hasard(i))} cy={n(-200 + 1500 * hasard(i + 70))} r={n(4 + 5 * hasard(i + 9))} fill="#ffeeb8" data-argile={i % 4 ? 'plat' : undefined} />)}</Bloc><PiecePate nom="lune" x={846} y={560} s={1.2} t={t} /></Couche>
			<Couche d={0.6}>{([[150, 470], [330, 640], [690, 380], [950, 860]] as [number, number][]).map(([x, y], i) => <PiecePate key={x} nom="etoile" x={x} y={y} s={0.8} t={t + i} />)}{[0, 1, 2].map((i) => <PiecePate key={i} nom="nuage" x={60 + i * 500 + (t - 2.6) * 22} y={1240 + 130 * (i % 2)} s={1.1} c="#aebcf0" c2="#7f8fd6" />)}</Couche>
			<Arrive t={t} a={4.5} de="droite" x={960} y={840}><g transform={`translate(0 ${n(1700 * mur)}) rotate(${n(24 * mur)} 960 1300)`}>{Array.from({length: 24}).map((_, i) => <rect key={i} x={850 + (i % 2) * 118 - (Math.floor(i / 2) % 2) * 56} y={420 + Math.floor(i / 2) * 70} width={110} height={62} rx={8} fill={['#c8553d', '#b54a35', '#d9694e'][i % 3]} />)}</g></Arrive>
			<Arrive t={t} a={5.15} de="bas" x={540} y={1230}><g transform={`translate(0 ${n(1500 * sol)}) rotate(${n(-14 * sol)} 540 1230)`}>{[0, 1, 2].map((i) => <rect key={i} x={-60 + i * 400} y={1205} width={392} height={74} rx={10} fill={['#2f6f66', '#87552a', '#a86f38'][i]} />)}</g></Arrive>
			<Chat x={520} y={840 + 16 * Math.sin(t * 2.6)} s={1.02} t={t} penche={-6 * pose((t - 4.7) / 0.4) + 10 * pose((t - 5.4) / 0.5)} pli={5 * Math.sin(t * 3)} tar={0.85} tete={180 + 14 * Math.sin(t * 2.2)} />
		</>); }}</Plan>
		<TitreHaut texte="*Rien* pour pousser" a={0.85} />
	</>)],
	// « Des savants étaient sûrs qu'il trichait, avec un coup de patte sur la main qui le lâche. »
	[6.5, 10.4, () => (<>
		<Plan debut={6.5} fin={10.4} cam={(t) => ({z: 1.06 + 0.36 * pose((t - 8.1) / 0.55) - 0.24 * pose((t - 9.75) / 0.4), x: 30, y: -100 - 120 * pose((t - 8.1) / 0.55) + 90 * pose((t - 9.75) / 0.4)})} secousse={(t) => (t > 8.8 && t < 9.05 ? 26 : 0)}>{(t) => { const coup = t < 8.75 ? 0 : Math.exp(-(t - 8.75) * 6) * Math.cos((t - 8.75) * 17), ouvre = pose((t - 9.72) / 0.35), chute = 700 * file((t - 9.78) / 0.62); return (<>
			<Couche d={0.8}><SallePate mur="#2f7a6b" motif="panneaux" sol="#a5744a" plinthe="#1f5a50"><PiecePate nom="cadre" x={540} y={470} s={1.1} /><PiecePate nom="bibliotheque" x={60} y={1190} s={1.3} /><PiecePate nom="bibliotheque" x={1030} y={1190} s={1.3} /></SallePate><PiecePate nom="horloge" x={540} y={760} s={0.9} t={t} /></Couche>
			<Chat x={540} y={930 - 34 * coup + chute} s={1.06} t={t} tav={0.8 + 0.34 * Math.max(0, coup)} tar={0.8 + 0.34 * Math.max(0, coup)} pli={-6 - 10 * coup} tete={180 + 8 * Math.sin(t * 2.4)} regard={t < 8.15 ? 'peur' : 'malin'} />
			<Main x={704} y={722 - 60 * Math.max(0, coup)} ouvre={ouvre} /><Main x={398} y={722 - 60 * Math.max(0, coup)} ouvre={ouvre} />
			<Choc t={t} a={8.75} x={704} y={760} couleur="#ffd23f" force={0.8} poussiere={false} /><Choc t={t} a={8.75} x={398} y={760} couleur="#ffd23f" force={0.8} poussiere={false} />
			<Couche d={1.25}><Savant x={214} t={t} i={0} doigt={pose((t - 7.35) / 0.45)} /><Savant x={884} t={t} i={1} /></Couche>
		</>); }}</Plan>
		<TitreHaut texte="*Tricheur !*" a={1.14} fin={3.2} y={1040} taille={150} vive="#ff5d4d" />
	</>)],
	// « Alors en 1894, un Français le filme, image par image. »
	[10.4, 14.65, () => (<>
		<Plan debut={10.4} fin={14.65} nuit cam={(t) => ({z: 1.5 - 0.48 * pose((t - 11.75) / 0.6) + 0.02 * (t - 10.4), x: 250 * (1 - pose((t - 11.75) / 0.6)), y: -110 + 60 * pose((t - 11.75) / 0.6) + 14 * (t - 10.4)})}>{(t) => (<>
			<Couche d={0.9}><SallePate mur="#a5765a" motif="planches" sol="#8a6a50">
				<path d="M400 396H1160" stroke="#6a4028" strokeWidth={30} strokeLinecap="round" /><path d="M470 410H1010V1180Q970 1150 930 1180T840 1180T750 1180T660 1180T570 1180T470 1180Z" fill="#3a3550" />{[540, 640, 760, 880, 960].map((x, i) => <path key={x} d={`M${x} 430Q${x + 14 * (i % 2 ? 1 : -1)} 760 ${x} 1140`} stroke="#2a2640" strokeWidth={16} strokeLinecap="round" fill="none" data-argile="fin" />)}
				<rect x={944} y={450} width={62} height={690} rx={12} fill="#f0dfb8" />{Array.from({length: 12}).map((_, i) => <rect key={i} x={950} y={480 + i * 56} width={i % 5 ? 22 : 40} height={9} rx={4} fill="#5a3a2a" data-argile="plat" />)}
			</SallePate></Couche>
			{PHASES.map((p, i) => { const u = t - 12.45 - i * 0.34; return u < 0 ? null : <Chat key={i} {...p} x={704} y={580 + 540 * (i / 5) ** 1.15} s={0.42 + 0.05 * Math.exp(-u * 9)} t={12 + i * 0.2} />; })}
			{PHASES.map((_, i) => { const u = t - 12.45 - i * 0.34; return u < 0 || u > 0.14 ? null : <rect key={i} x={-900} y={-900} width={2900} height={3800} fill="#fff6dc" opacity={n(0.5 * (1 - u / 0.14))} />; })}
			<Couche d={1.12}><Camera x={236} y={1010} t={t} /></Couche>
		</>)}</Plan>
		<TitreHaut texte="*1894*" a={0.36} fin={3.35} taille={170} /><TitreHaut texte="12 images par seconde" a={3.4} taille={92} />
	</>)],
	// « Et là, on voit le truc. »
	[14.65, 15.7, () => (
		<Plan debut={14.65} fin={15.7} nuit sansSortie cam={(t) => ({z: 1 + 1.12 * file((t - 15.22) / 0.48), x: 0, y: -100})}>{(t) => { const o = -2480 * (1 - pose((t - 14.55) / 0.72)); return (<>
			<Bloc>{Array.from({length: 9}).map((_, i) => <rect key={i} x={-760 + i * 290} y={-900} width={284} height={3800} rx={12} fill={['#a86f42', '#98613a', '#b57a4a'][i % 3]} />)}</Bloc>
			<g transform={`translate(0 ${n(o)}) rotate(${n(-3 * (1 - doux((t - 15.22) / 0.44)))} 540 860)`}><rect x={90} y={-3600} width={900} height={7000} fill="#0b0910" />
				{Array.from({length: 44}).map((_, i) => <g key={i}>{[112, 916].map((x) => <rect key={x} x={x} y={-3560 + i * 155} width={52} height={74} rx={12} fill="#5b4028" />)}</g>)}
				{[-2, -1, 0, 1, 2, 3].map((i) => [i, PHASES[(i + 6) % 6]] as const).map(([i, p]) => <g key={i} transform={`translate(540 ${860 + 620 * i})`}><rect x={-350} y={-290} width={700} height={580} rx={18} fill="#16307c" /><Chat {...p} x={0} y={0} s={0.6} t={12 + i * 0.2} /></g>)}
			</g>
			<rect x={-900} y={-900} width={2900} height={3800} fill="#fff" opacity={n(0.9 * file((t - 15.42) / 0.28))} />
		</>); }}</Plan>
	)],
	// « Un, il se plie en deux. Deux, il rentre les pattes avant, et tout l'avant tourne. Trois, l'arrière suit. »
	[15.7, 21.9, () => (<>
		<Plan debut={15.7} fin={21.9} sansEntree nuit cam={(t) => ({z: 1.02 + 0.2 * pose((t - 17.4) / 0.6) - 0.16 * pose((t - 20.3) / 0.5), x: -130 * pose((t - 17.4) / 0.6) + 190 * pose((t - 20.3) / 0.5), y: -60 + 50 * pose((t - 17.4) / 0.6)})}>{(t) => {
			const av = va(t, 18.95, 20.15, PI, 0), ar = va(t, 18.95, 20.15, PI, PI + 0.22) + va(t, 20.75, 21.6, 0, -PI - 0.22), pli = -34 * rebond((t - 16.4) / 0.6) * (1 - doux((t - 20.95) / 0.75)), q = (pli * PI) / 180;
			const tourAv = {x: 540 + 128 * Math.cos(q), y: 860 + 128 * Math.sin(q), r: pli, k: (t - 18.9) / 1.2}, tourAr = {x: 540 - 128 * Math.cos(q), y: 860 + 128 * Math.sin(q), r: -pli, k: (t - 20.7) / 0.85};
			return (<>
				<Couche d={0.8}><Bloc><rect x={-900} y={-900} width={2900} height={3800} fill="#8a5a3a" /><rect x={-150} y={20} width={1380} height={1640} rx={30} fill="#c98a50" /><rect x={-96} y={74} width={1272} height={1532} rx={14} fill="#234a9e" data-argile="fin" />
					{Array.from({length: 11}).map((_, i) => <path key={i} d={`M-80 ${190 + i * 128}H1160M${-60 + i * 124} 92V1588`} stroke="#5f8ae0" strokeWidth={5} data-argile="plat" />)}<rect x={-190} y={1646} width={1460} height={52} rx={18} fill="#a86f3a" />{[['#ffffff', 120], ['#ffd23f', 300], ['#ff8fa3', 820]].map(([c, x]) => <rect key={x} x={x as number} y={1618} width={120} height={32} rx={14} fill={c as string} />)}</Bloc></Couche>
				<Vitesse t={t * 0.35} x={540} y={760} largeur={860} longueur={240} nombre={10} couleur="#bcd4ff" force={0.8} />
				<Tour {...tourAv} /><Tour {...tourAr} />
				<Chat x={540} y={860 + 12 * Math.sin(t * 1.6)} s={1.26} t={t * 0.45} av={av} ar={ar} pli={pli} tav={va(t, 18.15, 18.65, 1, 0) + va(t, 20.35, 20.75, 0, 1)} tar={va(t, 20.35, 20.75, 1, 0.1) + va(t, 21.45, 21.85, 0, 0.9)} tete={va(t, 18.8, 19.8, 180, 0)} />
				<Tour {...tourAv} devant /><Tour {...tourAr} devant />
				<rect x={-900} y={-900} width={2900} height={3800} fill="#fff" opacity={n(0.9 * (1 - borne((t - 15.7) / 0.28)))} />
			</>); }}</Plan>
		<TitreHaut texte="*1.* Il se plie" a={0.12} fin={1.6} /><TitreHaut texte="*2.* L'avant tourne" a={1.78} fin={4.45} /><TitreHaut texte="*3.* L'arrière suit" a={4.65} />
	</>)],
	// « Demi-tour complet, sans toucher à rien. » (et la chute, sans un mot : le vase qui tremblait depuis l'atterrissage finit par tomber)
	[21.9, 25.9, () => (<>
		<Plan debut={21.9} fin={25.9} cam={(t) => ({z: 1.04 + 0.05 * (t - 21.9) + 0.2 * pose((t - 23.65) / 0.7), x: -100 * pose((t - 23.65) / 0.7), y: -40 - 50 * pose((t - 23.65) / 0.7)})} secousse={(t) => (t > SOL && t < SOL + 0.24 ? 34 : t > CASSE && t < CASSE + 0.15 ? 14 : 0)}>{(t) => {
			const u = t - SOL, k = choc(t), leve = pose((u - 0.75) / 0.6), y = u < 0 ? 1090 - 860 * (1 - ((t - 21.6) / (SOL - 21.6)) ** 2) : 1090, w = borne((t - CASSE + 0.5) / 0.5), vase = u < 0 ? 0 : 13 * Math.exp(-u * 2.2) * Math.sin(u * 15) - 7 * doux((t - 23.85) / 0.5) * (1 - w), surpris = t > CASSE && t < CASSE + 0.55;
			return (<>
				<Couche d={0.8}><SallePate heure="soir" mur="#5a7fa8" motif="rayures" sol="#b9c6ce" lambris="#f0e2c8"><PiecePate nom="fenetre" x={270} y={520} s={1.05} etat="soir" c2="#ffb36b" /></SallePate><g data-ton={tonDedans('soir')} transform={`rotate(${n(vase * 0.6)} 800 520)`}><PiecePate nom="cadre" x={800} y={640} s={1.1} /></g></Couche>
				<Bloc ton={tonDedans('soir')}><PiecePate nom="canape" x={420} y={1226} s={1.16} c="#3f8a86" /><PiecePate nom="tapis" x={540} y={1330} s={1.3} c="#e2574f" /><path d="M985 1262V1060" stroke="#7a4e34" strokeWidth={34} /><ellipse cx={985} cy={1266} rx={92} ry={22} fill="#7a4e34" /><rect x={860} y={1040} width={250} height={34} rx={16} fill="#a5663a" /></Bloc>
				<ellipse cx={540} cy={1312} rx={n(u < 0 ? 90 + 150 * borne((t - 21.9) / 0.41) : 250 + 40 * k)} ry={30} fill="#4a1430" opacity={0.35} data-argile="plat" />
				<PiecePate nom="plante" x={-40} y={1330} s={1.05} t={t} />
				<Choc t={t} a={SOL} x={540} y={1318} force={1.5} />
				{u < 0 && <Vitesse t={t} x={540} y={y} largeur={520} longueur={420} couleur="#fff3df" />}
				<g transform={`translate(540 1306) scale(${n(1 + 0.2 * k) === '1.0' ? 1 : 1 + 0.2 * k} ${u < 0 ? 1.08 : 1 - 0.3 * k}) translate(-540 -1306)`}><Chat x={520} y={y} s={1.06} t={u < 0.6 ? t : t * 0.25} av={0} ar={0} tav={1} tar={1} pli={u < 0 ? 0 : 9 * k} tete={u < 0 ? 0 : 10 * k - 6 * leve + 14 * pose((t - CASSE) / 0.25)} queue={leve} regard={u > 0.75 && !surpris ? 'malin' : 'peur'} /></g>
				<Choc t={t} a={CASSE} x={800} y={1320} force={0.8} />
				<g transform={`translate(${n(985 - 185 * w)} ${n(1042 + 268 * w * w)}) rotate(${n(vase - 98 * w * w)})`}><path d="M-44 0Q-72 -90 -26 -130H26Q72 -90 44 0Z" fill="#ffe2b0" /><path d="M-57 -62Q0 -44 57 -62" stroke="#e2574f" strokeWidth={14} fill="none" />{[-1, 0, 1].map((i) => <g key={i}><path d={`M0 -130Q${i * 30} -210 ${n(i * 66 + vase * 2)} -260`} stroke="#3f7a5a" strokeWidth={10} fill="none" /><circle cx={n(i * 66 + vase * 2)} cy={-270 - (i ? 0 : 26)} r={32} fill={i ? '#fff0c2' : '#ffd23f'} /></g>)}</g>
			</>); }}</Plan>
		<TitreHaut texte="Sans toucher à *rien*" a={1.1} />
	</>)],
];
