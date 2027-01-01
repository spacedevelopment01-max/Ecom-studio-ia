// Avant / Après : deux tirages photo sur une table de marbre ; celui d'avant se soulève, se range dans un coin, et découvre celui d'aujourd'hui.
// 26 décembre 2026 (« une nette amélioration visuelle dans tout ») : du vrai papier, de vraies ombres, la date écrite dans la marge. Aucun halo.
import React from 'react';
import {AbsoluteFill, Img, OffthreadVideo, staticFile} from 'remotion';
import {ACCENT, POLICE_TITRE, SUR_ACCENT} from '../identite';
import {HAUT_PHOTO, cadreur} from '../mouvement';
import {Emo, tailleQuiTient} from '../relief';
import {borne, doux, pose, rebond, useDureePlan} from '../vie';
import {INTER, media, useT} from './base';
import {Plaque} from './jeu';

type Cote = {src: string; etiquette: string; texte?: string};
const Image: React.FC<{src: string; z: number; x?: number; y?: number}> = ({src, z, x = 0, y = 0}) => /\.(mp4|webm|mov)$/i.test(src)
	? <OffthreadVideo src={media(src)} muted style={{width: '100%', height: '100%', objectFit: 'cover'}} />
	: <Img src={media(src)} style={{width: '100%', height: '100%', objectFit: 'cover', objectPosition: HAUT_PHOTO, transform: `translate(${(x * 100).toFixed(3)}%, ${(y * 100).toFixed(3)}%) scale(${z.toFixed(5)})`}} />;
const L = 940, MARGE = 26;
/** un tirage photo : sa marge blanche, la date et le texte écrits dessous ; `leve` : de combien il est soulevé de la table (0 à 1) */
export const Tirage: React.FC<{c: Cote; h: number; z: number; x: number; y: number; leve?: number; ecrit: number}> = ({c, h, z, x, y, leve = 0, ecrit}) => {
	const bande = c.texte ? 172 : 132, dl = tailleQuiTient(c.etiquette, c.texte ? 360 : 820, c.texte ? 84 : 92, 1), large = Math.min(c.texte ? 380 : 860, c.etiquette.length * dl * 0.62 + 20);
	return (
		<div style={{position: 'absolute', left: 0, top: 0, width: L, height: h, background: 'linear-gradient(160deg, #fffefb, #f7f1e4 60%, #ebe2cf)', borderRadius: 5, boxShadow: `${(3 + 22 * leve).toFixed(1)}px ${(5 + 46 * leve).toFixed(1)}px ${(7 + 46 * leve).toFixed(1)}px rgba(28,12,2,.55), inset 0 0 0 1.5px rgba(255,255,255,.9), inset 0 -4px 0 rgba(150,124,84,.28)`}}>
			<div style={{position: 'absolute', left: MARGE, top: MARGE, width: L - 2 * MARGE, height: h - MARGE - bande, overflow: 'hidden', background: '#2a2420'}}><Image src={c.src} z={z} x={x} y={y} /></div>
			<div style={{position: 'absolute', left: MARGE, top: MARGE, width: L - 2 * MARGE, height: h - MARGE - bande, boxShadow: 'inset 0 0 0 2px rgba(60,40,20,.22), inset 0 3px 5px rgba(0,0,0,.28)'}} />
			<div style={{position: 'absolute', left: MARGE + 12, right: MARGE + 12, bottom: 8, height: bande - 14, display: 'flex', alignItems: 'center', justifyContent: c.texte ? 'flex-start' : 'center', gap: 30}}>
				<div style={{flex: 'none', width: c.texte ? large : undefined, fontFamily: POLICE_TITRE, fontWeight: 800, fontSize: dl, lineHeight: 1, color: '#20130a', whiteSpace: 'nowrap', opacity: borne(ecrit * 5), transform: `translateX(${((1 - pose(ecrit / 0.35)) * -60).toFixed(1)}px)`}}>{c.etiquette}</div>
				{c.texte && <div style={{flex: 1, minWidth: 0, fontFamily: INTER, fontWeight: 700, fontSize: tailleQuiTient(c.texte, L - 2 * MARGE - 84 - large, 46, 3), lineHeight: 1.14, color: '#4a3826', textWrap: 'balance'} as React.CSSProperties}>{c.texte.split(/\s+/).map((m, i) => { const k = doux((ecrit - 0.15 - i * 0.05) / 0.2); return <React.Fragment key={i}>{i ? ' ' : ''}<span style={{display: 'inline-block', opacity: k, transform: `translateY(${((1 - k) * 18).toFixed(1)}px)`}}>{m}</span></React.Fragment>; })}</div>}
			</div>
		</div>
	);
};

