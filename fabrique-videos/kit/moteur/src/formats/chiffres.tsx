// L'échelle et les chiffres : un nombre qui monte, des barres qui comparent, deux tailles côte à côte.
import React from 'react';
import {AbsoluteFill, Easing, interpolate} from 'remotion';
import {INTER, useT, ressort, entre, Fond, nombreFr} from './base';

/** un grand nombre qui monte de `de` à `a` entre `debut` et `debut + duree` */
export const Compteur: React.FC<{de?: number; a: number; unite?: string; legende?: string; avant?: string; debut?: number; duree?: number; decimales?: number; palette?: string; couleur?: string}> = ({de = 0, a, unite = '', legende, avant, debut = 0.3, duree = 2.5, decimales = 0, palette = 'ocean', couleur = '#3fd0e0'}) => {
	const t = useT(), p = interpolate(t, [debut, debut + duree], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.out(Easing.cubic)});
	const v = de + (a - de) * p, fini = p >= 1, k = ressort(t, debut + duree, 260, 10), kl = ressort(t, 0.1);
	return (
		<AbsoluteFill>
			<Fond palette={palette} />
			<AbsoluteFill style={{alignItems: 'center', justifyContent: 'center', fontFamily: INTER, textAlign: 'center'}}>
				{avant && <div style={{width: 940, fontWeight: 800, fontSize: 58, color: 'rgba(255,255,255,.9)', marginBottom: 30, opacity: kl}}>{avant}</div>}
				<div style={{fontWeight: 900, fontSize: Math.min(250, 1900 / Math.max(4, nombreFr(a, decimales).length + unite.length * 0.6)), color: fini ? couleur : '#fff', lineHeight: 1, transform: `scale(${fini ? 1 + 0.08 * (1 - Math.abs(k - 1)) : 1})`, textShadow: '0 12px 0 rgba(0,0,0,.3)', fontVariantNumeric: 'tabular-nums'}}>
					{nombreFr(v, decimales)}{unite && <span style={{fontSize: '0.45em', marginLeft: 18}}>{unite}</span>}
				</div>
				{legende && <div style={{marginTop: 34, width: 830, textWrap: 'balance', fontWeight: 700, fontSize: 56, color: '#fff', lineHeight: 1.2, opacity: entre(t, debut + duree * 0.6, debut + duree + 0.3)}}>{legende}</div>}
			</AbsoluteFill>
		</AbsoluteFill>
	);
};
/** des barres qui grandissent l'une après l'autre, proportionnelles à leur valeur */
export const Barres: React.FC<{titre?: string; elements: {nom: string; valeur: number; emoji?: string}[]; unite?: string; palette?: string; ecart?: number}> = ({titre, elements, unite = '', palette = 'nuit', ecart = 0.7}) => {
	const t = useT(), max = Math.max(...elements.map((e) => e.valeur)), kt = ressort(t, 0);
	const COUL = ['#7c8cff', '#3fd0e0', '#5fd38d', '#ffc23f', '#ff8a65', '#c27cff'];
	return (
		<AbsoluteFill>
			<Fond palette={palette} />
			<AbsoluteFill style={{alignItems: 'center', paddingTop: 200, fontFamily: INTER}}>
				{titre && <div style={{width: 940, textAlign: 'center', fontWeight: 900, fontSize: 70, color: '#fff', lineHeight: 1.1, opacity: kt}}>{titre}</div>}
				<div style={{marginTop: 70, width: 830, display: 'flex', flexDirection: 'column', gap: 46}}>
					{elements.map((e, i) => {
						const p = interpolate(t, [0.5 + i * ecart, 1.4 + i * ecart], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.out(Easing.cubic)});
						return (
							<div key={i} style={{opacity: Math.min(1, p * 3)}}>
								<div style={{display: 'flex', justifyContent: 'space-between', fontWeight: 800, fontSize: 46, color: '#fff', marginBottom: 12}}><span>{e.emoji ? e.emoji + ' ' : ''}{e.nom}</span><span style={{fontVariantNumeric: 'tabular-nums'}}>{nombreFr(e.valeur * p)} {unite}</span></div>
								<div style={{height: 54, borderRadius: 27, background: 'rgba(255,255,255,.1)'}}><div style={{height: '100%', width: `${Math.max(2, (100 * e.valeur * p) / max)}%`, borderRadius: 27, background: COUL[i % COUL.length], boxShadow: `0 0 30px ${COUL[i % COUL.length]}66`}} /></div>
							</div>
						);
					})}
				</div>
			</AbsoluteFill>
		</AbsoluteFill>
	);
};
/** deux choses côte à côte, à la bonne échelle (« si la Terre était une bille… ») */
export const Comparaison: React.FC<{gauche: {nom: string; emoji: string; taille: number}; droite: {nom: string; emoji: string; taille: number}; titre?: string; palette?: string}> = ({gauche, droite, titre, palette = 'nuit'}) => {
	const t = useT(), max = Math.max(gauche.taille, droite.taille), kg = ressort(t, 0.3), kd = ressort(t, 1.1);
	const px = (v: number) => Math.max(64, (440 * v) / max);
	const bloc = (o: {nom: string; emoji: string; taille: number}, k: number) => (
		<div style={{flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'flex-end', height: 640}}>
			<div style={{position: 'relative', fontSize: px(o.taille), lineHeight: 1, transform: `scale(${k})`, transformOrigin: '50% 100%'}}>{o.emoji}{o.taille < max / 4 && <div style={{position: 'absolute', left: '50%', top: '50%', width: px(o.taille) * 2.2, height: px(o.taille) * 2.2, transform: `translate(-50%,-50%) scale(${1 + 0.12 * Math.sin(t * 5)})`, border: '6px solid #ffd23f', borderRadius: '50%'}} />}</div>
			<div style={{marginTop: 26, fontWeight: 800, fontSize: 48, color: '#fff', textAlign: 'center', opacity: k}}>{o.nom}</div>
		</div>
	);
	return (
		<AbsoluteFill>
			<Fond palette={palette} />
			<AbsoluteFill style={{alignItems: 'center', paddingTop: 220, fontFamily: INTER}}>
				{titre && <div style={{width: 940, textAlign: 'center', fontWeight: 900, fontSize: 70, color: '#fff', lineHeight: 1.1, opacity: ressort(t, 0)}}>{titre}</div>}
				<div style={{marginTop: 80, width: 850, display: 'flex', alignItems: 'flex-end', gap: 24}}>{bloc(gauche, kg)}{bloc(droite, kd)}</div>
			</AbsoluteFill>
		</AbsoluteFill>
	);
};
