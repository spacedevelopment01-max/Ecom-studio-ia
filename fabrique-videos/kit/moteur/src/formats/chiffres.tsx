// L'échelle et les chiffres : un nombre qui monte, des barres qui comparent, deux tailles côte à côte.
import React from 'react';
import {AbsoluteFill, Easing, interpolate} from 'remotion';
import {INTER, useT, Fond, nombreFr} from './base';
import {ACCENT, SUR_ACCENT} from '../identite';
import {Eclat, Rayons, Reflet, TitreVivant, borne, doux, pose, rebond, secousse} from '../vie';

/** un nombre qui roule comme un compteur : chaque chiffre tourne dans sa case, les zéros de tête restent en veilleuse */
export const Rouleau: React.FC<{v: number; vers: number; decimales?: number}> = ({v, vers, decimales = 0}) => {
	const modele = nombreFr(vers, decimales).split(''), total = modele.filter((c) => /\d/.test(c)).length, brut = Math.max(0, v) * Math.pow(10, decimales); let rang = total;
	return <>{modele.map((c, i) => {
		if (!/\d/.test(c)) { const tete = brut < Math.pow(10, rang); return <span key={i} style={{display: 'inline-block', opacity: tete && rang > decimales ? 0.16 : 1, whiteSpace: 'pre'}}>{c}</span>; }
		rang--; const p = Math.pow(10, rang), bas = rang === 0 ? brut % 1 : borne(((brut / p) % 1 - 0.9) * 10), n = Math.floor(brut / p + 1e-9) % 10, tete = brut < p && rang > decimales;
		return (
			<span key={i} style={{display: 'inline-block', position: 'relative', width: '0.66em', height: '1em', overflow: 'hidden', verticalAlign: 'bottom', opacity: tete ? 0.16 : 1}}>
				<span style={{position: 'absolute', inset: 0, textAlign: 'center', transform: `translateY(${(-100 * bas).toFixed(2)}%)`}}>{n}</span>
				{bas > 0.001 && <span style={{position: 'absolute', inset: 0, textAlign: 'center', transform: `translateY(${(100 - 100 * bas).toFixed(2)}%)`}}>{(n + 1) % 10}</span>}
			</span>);
	})}</>;
};