export const AvantApres: React.FC<{avant: Cote; apres: Cote; titre?: string; revele?: number}> = ({avant, apres, titre, revele = 1.6}) => {
	const t = useT(), long = useDureePlan(), u = t - revele, haut = titre ? 326 : 200, h = 1352 - haut, ch = cadreur(t, long, 2.6), cb = cadreur(Math.max(0, u - 0.4), long - revele - 0.4, 2.6);
	const e = doux(u / 0.72), leve = 0.10 * (1 - pose((t + 0.2) / 0.5)) + Math.sin(Math.PI * borne(u / 0.72)), chute = 1 - pose((t + 0.35) / 0.55), v = u - 0.72, tasse = v > 0 ? 1.4 * Math.exp(-v * 8) * Math.sin(v * 26) : 0;
	const question = `Et ${apres.etiquette.toLowerCase().startsWith('auj') ? "aujourd'hui" : 'en ' + apres.etiquette} ?`, q = t - Math.max(0.5, revele - 1.15), kq = rebond(borne(q / 0.4)) * (1 - doux((u + 0.08) / 0.2));
	return (
		<AbsoluteFill style={{background: '#3a2413', overflow: 'hidden'}}>
			<Img src={staticFile('objets/decor-bois.webp')} style={{position: 'absolute', left: -21, top: -38, width: 1123, height: 1997}} />
			<Emo e="📷" taille={330} style={{position: 'absolute', left: 716, top: 1530, transform: 'rotate(11deg)', filter: 'drop-shadow(12px 20px 11px rgba(26,10,0,.55))'}} />
			<Emo e="🎞️" taille={250} style={{position: 'absolute', left: 60, top: 1590, transform: 'rotate(-16deg)', filter: 'drop-shadow(10px 16px 9px rgba(26,10,0,.55))'}} />
			{u > -0.3 && <div style={{position: 'absolute', left: 540 - L / 2, top: haut, width: L, height: h, transform: `rotate(${(1.1 + 0.25 * Math.sin(t * 0.7)).toFixed(3)}deg)`}}><Tirage c={apres} h={h} z={cb.z + 0.16 * (1 - pose((u - 0.1) / 1.2))} x={cb.x * 0.6} y={cb.y * 0.5} ecrit={u - 0.45} /></div>}
			{/* le tirage d'avant : il tombe sur la table, se soulève, et se pose dans le coin */}
			<div style={{position: 'absolute', left: 540 - L / 2, top: haut, width: L, height: h, transformOrigin: '0 0', transform: `translate(${(-44 * e + 130 * Math.sin(Math.PI * e)).toFixed(2)}px, ${(-60 * e - 900 * chute * chute + 70 * Math.sin(Math.PI * e)).toFixed(2)}px) rotate(${(-1.4 - 5.2 * e + 5 * chute + tasse).toFixed(3)}deg) scale(${(1 - 0.61 * e + 0.05 * Math.sin(Math.PI * borne(u / 0.72))).toFixed(5)})`}}><Tirage c={avant} h={h} z={ch.z} x={ch.x * 0.6} y={ch.y * 0.5} leve={borne(leve + chute)} ecrit={t + 0.12} /></div>
			{/* dans son coin, sa date se relit sur une étiquette */}
			{u > 0.6 && <div style={{position: 'absolute', left: 52, top: haut + h * 0.39 - 96, transformOrigin: '20% 50%', transform: `rotate(-6deg) scale(${rebond(borne((u - 0.68) / 0.4)).toFixed(4)})`}}><Plaque teinte="#fffaf0" contenu={{padding: '10px 26px 15px', fontFamily: POLICE_TITRE, fontWeight: 800, fontSize: tailleQuiTient(avant.etiquette, 300, 62, 1), lineHeight: 1, color: '#20130a'}}>{avant.etiquette}</Plaque></div>}
			{kq > 0.01 && <div style={{position: 'absolute', left: 0, top: haut + h - (avant.texte ? 172 : 132) - 214, width: 1080, display: 'flex', justifyContent: 'center', transform: `rotate(${(-2.4 + 1.6 * Math.sin(t * 5)).toFixed(2)}deg) scale(${kq.toFixed(4)})`}}><Plaque teinte={ACCENT} contenu={{padding: '20px 50px 29px', fontFamily: POLICE_TITRE, fontWeight: 800, fontSize: tailleQuiTient(question, 800, 104, 1), lineHeight: 1, color: SUR_ACCENT}}>{question}</Plaque></div>}
			{titre && <div style={{position: 'absolute', left: 0, width: 1080, top: 192, display: 'flex', justifyContent: 'center', transform: `translateY(${(-280 * (1 - pose((t + 0.4) / 0.5))).toFixed(1)}px)`}}><Plaque teinte="#23160c" contenu={{padding: '16px 46px 23px', maxWidth: 960, boxSizing: 'border-box', whiteSpace: 'normal', textAlign: 'center', textWrap: 'balance', fontFamily: POLICE_TITRE, fontWeight: 800, fontSize: tailleQuiTient(titre, 860, 74, 1), lineHeight: 1.1, color: '#fff'} as React.CSSProperties}>{titre}</Plaque></div>}
		</AbsoluteFill>
	);
};
