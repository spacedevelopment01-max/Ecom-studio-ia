// L'origine d'une expression : un livre animé s'ouvre sur la table, et l'expression s'y dresse comme dans un livre d'enfant.
// 26 décembre 2026 (« une nette amélioration visuelle dans tout ») : un vrai livre en 3D, des collines en papier découpé, l'expression en
// lettres debout, et la chose qu'on dit sans y penser (le lapin de « poser un lapin ») en 3D, qui saute sur sa scène. Aucun halo.
import React from 'react';
import {AbsoluteFill} from 'remotion';
import {ACCENT, POLICE_TITRE} from '../identite';
import {Debout, OmbreSol, TitreRelief, fichierEmo, tailleQuiTient, ton} from '../relief';
import {borne, doux, rebond} from '../vie';
import {INTER, useT} from './base';
import {Plaque, PlateauJeu} from './jeu';

/** la chose dont parle l'expression, trouvée dans ses mots (« poser un lapin » → 🐇) ; `objet` la donne quand les mots ne suffisent pas */
const CHOSES: [RegExp, string][] = ([['lapins?', '🐇'], ['chats?|chatte', '🐈'], ['chiens?', '🐕'], ['poules?', '🐔'], ['coqs?', '🐓'], ['vaches?', '🐄'], ['cochons?|porc', '🐖'], ['chevaux|cheval', '🐎'], ['poissons?', '🐟'], ['loups?', '🐺'], ['ours', '🐻'], ['singes?', '🐒'], ['crocodiles?', '🐊'], ['mouches?', '🪰'], ['canards?', '🦆'], ['dindons?', '🦃'], ['moutons?', '🐑'], ['chèvres?|bouc', '🐐'], ['souris', '🐁'], ['rats?', '🐀'], ['grenouilles?', '🐸'], ['couleuvres?|serpents?|vipères?', '🐍'], ['éléphants?', '🐘'], ['papillons?', '🦋'], ['escargots?', '🐌'], ['fourmis?', '🐜'], ['araignées?', '🕷️'], ['abeilles?', '🐝'], ['oiseaux?|corbeaux?|pie|merle|alouettes?', '🐦'], ['baleines?', '🐳'], ['huîtres?', '🦪'], ['tortues?', '🐢'], ['renards?', '🦊'],
	['pommes?', '🍎'], ['carottes?', '🥕'], ['salades?', '🥗'], ['œufs?|oeufs?', '🥚'], ['fromages?', '🧀'], ['beurre', '🧈'], ['pain|croûte', '🥖'], ['sel', '🧂'], ['citrons?', '🍋'], ['fraises?', '🍓'], ['cerises?', '🍒'], ['poires?', '🍐'], ['bananes?', '🍌'], ['choux?', '🥬'], ['haricots?|fayots?', '🫘'], ['oignons?', '🧅'], ['patates?', '🥔'], ['gâteaux?|tarte', '🍰'], ['café', '☕'], ['vin|bouteille', '🍷'], ['lard', '🥓'], ['champignons?', '🍄'], ['noix|noisettes?', '🌰'],
	['lune', '🌕'], ['soleil', '☀️'], ['étoiles?', '⭐'], ['nuages?', '☁️'], ['pluie|pleut|cordes', '🌧️'], ['eau', '💧'], ['feu', '🔥'], ['vent', '💨'], ['montagnes?', '⛰️'], ['mer|vagues?', '🌊'], ['bateaux?|galère', '⛵'], ['train', '🚂'], ['avion', '✈️'], ['clés?|clefs?', '🔑'], ['marteau', '🔨'], ['aiguilles?', '🪡'], ['fil', '🧵'], ['chapeaux?', '🎩'], ['chaussettes?', '🧦'], ['bottes?', '👢'], ['gants?', '🧤'], ['chemise|veste', '👔'], ['argent|sous|prunelle des yeux', '💰'], ['cloches?', '🔔'], ['trompette', '🎺'], ['violons?', '🎻'], ['livres?', '📖'], ['lettres?', '✉️'], ['chandelles?|bougies?', '🕯️'], ['portes?', '🚪'], ['fenêtres?', '🪟'], ['lit', '🛏️'], ['balai', '🧹'], ['seau|seaux', '🪣'], ['râteau', '🍂'], ['main|mains', '✋'], ['pieds?', '🦶'], ['œil|oeil|yeux', '👁️'], ['nez', '👃'], ['oreilles?', '👂'], ['langue', '👅'], ['dents?', '🦷'], ['cœur|coeur', '❤️'], ['doigts?', '☝️'], ['bras', '💪'], ['tête', '🧠'], ['cheveux?', '💇'], ['couteaux?', '🔪'], ['cuillère', '🥄'], ['épée', '⚔️'], ['ballon', '🎈'], ['horloge|heures?|quatorze heures', '🕑'], ['os', '🦴'], ['fleurs?|roses?', '🌹'], ['arbres?', '🌳']] as [string, string][]).map(([m, e]) => [new RegExp(`(^|[^a-zà-ÿœ])(${m})(?![a-zà-ÿœ])`, 'i'), e]);