/** un grand nombre qui monte de `de` à `a` entre `debut` et `debut + duree` */
export const Compteur: React.FC<{de?: number; a: number; unite?: string; legende?: string; avant?: string; debut?: number; duree?: number; decimales?: number; palette?: string; couleur?: string}> = ({de = 0, a, unite = '', legende, avant, debut = 0.3, duree = 2.5, decimales = 0, palette = 'ocean', couleur = '#3fd0e0'}) => {
	const t = useT(), p = interpolate(t, [debut, debut + duree], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.out(Easing.cubic)});
	const v = de + (a - de) * p, fini = p >= 1, u = t - debut - duree, longueur = Math.max(4, nombreFr(a, decimales).length + unite.length * 0.6);
	return (
		<AbsoluteFill>
			<Fond palette={palette} />
			<Rayons t={t} y={800} couleur={couleur} force={fini ? 0.9 * pose(u / 0.4) + 0.1 : 0.12 + 0.3 * p} />
			{/* 3.34 : des traits qui montent pendant que le nombre grimpe, une jauge qui se remplit, puis l'impact */}
			<svg viewBox="0 0 1080 1920" style={{position: 'absolute', inset: 0, width: '100%', height: '100%', opacity: 0.5 * Math.sin(Math.PI * borne(p * 0.999))}}>{Array.from({length: 22}, (_, i) => { const x = (i * 197.3) % 1080, l = 120 + ((i * 71) % 190), y = 1700 - ((t * (900 + (i % 5) * 260) + i * 311) % 1900); return <path key={i} d={`M${x} ${y}v${l}`} stroke={i % 3 ? '#fff' : couleur} strokeWidth={i % 3 ? 4 : 8} strokeLinecap="round" opacity={0.25 + 0.1 * (i % 4)} />; })}</svg>
			<AbsoluteFill style={{alignItems: 'center', justifyContent: 'center', fontFamily: INTER, textAlign: 'center', paddingBottom: 260, transform: secousse(u, 1) || undefined}}>
				{avant && <div style={{width: 940, fontWeight: 800, fontSize: 58, color: 'rgba(255,255,255,.9)', marginBottom: 34, lineHeight: 1.16}}><TitreVivant texte={avant} t={t} couleur="rgba(255,255,255,.92)" /></div>}
				<div style={{fontWeight: 900, fontSize: Math.min(250, 1900 / longueur), color: fini ? couleur : '#fff', lineHeight: 1, transform: `scale(${(fini ? 1.04 + 0.2 * (1 - rebond(borne(u / 0.4))) + 0.012 * Math.sin(u * 3) : 0.9 + 0.14 * p).toFixed(4)})`, textShadow: fini ? `0 12px 0 rgba(0,0,0,.3), 0 0 90px ${couleur}66` : '0 12px 0 rgba(0,0,0,.3)', fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap'}}>
					<Rouleau v={v} vers={a} decimales={decimales} />{unite && <span style={{fontSize: '0.45em', marginLeft: 18}}>{unite}</span>}
				</div>
				<div style={{position: 'relative', overflow: 'hidden', width: 720, height: 16, borderRadius: 8, marginTop: 40, background: 'rgba(255,255,255,.14)'}}><div style={{width: `${(100 * p).toFixed(2)}%`, height: '100%', borderRadius: 8, background: couleur, boxShadow: `0 0 26px ${couleur}`}} /><Reflet t={u - 0.1} force={0.9} /></div>
				{legende && <div style={{marginTop: 38, width: 830, textWrap: 'balance', fontWeight: 700, fontSize: 56, color: '#fff', lineHeight: 1.2}}><TitreVivant texte={legende} t={t - debut - duree * 0.72} /></div>}
			</AbsoluteFill>
			<Eclat t={u} y={830} couleurs={[couleur, '#ffffff', ACCENT, '#ff5d73', '#3ddc97']} />
		</AbsoluteFill>
	);
};
/** des barres qui grandissent l'une après l'autre, proportionnelles à leur valeur ; 3.34 : l'emoji court en tête de sa barre, la plus longue reste en lumière */
export const Barres: React.FC<{titre?: string; elements: {nom: string; valeur: number; emoji?: string}[]; unite?: string; palette?: string; ecart?: number}> = ({titre, elements, unite = '', palette = 'nuit', ecart = 0.7}) => {
	const t = useT(), max = Math.max(...elements.map((e) => e.valeur)), haut = Math.min(96, 460 / elements.length + 14), fin = 1.05 + (elements.length - 1) * ecart;
	const COUL = ['#7c8cff', '#3fd0e0', '#5fd38d', '#ffc23f', '#ff8a65', '#c27cff'];
	return (
		<AbsoluteFill>
			<Fond palette={palette} />
			<div style={{position: 'absolute', left: 0, width: 1080, top: 190, height: 1195, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 64, fontFamily: INTER}}>
				{titre && <div style={{width: 940, textAlign: 'center', fontWeight: 900, fontSize: 78, color: '#fff', lineHeight: 1.1, textShadow: '0 8px 30px rgba(0,0,0,.35)'}}><TitreVivant texte={titre} t={t} /></div>}
				<div style={{width: 830, display: 'flex', flexDirection: 'column', gap: Math.max(26, 62 - elements.length * 4)}}>
					{elements.map((e, i) => {
						const d = 0.12 + i * ecart, u = t - d, p = borne(u / 0.95), q = u <= 0 ? 0 : 1 - Math.pow(1 - p, 3), large = Math.max(3, (100 * e.valeur * q) / max), premier = e.valeur === max, gagne = premier ? pose((t - fin - 0.1) / 0.5) : 0, recule = !premier ? 0.28 * pose((t - fin - 0.1) / 0.5) : 0;
						return (
							<div key={i} style={{opacity: Math.min(1, 0.25 + borne((u + 0.12) / 0.2) * 0.75) - recule, transform: `translateX(${((1 - pose((u + 0.12) / 0.5)) * -90).toFixed(2)}px) scale(${(1 + 0.035 * gagne * (1 + 0.3 * Math.sin(t * 4))).toFixed(4)})`}}>
								<div style={{display: 'flex', justifyContent: 'space-between', fontWeight: 800, fontSize: 48, color: '#fff', marginBottom: 14}}><span>{e.nom}</span><span style={{fontVariantNumeric: 'tabular-nums', color: premier && gagne ? COUL[i % COUL.length] : '#fff'}}>{nombreFr(e.valeur * q, Math.min(2, (String(e.valeur).split('.')[1] || '').length))} {unite}</span></div>
								<div style={{position: 'relative', height: haut, borderRadius: haut / 2, background: 'rgba(255,255,255,.1)'}}>
									<div style={{position: 'relative', overflow: 'hidden', height: '100%', width: `${large.toFixed(2)}%`, borderRadius: haut / 2, background: `linear-gradient(90deg, ${COUL[i % COUL.length]}99, ${COUL[i % COUL.length]})`, boxShadow: `0 0 ${(30 + 40 * gagne).toFixed(0)}px ${COUL[i % COUL.length]}${premier && gagne ? 'aa' : '66'}`}}>{premier && <Reflet t={(t - fin - 0.2) % 1.9} force={0.75} />}</div>
									{e.emoji && <div style={{position: 'absolute', left: `${Math.min(95, large).toFixed(2)}%`, top: '50%', fontSize: haut * 1.06, lineHeight: 1, transform: `translate(-62%, -50%) translateY(${(p > 0 && p < 1 ? -Math.abs(Math.sin(u * 16)) * 16 : -Math.abs(Math.sin(t * (premier ? 5 : 1.6) + i)) * (premier ? 9 * gagne : 3)).toFixed(2)}px) rotate(${(p > 0 && p < 1 ? Math.sin(u * 16) * 7 : 0).toFixed(2)}deg)`, filter: 'drop-shadow(0 8px 10px rgba(0,0,0,.4))'}}>{e.emoji}</div>}
								</div>
							</div>
						);
					})}
				</div>
			</div>
		</AbsoluteFill>
	);
};
/** la vraie taille d'un émoji (il déborde plus ou moins de sa ligne selon l'ordinateur), pour 1 px de police : sa hauteur visible, et ce qui passe sous la ligne */
const TAILLES: Record<string, {haut: number; bas: number}> = {};
const tailleEmoji = (e: string) => TAILLES[e] ||= (() => {
	const c = document.createElement('canvas').getContext('2d'); if (!c) return {haut: 1, bas: 0.12};
	c.font = `200px ${INTER}`; const m = c.measureText(e), haut = (m.actualBoundingBoxAscent + m.actualBoundingBoxDescent) / 200;
	return haut > 0.5 && haut < 1.6 ? {haut, bas: m.actualBoundingBoxDescent / 200} : {haut: 1, bas: 0.12};
})();
/** deux choses côte à côte, à la bonne échelle (« si la Terre était une bille… ») ; 3.34 : la petite se pose, la grande tombe du ciel et
 *  la fait sauter, puis une cote se tire à côté de chacune ; ensuite la plus petite saute sur place, comme pour se mesurer à l'autre.
 *  La proportion est la vraie : une chose qui ne serait plus qu'un point reste un point, et une loupe la montre de près */
export const Comparaison: React.FC<{gauche: {nom: string; emoji: string; taille: number}; droite: {nom: string; emoji: string; taille: number}; titre?: string; palette?: string}> = ({gauche, droite, titre, palette = 'nuit'}) => {
	const t = useT(), max = Math.max(gauche.taille, droite.taille), px = (v: number) => Math.max(64, (520 * v) / max), SOL = 1130;
	const quand = [-0.12, 0.75], chute = 0.34, chocs = [gauche, droite].map((o, i) => ({t: quand[i] + chute, f: o.taille / max})), pret = quand[1] + chute + 1.3;
	const bloc = (o: {nom: string; emoji: string; taille: number}, i: number) => {
		const u = t - quand[i], v = u - chute, vrai = (520 * o.taille) / max, loupe = vrai < 64, s = loupe ? Math.max(7, vrai) : vrai, coupe = 90 + borne((900 * px(gauche.taille)) / (px(gauche.taille) + px(droite.taille)), 300, 600), large = i === 0 ? coupe - 90 : 990 - coupe, x = i === 0 ? 90 + large / 2 : 990 - large / 2, petit = o.taille < max / 4 && !loupe;
		const m = tailleEmoji(o.emoji), y = u < 0 ? -1500 : v < 0 ? -1500 * (1 - Math.pow(u / chute, 2)) : 0, ecrase = v >= 0 && v < 0.5 ? 0.16 * Math.exp(-v * 9) * Math.cos(v * 26) : 0;
		// l'autre arrive : le choc fait sauter celle-ci, d'autant plus haut qu'elle est petite
		const w = t - chocs[1 - i].t, bond = o.taille < 0.8 * max && t > pret ? ((t - pret) % 1.7) / 0.62 : 2;   // deux objets presque aussi grands : aucun ne saute
		const saut = v > 0 && w > 0 && w < 0.55 ? -4 * 150 * chocs[1 - i].f * (1 - o.taille / max * 0.85) * (w / 0.55) * (1 - w / 0.55) : bond < 1 ? -4 * (90 + 0.25 * s) * bond * (1 - bond) : 0, tourne = (bond < 1 ? Math.sin(bond * 6.283) * 8 : saut ? Math.sin(w * 20) * 9 : Math.sin(t * 1.3 + i) * 1.6).toFixed(2);
		return (
			<React.Fragment key={i}>
				<div style={{position: 'absolute', left: x, top: SOL + 4, width: s * 0.86, height: Math.max(Math.min(18, s), s * 0.1), borderRadius: '50%', background: 'rgba(0,0,0,.45)', transform: `translate(-50%, -30%) scale(${v >= 0 ? (1 + saut / 700).toFixed(3) : 0.3})`, opacity: u < 0 ? 0 : 0.8}} />
				<svg width={1080} height={1920} style={{position: 'absolute', inset: 0, overflow: 'visible'}}><g transform={`translate(${x} ${(SOL + y + saut).toFixed(2)}) rotate(${tourne}) scale(${(1 + ecrase).toFixed(4)} ${(1 - ecrase).toFixed(4)})`}><text textAnchor="middle" y={-m.bas * s / m.haut} fontSize={s / m.haut} fontFamily={INTER}>{o.emoji}</text></g></svg>
				{petit && v > 0.1 && <div style={{position: 'absolute', left: x, top: SOL - s / 2, width: s * 2.2, height: s * 2.2, transform: `translate(-50%,-50%) translateY(${saut.toFixed(2)}px) scale(${(pose((v - 0.1) / 0.4) * (1 + 0.1 * Math.sin(t * 5))).toFixed(4)})`, border: `6px solid ${ACCENT}`, borderRadius: '50%'}} />}
				{loupe && v > 0.2 && (() => { const k = rebond(borne((v - 0.2) / 0.5)), haut = SOL - 250; return (
					<>
						<svg width={1080} height={1920} style={{position: 'absolute', inset: 0, overflow: 'visible'}}><path d={`M${x} ${SOL - s / 2 + saut}L${x - 78 * k} ${SOL + (saut - s / 2) * (1 - k) - 250 * k}M${x} ${SOL - s / 2 + saut}L${x + 78 * k} ${SOL + (saut - s / 2) * (1 - k) - 250 * k}`} stroke={ACCENT} strokeWidth={5} strokeLinecap="round" opacity={0.65} /></svg>
						<div style={{position: 'absolute', left: x, top: haut, width: 184, height: 184, transform: `translate(-50%, -50%) scale(${k.toFixed(4)})`, borderRadius: '50%', border: `8px solid ${ACCENT}`, background: '#0c1022', boxShadow: '0 14px 40px rgba(0,0,0,.4)', overflow: 'hidden', display: 'flex', alignItems: 'center', justifyContent: 'center'}}><span style={{fontSize: 116, lineHeight: 1, transform: `translateY(${(saut * 0.3).toFixed(2)}px) rotate(${tourne}deg)`}}>{o.emoji}</span></div>
						<div style={{position: 'absolute', left: x, top: haut - 128, transform: `translate(-50%, -50%) scale(${rebond(borne((v - 0.45) / 0.4)).toFixed(4)})`, background: ACCENT, color: SUR_ACCENT, borderRadius: 99, padding: '6px 22px', fontWeight: 900, fontSize: 34, whiteSpace: 'nowrap'}}>de près</div>
					</>
				); })()}
				<svg width={1080} height={1920} style={{position: 'absolute', inset: 0, overflow: 'visible'}}>{(() => { const k = loupe ? 0 : doux((v - 0.35) / 0.45), xx = i === 0 ? x - s / 2 - (petit ? s * 0.8 : 26) : x + s / 2 + (petit ? s * 0.8 : 26), hh = s * k; return k > 0 ? <g stroke="rgba(255,255,255,.8)" strokeWidth={5} strokeLinecap="round"><path d={`M${xx} ${SOL - 6}v${-hh}M${xx - 14} ${SOL - 6}h28M${xx - 14} ${SOL - 6 - hh}h28`} fill="none" /></g> : null; })()}</svg>
				<div style={{position: 'absolute', left: x, top: SOL + 60, width: large - 24, transform: 'translateX(-50%)', textWrap: 'balance' as never, fontWeight: 800, fontSize: 50, lineHeight: 1.14, color: '#fff', textAlign: 'center', textShadow: '0 6px 20px rgba(0,0,0,.45)'}}><TitreVivant texte={o.nom} t={v} /></div>
			</React.Fragment>
		);
	};
	const gros = chocs.reduce((a, b) => (a.f > b.f ? a : b));
	return (
		<AbsoluteFill>
			<Fond palette={palette} />
			<Rayons t={t} y={860} force={0.35} />
			<AbsoluteFill style={{fontFamily: INTER, transform: secousse(t - gros.t, 1.3) || undefined}}>
				{titre && <div style={{position: 'absolute', left: 70, width: 940, top: 230, textAlign: 'center', fontWeight: 900, fontSize: 76, color: '#fff', lineHeight: 1.1, textWrap: 'balance' as never, textShadow: '0 8px 30px rgba(0,0,0,.35)'}}><TitreVivant texte={titre} t={t + 0.1} /></div>}
				<div style={{position: 'absolute', left: 90, right: 90, top: SOL + 14, height: 6, borderRadius: 3, background: 'rgba(255,255,255,.28)', transform: `scaleX(${pose((t + 0.1) / 0.5).toFixed(4)})`}} />
				{bloc(gauche, 0)}{bloc(droite, 1)}
			</AbsoluteFill>
		</AbsoluteFill>
	);
};