export const objetDe = (expression: string): string => (CHOSES.find(([r, e]) => r.test(expression) && fichierEmo(e)) || [null, '💬'])[1];

/** une colline en papier découpé : son ombre, sa tranche blanche, sa face ; elle se redresse quand la page s'ouvre */
const Papier: React.FC<{d: string; couleur: string; y: number; k: number; x?: number; balance?: number}> = ({d, couleur, y, k, x = 0, balance = 0}) => (
	<div style={{position: 'absolute', left: x, top: y - 420, width: 1080, height: 420, transformOrigin: '50% 100%', transform: `perspective(1600px) rotateX(${((1 - k) * 88).toFixed(2)}deg) rotate(${balance.toFixed(3)}deg)`, opacity: borne(k * 6)}}>
		<svg width={1080} height={420} viewBox="0 0 1080 420" style={{position: 'absolute', inset: 0, overflow: 'visible'}}>
			<path d={d} transform="translate(7 -9)" fill="rgba(30,16,8,.24)" /><path d={d} fill={ton(couleur, 0.96, 0.25)} /><path d={d} transform="translate(0 7)" fill={couleur} />
			<path d={d} transform="translate(0 7)" fill="url(#papier-livre)" />
		</svg>
	</div>
);
const COLLINE1 = 'M96 420V250Q180 150 300 196T520 150T760 186T984 236V420Z', COLLINE2 = 'M112 420V300Q220 214 360 262T610 236T830 262T968 300V420Z', NUAGE = 'M20 74Q8 40 44 38Q52 8 88 16Q122 -6 148 24Q190 14 196 48Q224 58 208 78Q200 92 176 88H44Q26 90 20 74Z';

export const Expression: React.FC<{expression: string; sens: string; nature?: string; debut?: number; objet?: string}> = ({expression, sens, nature = 'expression française', debut = 0, objet}) => {
	const t = useT(), u = t - (debut <= 0 ? -0.35 : debut), monte = (d: number) => rebond(borne((u - d) / 0.62)), T = Array.from((objet || objetDe(expression)).trim().split(/\s+/)).slice(0, 3);
	const fond = '#2f8f9d', tT = T.length > 1 ? 250 : 380, sol = 1000, ks = monte(0.18), v = u - 1.5, cycle = v > 0 ? (v % 1.9) / 0.62 : 2, saut = cycle < 1 ? 4 * 58 * cycle * (1 - cycle) : 0, ecrase = cycle >= 1 && cycle < 1.35 ? 0.1 * Math.sin(((cycle - 1) / 0.35) * Math.PI) : cycle < 1 ? -0.05 * Math.sin(cycle * Math.PI) : 0;
	const dit = '«\u00a0' + expression.replace(/ (\S+)$/, ' $1') + '\u00a0»', taille = tailleQuiTient(expression, 940, 156, 2), tSens = Math.max(tailleQuiTient(sens, 800, 74, 2), tailleQuiTient(sens, 800, 62, 3), tailleQuiTient(sens, 800, 48, 4));
	return (
		<AbsoluteFill>
			<PlateauJeu nom="livre" teintes={[fond, '#8a5530', ACCENT, '#fbf3df']}>
				<svg width={0} height={0} style={{position: 'absolute'}}><defs><linearGradient id="papier-livre" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fff" stopOpacity={0.28} /><stop offset="0.45" stopColor="#fff" stopOpacity={0} /><stop offset="1" stopColor="#000" stopOpacity={0.2} /></linearGradient></defs></svg>
				{/* les nuages en papier, tenus par un fil */}
				{[[70, 560, 1.15, 0], [792, 500, 1.3, 1.7]].map(([x, y, s, f], i) => { const k = monte(0.42 + 0.1 * i), dx = 14 * Math.sin(t * 0.8 + f); return <div key={i} style={{position: 'absolute', left: x + dx, top: y + (1 - k) * 420, transform: `scale(${(s * (0.4 + 0.6 * k)).toFixed(3)}) rotate(${(2.4 * Math.sin(t * 1.1 + f)).toFixed(2)}deg)`, transformOrigin: '110px 45px', opacity: borne(k * 4)}}><svg width={224} height={100} style={{overflow: 'visible'}}><path d={NUAGE} transform="translate(9 14)" fill="rgba(20,30,40,.22)" /><path d={NUAGE} fill="#cfdbe0" transform="translate(0 5)" /><path d={NUAGE} fill="#ffffff" /></svg></div>; })}
				<Papier d={COLLINE1} couleur="#7fb65a" y={sol + 78} k={monte(0.02)} balance={0.5 * Math.sin(t * 1.2)} />
				<Papier d={COLLINE2} couleur="#4f9c57" y={sol + 128} k={monte(0.1)} balance={-0.4 * Math.sin(t * 1.2 + 1)} />
				{/* la scène : une boîte en papier qui se déplie, et le sens écrit sur sa façade */}
				<OmbreSol l={960} h={90} force={0.5 * ks} style={{left: 60, top: 1290}} />
				<div style={{position: 'absolute', left: 90, top: sol, width: 900, height: 330, transformOrigin: '50% 100%', transform: `scaleY(${Math.max(0.02, ks).toFixed(4)})`}}>
					<div style={{position: 'absolute', left: 18, right: 18, top: -52, height: 56, clipPath: 'polygon(5% 0, 95% 0, 100% 100%, 0 100%)', background: 'linear-gradient(180deg, #e9d3a4, #fdf3d8)'}} />
					<div style={{position: 'absolute', inset: 0, borderRadius: 10, background: 'linear-gradient(180deg, #fffaf0, #f8ecd2 70%, #ecdab4)', boxShadow: 'inset 0 5px 0 #ffffff, inset 0 -7px 0 #d9c08f, inset 7px 0 0 rgba(255,255,255,.5), inset -7px 0 0 rgba(150,110,50,.18)'}} />
					<div style={{position: 'absolute', left: 449, top: 0, width: 3, height: '100%', background: 'linear-gradient(90deg, rgba(120,80,30,.22), rgba(255,255,255,.7))'}} />
					<div style={{position: 'absolute', inset: '20px 44px 24px', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 12, textAlign: 'center'}}>
						<div style={{fontFamily: INTER, fontStyle: 'italic', fontWeight: 600, fontSize: 36, color: '#a0733a'}}>{nature}</div>
						<div style={{fontFamily: INTER, fontWeight: 800, fontSize: tSens, lineHeight: 1.18, color: '#33210f', textWrap: 'balance'} as React.CSSProperties}>{sens.split(/\s+/).map((m, i) => { const k = doux((u - 0.62 - i * 0.055) / 0.2); return <React.Fragment key={i}>{i ? ' ' : ''}<span style={{display: 'inline-block', opacity: k, transform: `translateY(${((1 - k) * 22).toFixed(1)}px)`}}>{m}</span></React.Fragment>; })}</div>
					</div>
				</div>
				{/* la chose dont on parle, debout sur la scène */}
				{T.map((e, i) => { const x = 540 + (i - (T.length - 1) / 2) * tT * 1.04, k = monte(0.34 + 0.12 * i), h = saut * (i % 2 ? 0.6 : 1); return <React.Fragment key={i}><div style={{position: 'absolute', left: x, top: sol - 26}}><Debout e={e} h={tT * 0.94} l={T.length > 1 ? tT : 560} ombre={0.5 * borne(k)} saut={h} style={{transform: `rotate(${(2.6 * Math.sin(t * 1.5 + i)).toFixed(2)}deg) scale(${(k * (1 + ecrase)).toFixed(4)}, ${(k * (1 - ecrase)).toFixed(4)})`}} /></div></React.Fragment>; })}
			</PlateauJeu>
			<div style={{position: 'absolute', left: 50, top: 196, width: 980, height: Math.max(170, sol - 24 - tT - 210), display: 'grid', placeItems: 'center'}}><TitreRelief texte={dit} t={u + 0.1} l={980} taille={taille} cote={ton(fond, 0.42, 1)} police={POLICE_TITRE} /></div>
		</AbsoluteFill>
	);
};
